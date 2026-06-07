using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Products.Api.Database;
using Products.Api.Models;
using Products.Api.Services;

namespace Products.Api.Endpoints;

public static class RecommendationEndpoints
{
    private const int RecalculateEvery = 5;
    private const int HistoryWindow = 5;

    public static void MapRecommendationEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/recommendations")
                       .WithTags("Recommendations");

        group.MapGet("/", async (
            RecommendationService recommendationService,
            ApplicationDbContext db,
            CancellationToken ct) =>
        {
            var totalHistory = await db.PlayHistories.CountAsync(ct);

            if (totalHistory == 0)
                return Results.Ok(new RecommendationApiResponse
                {
                    Recommendation = null,
                    MatchingSongs = [],
                    Message = "No play history found. Play some songs first!"
                });

            var cached = await db.CachedRecommendations
                .OrderByDescending(c => c.Id)
                .FirstOrDefaultAsync(ct);

            var nextThreshold = cached is null
                ? RecalculateEvery
                : cached.GeneratedAtHistoryCount + RecalculateEvery;

            if (cached is not null && totalHistory < nextThreshold)
            {
                var cachedRec = JsonSerializer.Deserialize<RecommendationApiResponse>(
                    cached.RecommendationJson,
                    new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
                return Results.Ok(cachedRec);
            }

            var history = await db.PlayHistories
                .OrderByDescending(h => h.Id)
                .Take(HistoryWindow)
                .ToListAsync(ct);

            var allSongs = await db.Songs.ToListAsync(ct);
            var recommendation = await recommendationService.GetRecommendationsAsync(history, allSongs, ct);

            var matchingSongs = allSongs
                .Where(s =>
                    recommendation.RecommendedTags.Any(tag => s.Tags.Contains(tag)) ||
                    recommendation.RecommendedChords.Any(chord => s.Events.Any(e => e.Chord == chord)))
                .Select(s => new
                {
                    s,
                    score = s.Tags.Count(t => recommendation.RecommendedTags.Contains(t)) * 2
                          + s.Events.Select(e => e.Chord).Distinct()
                               .Count(c => recommendation.RecommendedChords.Contains(c))
                })
                .OrderByDescending(x => x.score)
                .Take(5)
                .Select(x => x.s)
                .ToList();

            var payload = new RecommendationApiResponse
            {
                Recommendation = recommendation,
                MatchingSongs = matchingSongs
            };

            db.CachedRecommendations.Add(new CachedRecommendation
            {
                RecommendationJson = JsonSerializer.Serialize(payload),
                GeneratedAtHistoryCount = totalHistory
            });
            await db.SaveChangesAsync(ct);

            return Results.Ok(payload);
        });

        group.MapPost("/invalidate", async (ApplicationDbContext db, CancellationToken ct) =>
        {
            var all = await db.CachedRecommendations.ToListAsync(ct);
            db.CachedRecommendations.RemoveRange(all);
            await db.SaveChangesAsync(ct);
            return Results.Ok(new { message = "Cache cleared." });
        });
    }
}

public class RecommendationApiResponse
{
    public AiRecommendation? Recommendation { get; set; }
    public List<Song> MatchingSongs { get; set; } = [];
    public string? Message { get; set; }
}