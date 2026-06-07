using Microsoft.EntityFrameworkCore;
using Products.Api.Database;
using Products.Api.Models;

namespace Products.Api.Endpoints;

public static class SongEndpoints
{
    public static void MapSongEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/api/songs")
                       .WithTags("Songs");

        group.MapGet("/", async (ApplicationDbContext db) =>
        {
            var songs = await db.Songs.ToListAsync();
            return Results.Ok(songs);
        });

        group.MapGet("/{id:int}", async (int id, ApplicationDbContext db) =>
        {
            var song = await db.Songs.FindAsync(id);
            return song is not null ? Results.Ok(song) : Results.NotFound();
        });

        group.MapPost("/", async (Song song, ApplicationDbContext db) =>
        {
            db.Songs.Add(song);
            await db.SaveChangesAsync();
            return Results.Created($"/api/songs/{song.Id}", song);
        });

        group.MapPut("/{id:int}", async (int id, Song updatedSong, ApplicationDbContext db) =>
        {
            var song = await db.Songs.FindAsync(id);
            if (song is null) return Results.NotFound($"Song with ID {id} not found.");

            song.Title = updatedSong.Title;
            song.Tags = updatedSong.Tags;
            song.Bpm = updatedSong.Bpm;
            song.TemplateSets = updatedSong.TemplateSets;
            song.Events = updatedSong.Events;

            await db.SaveChangesAsync();
            return Results.NoContent();
        });

        group.MapDelete("/{id:int}", async (int id, ApplicationDbContext db) =>
        {
            var song = await db.Songs.FindAsync(id);
            if (song is null) return Results.NotFound();

            db.Songs.Remove(song);
            await db.SaveChangesAsync();
            return Results.NoContent();
        });
    }
}