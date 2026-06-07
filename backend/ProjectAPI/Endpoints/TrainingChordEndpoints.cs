using Microsoft.EntityFrameworkCore;
using Products.Api.Database;
using Products.Api.Models;

namespace Products.Api.Endpoints;

public static class TrainingChordEndpoints
{
    public static void MapTrainingChordEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/training-chords")
                       .WithTags("Training Chords");

        group.MapGet("/", async (ApplicationDbContext context) =>
        {
            var chords = await context.TrainingChords.ToListAsync();
            return Results.Ok(chords);
        });

        group.MapGet("/{name}", async (string name, ApplicationDbContext context) =>
        {
            var chord = await context.TrainingChords
                .FirstOrDefaultAsync(c => c.ChordName.ToLower() == name.ToLower());

            return chord is not null ? Results.Ok(chord) : Results.NotFound($"Chord {name} not found.");
        });

        group.MapPost("/", async (TrainingChord chord, ApplicationDbContext context) =>
        {
            var exists = await context.TrainingChords.AnyAsync(c => c.ChordName.ToLower() == chord.ChordName.ToLower());
            if (exists)
            {
                return Results.BadRequest($"Chord with name '{chord.ChordName}' already exists.");
            }

            context.TrainingChords.Add(chord);
            await context.SaveChangesAsync();

            return Results.Created($"/api/training-chords/{chord.ChordName}", chord);
        });

        group.MapPut("/{id:int}", async (int id, TrainingChord updatedChord, ApplicationDbContext context) =>
        {
            var chord = await context.TrainingChords.FindAsync(id);
            if (chord is null) return Results.NotFound($"Chord with ID {id} not found.");

            if (chord.ChordName.ToLower() != updatedChord.ChordName.ToLower())
            {
                var nameExists = await context.TrainingChords.AnyAsync(c => c.ChordName.ToLower() == updatedChord.ChordName.ToLower());
                if (nameExists) return Results.BadRequest($"Chord with name '{updatedChord.ChordName}' already exists.");
            }

            chord.ChordName = updatedChord.ChordName;
            chord.ChordNotes = updatedChord.ChordNotes;
            chord.FretboardMap = updatedChord.FretboardMap;

            await context.SaveChangesAsync();
            return Results.NoContent();
        });
    }
}