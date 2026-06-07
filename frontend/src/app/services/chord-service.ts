import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface TrainingChord {
  id: number,
  chordName: string,
  chordNotes: number[],
  fretboardMap: number[],
};

@Injectable({
  providedIn: 'root',
})
export class ChordService {
  private readonly http = inject(HttpClient);
  private readonly URL = 'http://localhost:5059/api/training-chords'

  public getChordByName(chordName: string): Observable<TrainingChord> {
    const encodedChord = encodeURIComponent(chordName);

    return this.http.get<TrainingChord>(`${this.URL}/${encodedChord}`);
  }
}
