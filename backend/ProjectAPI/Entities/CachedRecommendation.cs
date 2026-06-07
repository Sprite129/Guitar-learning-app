namespace Products.Api.Models;

public class CachedRecommendation
{
    public int Id { get; set; }
    public string RecommendationJson { get; set; } = string.Empty;
    public int GeneratedAtHistoryCount { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}