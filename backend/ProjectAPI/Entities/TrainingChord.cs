namespace Products.Api.Models;

public class TrainingChord
{
    public int Id { get; set; }
    public string ChordName { get; set; } = string.Empty;
    public List<float> ChordNotes { get; set; } = new();
    public List<int> FretboardMap { get; set; } = new();
}