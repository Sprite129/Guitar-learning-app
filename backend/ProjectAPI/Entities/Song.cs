using System.Text.Json.Serialization;

public class Song
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public List<string> Tags { get; set; } = new();
    public int Bpm { get; set; }
    
    public TemplateSets TemplateSets { get; set; } = new();
    public List<SongEvent> Events { get; set; } = new();
}

public class TemplateSets
{
    [JsonPropertyName("baseline")]
    public List<TemplateChord> Baseline { get; set; } = new();

    [JsonPropertyName("guitar_voiced")]
    public List<TemplateChord> GuitarVoiced { get; set; } = new();
}

public class TemplateChord
{
    public string Name { get; set; } = string.Empty;
    public List<double> Weights { get; set; } = new();
}

public class SongEvent
{
    public int Time { get; set; }
    public string Chord { get; set; } = string.Empty;
    public string Direction { get; set; } = string.Empty;
}