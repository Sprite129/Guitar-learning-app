namespace Products.Api.Models;

public class PlayHistory
{
    public int Id { get; set; }
    public int SongId { get; set; }
    public double OverallAccuracy { get; set; }
    public bool RhythmProblem { get; set; }
    public double RhythmAccuracy { get; set; }
    public List<string> ProblematicChords { get; set; } = new();
}