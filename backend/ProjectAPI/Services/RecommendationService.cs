using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Products.Api.Models;

namespace Products.Api.Services;

public class AiRecommendation
{
    [JsonPropertyName("recommendedTags")]
    public List<string> RecommendedTags { get; set; } = new();

    [JsonPropertyName("recommendedChords")]
    public List<string> RecommendedChords { get; set; } = new();

    [JsonPropertyName("recommendBpmRange")]
    public BpmRange? RecommendBpmRange { get; set; }

    [JsonPropertyName("recommendRhythm")]
    public bool RecommendRhythm { get; set; }

    [JsonPropertyName("reasoning")]
    public string Reasoning { get; set; } = string.Empty;

    [JsonPropertyName("focusArea")]
    public string FocusArea { get; set; } = string.Empty;
}

public class BpmRange
{
    [JsonPropertyName("min")]
    public int Min { get; set; }

    [JsonPropertyName("max")]
    public int Max { get; set; }
}

public class RecommendationService
{
    private readonly HttpClient _http;
    private readonly ILogger<RecommendationService> _logger;
    private readonly string _apiKey;
    private const string GeminiApiUrl = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

    public RecommendationService(HttpClient http, IConfiguration config, ILogger<RecommendationService> logger)
    {
        _http = http;
        _logger = logger;
        _apiKey = config["Google:ApiKey"]
                  ?? throw new InvalidOperationException("Google:ApiKey is not configured в appsettings.json.");
    }

    public async Task<AiRecommendation> GetRecommendationsAsync(
    List<PlayHistory> recentHistory,
    List<Song> allSongs,
    CancellationToken ct = default)
    {
        var systemPrompt = BuildSystemPrompt(allSongs);
        var userPrompt = BuildUserPrompt(recentHistory, allSongs);

        var requestBody = new
        {
            systemInstruction = new
            {
                parts = new[] { new { text = systemPrompt } }
            },
            contents = new[]
            {
            new
            {
                role = "user",
                parts = new[] { new { text = userPrompt } }
            }
        },
            generationConfig = new
            {
                temperature = 0.2,
                responseMimeType = "application/json"
            }
        };

        var json = JsonSerializer.Serialize(requestBody, new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });

        var urlWithKey = $"{GeminiApiUrl}?key={_apiKey}";

        using var request = new HttpRequestMessage(HttpMethod.Post, urlWithKey);

        request.Content = new StringContent(json, Encoding.UTF8, "application/json");

        var response = await _http.SendAsync(request, ct);
        var raw = await response.Content.ReadAsStringAsync(ct);

        if (!response.IsSuccessStatusCode)
        {
            _logger.LogError("Gemini API Error. Status: {Status}, Response: {Raw}", response.StatusCode, raw);
        }
        response.EnsureSuccessStatusCode();

        _logger.LogDebug("Gemini raw response: {raw}", raw);

        using var doc = JsonDocument.Parse(raw);
        var text = doc.RootElement
            .GetProperty("candidates")[0]
            .GetProperty("content")
            .GetProperty("parts")[0]
            .GetProperty("text")
            .GetString() ?? "{}";

        var recommendation = JsonSerializer.Deserialize<AiRecommendation>(text, new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true
        }) ?? new AiRecommendation();

        return recommendation;
    }

    private static string BuildSystemPrompt(List<Song> allSongs)
    {
        var availableTags = allSongs.SelectMany(s => s.Tags).Distinct().OrderBy(t => t).ToList();
        var availableChords = allSongs.SelectMany(s => s.Events.Select(e => e.Chord)).Distinct().OrderBy(c => c).ToList();

        return $$"""
        You are a guitar learning assistant embedded in a practice app.
        Your task is to analyze a student's recent play history and return a JSON recommendation object.

        Available song tags in the system: {{string.Join(", ", availableTags)}}
        Available chords in songs: {{string.Join(", ", availableChords)}}

        Rules:
        - If rhythmProblem appears in more than 50% of recent sessions, set recommendRhythm to true.
        - recommendedChords must be chords from the problematicChords lists that appear in available chords.
        
        - STRICT GENRE MATCHING RULE: 
        * Analyze the "songGenresAndTags" from the student's recent history. Identify their preferred genres (e.g., "folk", "rock").
        * Your recommendedTags MUST include these exact genre tags. 
        * CRITICAL: Do NOT introduce or suggest genres that the student has NOT played (e.g., do not suggest "pop" or "country" if they only played "folk" and "rock"). Strictly respect their taste.
        * Combine their preferred genre tags with technical tags needed for their level (e.g., ["folk", "fingerpicking"]).

        - recommendBpmRange should be slightly below the average bpm of played songs if accuracy is below 70%.
        - focusArea must be one of: "rhythm", "chords", "accuracy", "general".
        - CRITICAL: reasoning must be written as direct, friendly, and encouraging advice TO THE STUDENT (use second-person pronouns: "You", "Your", "You're"). It will be displayed directly to them in the UI. Keep it to 1-2 sentences in English.

        Ensure the output strictly follows this JSON format:
        {
        "recommendedTags": ["folk", "acoustic", "fingerpicking"],
        "recommendedChords": ["Am", "C"],
        "recommendBpmRange": { "min": 60, "max": 90 },
        "recommendRhythm": true,
        "reasoning": "You are making steady progress, but transitioning between these chords seems a bit tricky right now. Let's focus on building muscle memory at a slightly slower pace!",
        "focusArea": "rhythm"
        }
        """;
    }

    private static string BuildUserPrompt(List<PlayHistory> history, List<Song> allSongs)
    {
        var enrichedHistory = history.Select(h =>
        {
            var song = allSongs.FirstOrDefault(s => s.Id == h.SongId);

            return new
            {
                SongTitle = song?.Title ?? "Unknown Song",
                SongGenresAndTags = song?.Tags ?? new List<string>(),
                Bpm = song?.Bpm ?? 0,
                h.OverallAccuracy,
                h.RhythmProblem,
                h.RhythmAccuracy,
                h.ProblematicChords
            };
        }).ToList();

        var historyJson = JsonSerializer.Serialize(enrichedHistory, new JsonSerializerOptions
        {
            WriteIndented = true,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        });

        return $"Here are the student's last {history.Count} play sessions with explicit song metadata:\n{historyJson}\n\nGenerate a recommendation based on this data.";
    }
}