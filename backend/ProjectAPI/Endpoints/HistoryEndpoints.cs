using Microsoft.EntityFrameworkCore;
using Products.Api.Database;
using Products.Api.Models;

namespace Products.Api.Endpoints;

public static class HistoryEndpoints
{
    public static void MapHistoryEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/history")
                       .WithTags("Play History");

        group.MapGet("/", async (ApplicationDbContext db, int limit = 50) =>
        {
            var history = await db.PlayHistories
                .OrderByDescending(h => h.Id)
                .Take(limit)
                .ToListAsync();

            return Results.Ok(history);
        });

        group.MapGet("/song/{songId:int}", async (int songId, ApplicationDbContext db) =>
        {
            var history = await db.PlayHistories
                .Where(h => h.SongId == songId)
                .ToListAsync();
            return Results.Ok(history);
        });

        group.MapPost("/", async (PlayHistory history, ApplicationDbContext db) =>
        {
            db.PlayHistories.Add(history);
            await db.SaveChangesAsync();
            return Results.Created($"/api/history/{history.Id}", history);
        });

        group.MapDelete("/", async (ApplicationDbContext db) =>
        {
            await db.PlayHistories.ExecuteDeleteAsync();
            
            return Results.NoContent();
        });

        group.MapDelete("/{id:int}", async (int id, ApplicationDbContext db) =>
        {
            var record = await db.PlayHistories.FindAsync(id);
            if (record is null) return Results.NotFound();

            db.PlayHistories.Remove(record);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }
}