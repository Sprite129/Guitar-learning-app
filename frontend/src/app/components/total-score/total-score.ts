import { Component, computed, input, inject, effect, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EventState } from '../song-game/song-game';
import { HistoryService } from '../../services/history-service';

export interface PlayHistoryObject {
  songId: number;
  overallAccuracy: number;
  rhythmProblem: boolean;
  rhythmAccuracy: number;
  problematicChords: Array<string>;
}

@Component({
  selector: 'app-total-score',
  standalone: true,
  imports: [CommonModule],
  templateUrl: "./total-score.html",
  styleUrl: "./total-score.scss"
})
export class TotalScoreComponent {
  private readonly historyService = inject(HistoryService);

  songId = input<number>(); 
  events = input.required<EventState[]>();
  errorThreshold = input<number>(30);
  zScoreThreshold = input<number>(1.0);

  constructor() {
    effect(() => {
      const id = this.songId();
      const currentStats = this.stats();

      if (!id || !currentStats) return;

      const payload: PlayHistoryObject = {
        songId: id,
        overallAccuracy: currentStats.overallAccuracy,
        rhythmProblem: currentStats.primaryIssue === 'rhythm',
        rhythmAccuracy: currentStats.rhythmAccuracy,
        problematicChords: currentStats.problematicChords.map(c => c.chord)
      };

      untracked(() => {
        this.historyService.saveHistory(payload).subscribe({
          next: () => console.log('History saved successfully!'),
          error: (err) => console.error('Failed to save history:', err)
        });
      });
    });
  }

  stats = computed(() => {
    const events = this.events();
    if (events.length === 0) return null;

    const total = events.length;
    let hits = 0;
    let timingHits = 0;
    let totalMisses = 0;
    let totalWrongs = 0;

    const chordStats = new Map<string, { expected: number; errors: number; mistakes: Record<string, number> }>();

    for (const e of events) {
      if (!chordStats.has(e.chord)) {
        chordStats.set(e.chord, { expected: 0, errors: 0, mistakes: {} });
      }
      const stat = chordStats.get(e.chord)!;
      stat.expected++;

      if (e.result === 'hit') {
        hits++;
        timingHits++;
      } else if (e.result === 'wrong') {
        timingHits++;
        stat.errors++;
        totalWrongs++;
        if (e.detectedChord) {
          stat.mistakes[e.detectedChord] = (stat.mistakes[e.detectedChord] || 0) + 1;
        }
      } else if (e.result === 'miss') {
        stat.errors++;
        totalMisses++;
      }
    }

    const overallAccuracy = Math.round((hits / total) * 100);
    const rhythmAccuracy = Math.round((timingHits / total) * 100);

    let primaryIssue: 'rhythm' | 'chords' | 'none' = 'none';
    if (totalMisses + totalWrongs > 0) {
      primaryIssue = totalMisses > totalWrongs ? 'rhythm' : 'chords';
    }

    const chordErrorRates = Array.from(chordStats.entries()).map(([chord, data]) => ({
      chord,
      rate: data.errors / data.expected,
      data
    }));

    const meanRate = chordErrorRates.reduce((sum, c) => sum + c.rate, 0) / chordErrorRates.length;
    const variance = chordErrorRates.reduce((sum, c) => sum + Math.pow(c.rate - meanRate, 2), 0) / chordErrorRates.length;
    const stdDev = Math.sqrt(variance);

    const currentThreshold = this.errorThreshold() / 100;
    const currentZ = this.zScoreThreshold();

    const problematicChords = chordErrorRates
      .filter(c => {
        if (c.rate < currentThreshold) return false;
        if (meanRate >= currentThreshold) return true;
        if (stdDev < 0.01) return true;
        const zScore = (c.rate - meanRate) / stdDev;
        return zScore >= currentZ;
      })
      .map(c => {
        const errorRatePercent = Math.round(c.rate * 100);
        let mostFrequentMistake = null;
        const mistakesEntries = Object.entries(c.data.mistakes);
        if (mistakesEntries.length > 0) {
          mostFrequentMistake = mistakesEntries.sort((a, b) => b[1] - a[1])[0][0];
        }

        return { 
          chord: c.chord, 
          expected: c.data.expected, 
          errors: c.data.errors, 
          errorRate: errorRatePercent, 
          mostFrequentMistake 
        };
      })
      .sort((a, b) => b.errorRate - a.errorRate);

    return { 
      overallAccuracy, 
      rhythmAccuracy, 
      problematicChords, 
      primaryIssue, 
      totalMisses, 
      totalWrongs 
    };
  });
}