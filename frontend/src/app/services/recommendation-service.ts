import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { SongData } from './song-service';

export interface BpmRange {
  min: number;
  max: number;
}

export interface AiRecommendation {
  recommendedTags: string[];
  recommendedChords: string[];
  recommendBpmRange: BpmRange | null;
  recommendRhythm: boolean;
  reasoning: string;
  focusArea: 'rhythm' | 'chords' | 'accuracy' | 'general';
}

export interface RecommendationResponse {
  recommendation: AiRecommendation | null;
  matchingSongs: SongData[];
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class RecommendationService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:5059/api/recommendations';

  getRecommendations(): Observable<RecommendationResponse> {
    return this.http.get<RecommendationResponse>(this.apiUrl);
  }
}