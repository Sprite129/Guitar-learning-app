using Microsoft.EntityFrameworkCore;
using Products.Api.Models;

namespace Products.Api.Database;

public class ApplicationDbContext : DbContext
{
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : base(options) { }

    public DbSet<Song> Songs => Set<Song>();
    public DbSet<PlayHistory> PlayHistories => Set<PlayHistory>();
    public DbSet<TrainingChord> TrainingChords => Set<TrainingChord>();
    public DbSet<CachedRecommendation> CachedRecommendations => Set<CachedRecommendation>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Song>(builder =>
        {
            builder.ToTable("Songs");
            builder.HasKey(s => s.Id);
            builder.Property(s => s.Id).ValueGeneratedOnAdd();

            builder.OwnsOne(s => s.TemplateSets, ts =>
            {
                ts.ToJson();
                ts.OwnsMany(t => t.Baseline);
                ts.OwnsMany(t => t.GuitarVoiced);
            });

            builder.OwnsMany(s => s.Events, ev =>
            {
                ev.ToJson();
            });
        });

        modelBuilder.Entity<TrainingChord>(builder =>
        {
            builder.ToTable("TrainingChords");
            builder.HasKey(c => c.Id);
            builder.Property(c => c.ChordNotes);
            builder.Property(c => c.FretboardMap);
        });

        modelBuilder.Entity<CachedRecommendation>(builder =>
        {
            builder.ToTable("CachedRecommendations");
            builder.HasKey(c => c.Id);
        });
    }
}