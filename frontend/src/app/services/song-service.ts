import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ChordTemplate {
  name: string;
  weights: number[];
}

export interface SongData {
  id: number;
  title: string;
  tags: string[];
  bpm: number;
  templateSets: {
    baseline: ChordTemplate[];
    guitar_voiced: ChordTemplate[];
    [key: string]: ChordTemplate[];
  };
  events: { time: number; chord: string; direction: 'up' | 'down' }[];
}

@Injectable({
  providedIn: 'root',
})
export class SongService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:5059/api/songs';

  public getSongById(id: string | number): Observable<SongData> {
    return this.http.get<SongData>(`${this.apiUrl}/${id}`);
  }

  public getAll(): Observable<SongData[]> {
    return this.http.get<SongData[]>(this.apiUrl);
  }
}