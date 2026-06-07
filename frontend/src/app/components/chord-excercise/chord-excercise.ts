import { Component, computed, effect, inject, OnDestroy, signal } from '@angular/core';
import { MeydaAudioService } from '../../services/meyda-audio-service';
import { ActivatedRoute } from '@angular/router';
import { ChordService, TrainingChord } from '../../services/chord-service';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map, switchMap, tap } from 'rxjs';

@Component({
  selector: 'app-chord-excercise',
  imports: [],
  templateUrl: './chord-excercise.html',
  styleUrl: './chord-excercise.scss',
})
export class ChordExcercise implements OnDestroy {
  private readonly audioService = inject(MeydaAudioService);
  private readonly route = inject(ActivatedRoute);
  private readonly chordService = inject(ChordService);

  param = toSignal(this.route.paramMap.pipe(
    map(params => params.get('chordName')),
    tap(chord => console.log(chord))
  ));

  chordInfo = toSignal<TrainingChord>(
    this.route.paramMap.pipe(
      map(params => params.get("chordName")),
      filter((chordName): chordName is string => !!chordName),
      switchMap(chordName => this.chordService.getChordByName(chordName))
    )
  );

  isAudioActive = computed(() => this.audioService.isHit());
  readyToStart = computed(() => !!this.chordInfo());
  
  trainingStatus = signal<'idle' | 'listening' | 'success' | 'failed'>('idle');
  cheatEnabled: boolean = true;
  
  chordDiagramFull: number[][] = [];
  displayLowestFret: number = 1;
  
  private failedResetTimeoutId: any = null;

  constructor() {
    effect(() => {
      if (this.readyToStart()) {
        const diagram = this.generateFullChordDiagram();
        if (diagram) {
          this.chordDiagramFull = diagram;
        }
      }
    });

    effect(() => {
      const recognized = this.audioService.currentChord();
      const target = this.chordInfo()?.chordName;

      if (recognized && target && recognized === target && this.trainingStatus() === 'listening') {
        this.handleSuccess();
      }
    });

    effect((onCleanup) => {
      const isHit = this.audioService.isHit();
      const status = this.trainingStatus();

      if (isHit && status === 'listening') {
        const id = setTimeout(() => {
          const currentRecognized = this.audioService.currentChord();
          const target = this.chordInfo()?.chordName;

          if (this.trainingStatus() === 'listening' && currentRecognized !== target) {
            this.handleFailure();
          }
        }, 1200);

        onCleanup(() => clearTimeout(id));
      }
    });
  }

  startListening(): void {
    const info = this.chordInfo();
    if (!info) return;

    this.clearFailedTimeout();
    this.trainingStatus.set('listening');

    this.audioService.configure(
      [{ name: info.chordName, weights: info.chordNotes }],
      0.65,
      'slow'
    );

    this.audioService.startListening()
      .catch(err => console.error('Audio context error:', err));
  }

  handleSuccess(): void {
    this.clearFailedTimeout();
    this.trainingStatus.set('success');
  }

  handleFailure(): void {
    this.clearFailedTimeout();
    this.trainingStatus.set('failed');

    this.failedResetTimeoutId = setTimeout(() => {
      if (this.trainingStatus() === 'failed') {
        this.trainingStatus.set('listening');
      }
    }, 1850); 
  }

  onInstaWinClick(): void {
    if (this.cheatEnabled && this.trainingStatus() === 'listening') {
      this.handleSuccess();
    }
  }

  private clearFailedTimeout(): void {
    if (this.failedResetTimeoutId) {
      clearTimeout(this.failedResetTimeoutId);
      this.failedResetTimeoutId = null;
    }
  }

  ngOnDestroy(): void {
    this.clearFailedTimeout();
    this.audioService.stopListening();
  }

  private generateFullChordDiagram() {
    if(!this.chordInfo()) return;

    const chordDiagram: number[][] = [];
    const chordArray: number[] = this.chordInfo()?.fretboardMap!;
    const {lowest, highest} = this.findLowestAndHighest(chordArray);

    const lowestDisplayFret = lowest - 1 <= 0 ? 1 : lowest - 1;
    this.displayLowestFret = lowestDisplayFret;
    
    const highestDisplayFret = highest + 1;
    const arrayFretsNumber = highestDisplayFret - lowestDisplayFret + 1;

    for(let i = 0; i < 6; i++) {
      chordDiagram[i] = [];
      for(let j = 0; j <= arrayFretsNumber; j++) {
        const currentFret = lowestDisplayFret + (j - 1);
        
        if(j === 0) {
          if(chordArray[i] === -1) chordDiagram[i][j] = -1;
          else if(chordArray[i] === 0) chordDiagram[i][j] = 1;
          else chordDiagram[i][j] = 0;
          continue;
        }

        if(chordArray[i] === currentFret) chordDiagram[i][j] = 1;
        else chordDiagram[i][j] = 0;
      }
    }
    return chordDiagram.reverse();
  }

  private findLowestAndHighest(array: number[]) {
    const nonZeroFrets = array.filter(a => a > 0).sort((a, b) => a - b);
    return {
      lowest: nonZeroFrets[0] || 1,
      highest: nonZeroFrets[nonZeroFrets.length - 1] || 1,
    }
  }
}