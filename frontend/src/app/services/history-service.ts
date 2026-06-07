import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { PlayHistoryObject } from '../components/total-score/total-score';

@Injectable({
  providedIn: 'root'
})
export class HistoryService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'http://localhost:5059/api/history';

  public saveHistory(history: PlayHistoryObject): Observable<any> {
    return this.http.post<any>(this.apiUrl, history);
  }
}