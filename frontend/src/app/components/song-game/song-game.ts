import {
  Component,
  signal,
  computed,
  OnDestroy,
  ChangeDetectorRef,
  inject,
  HostListener,
  effect,
  untracked,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { MeydaAudioService } from '../../services/meyda-audio-service';
import SONG1 from './demo-song.json';
import SONG2 from './demo-song2.json';
import { TotalScoreComponent } from "../total-score/total-score";
import { toSignal } from '@angular/core/rxjs-interop';
import { map, filter, switchMap } from 'rxjs';
import { SongData, SongService } from '../../services/song-service';
import { ActivatedRoute } from '@angular/router';

type HitResult = 'hit' | 'miss' | 'wrong' | 'pending';
type TemplateSet = 'baseline' | 'guitar_voiced';

interface SongEvent {
  time: number;
  chord: string;
  direction: 'up' | 'down';
}

export interface EventState extends SongEvent {
  result: HitResult;
  detectedChord?: string;
}

export const HIT_LINE_OFFSET = 50;
export const HIT_WINDOW_MS = 200;
export const LOOKAHEAD_MS = 1800;
export const TRACK_HEIGHT = 400;
export const EARLY_MISS_WINDOW_MS = 500;

const THRESHOLD: Record<TemplateSet, number> = {
  baseline: 0.5,
  guitar_voiced: 0.45,
};

@Component({
  selector: 'app-song-game',
  standalone: true,
  imports: [CommonModule, TotalScoreComponent],
  templateUrl: './song-game.html',
  styleUrl: './song-game.scss',
})
export class SongGame implements OnDestroy {
  private readonly cdr = inject(ChangeDetectorRef);
  public readonly meydaService = inject(MeydaAudioService);
  private readonly route = inject(ActivatedRoute);
  private readonly songService = inject(SongService);

  public readonly AVAILABLE_SONGS = [SONG1, SONG2];

  public readonly isDev = signal(true);

  selectedSongIndex = signal<number>(0);
  selectedTemplateSet = signal<TemplateSet>('guitar_voiced');

  running = signal(false);
  elapsed = signal(0);
  events = signal<EventState[]>([]);

  private nextIndex = 0;
  private startTime = 0;
  private rafId: number | null = null;

  public readonly currentSong = toSignal<SongData>(
    this.route.paramMap.pipe(
      map(params => params.get('id')),
      filter((id): id is string => !!id),
      switchMap(id => this.songService.getSongById(id))
    )
  );

  displayedHits = computed(() => {
    const now = this.elapsed();
    return this.events().filter(e => {
      const timeUntil = e.time - now;
      return timeUntil <= LOOKAHEAD_MS && timeUntil >= -300;
    });
  });

  score = computed(() => {
    const events = this.events();
    return {
      hits: events.filter(e => e.result === 'hit').length,
      misses: events.filter(e => e.result === 'miss').length,
      wrongs: events.filter(e => e.result === 'wrong').length,
      total: events.length,
    };
  });

  finished = computed(() => {
    const events = this.events();
    return events.length > 0 && events.every(e => e.result !== 'pending');
  });

  constructor() {
    effect(() => {
      const strumTime = this.meydaService.lastStrumEvent();
      const chord = untracked(() => this.meydaService.currentChord());

      if (strumTime > 0 && chord !== null) {
        this.handleDetectedChord(chord);
      }
    });
  }

  ngOnDestroy(): void {
    this.stopLoop();
    this.meydaService.stopListening();
  }

  @HostListener('document:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (!this.running() || !this.isDev()) return;

    const events = this.events();
    if (this.nextIndex >= events.length) return;
    const target = events[this.nextIndex];

    if (event.key === ' ') {
      event.preventDefault();
      this.handleDetectedChord(target.chord, true);
    } else if (event.key === 'x' || event.key === 'X' || event.key === 'ч' || event.key === 'Ч') {
      event.preventDefault();
      this.handleDetectedChord('INVALID_CHORD_DEV', true);
    }
  }

  async start(): Promise<void> {
    const set = this.selectedTemplateSet();
    const songData = this.currentSong();

    if (!songData) {
      console.warn('Song data is still loading...');
      return;
    }

    this.meydaService.configure(
      songData.templateSets[set] as any,
      THRESHOLD[set],
      'fast'
    );
    await this.meydaService.startListening();

    this.events.set((songData.events as SongEvent[]).map(e => ({ ...e, result: 'pending' })));
    this.elapsed.set(0);
    this.nextIndex = 0;
    this.startTime = performance.now();
    this.running.set(true);
    this.rafId = requestAnimationFrame(() => this.tick());
  }

  reset(): void {
    this.stopLoop();
    this.meydaService.stopListening();
    this.running.set(false);
    this.elapsed.set(0);
    this.events.set([]);
    this.nextIndex = 0;
  }

  private handleDetectedChord(chord: string, isCheatTriggered = false): void {
    if (!this.running()) return;
    if (!isCheatTriggered && !this.meydaService.isHit()) return;

    const events = this.events();
    if (this.nextIndex >= events.length) return;

    const target = events[this.nextIndex];
    const now = this.elapsed();

    const timeDiff = target.time - now;
    const absDiff = Math.abs(timeDiff);

    const inWindow = absDiff <= HIT_WINDOW_MS;
    const isCorrectChord = chord === target.chord;

    const previousChord = this.nextIndex > 0 ? events[this.nextIndex - 1].chord : null;

    if (inWindow) {
      if (isCorrectChord) {
        this.setResults(this.nextIndex, 'hit', chord);
        this.nextIndex++;
      } else {
        this.setResults(this.nextIndex, 'wrong', chord);
        this.nextIndex++;
      }
    } else if (timeDiff > HIT_WINDOW_MS && timeDiff <= EARLY_MISS_WINDOW_MS) {
      if (chord !== previousChord) {
        const resultType = isCorrectChord ? 'miss' : 'wrong';
        this.setResults(this.nextIndex, resultType, chord);
        this.nextIndex++;
      }
    } else if (timeDiff < -HIT_WINDOW_MS) {
      const resultType = isCorrectChord ? 'miss' : 'wrong';
      this.setResults(this.nextIndex, resultType, chord);
      this.nextIndex++;
    }

    this.cdr.markForCheck();
  }

  private extraMisses = signal(0);

  totalScore = computed(() => {
    const s = this.score();
    return {
      hits: s.hits,
      misses: s.misses + s.wrongs + this.extraMisses(),
      total: s.total,
    };
  });

  noteY(event: EventState): number {
    const timeUntil = event.time - this.elapsed();
    const progress = 1 - (timeUntil / LOOKAHEAD_MS);
    return progress * (TRACK_HEIGHT - HIT_LINE_OFFSET);
  }

  get hitZoneHeight(): number {
    return (HIT_WINDOW_MS / LOOKAHEAD_MS) * TRACK_HEIGHT * 2;
  }

  trackByTime(_: number, event: EventState): number {
    return event.time;
  }

  private tick(): void {
    if (!this.running()) return;

    const now = performance.now() - this.startTime;
    this.elapsed.set(now);
    this.autoMiss(now);

    if (this.finished()) {
      this.stopLoop();
      this.meydaService.stopListening();
      this.running.set(false);
    }

    this.cdr.markForCheck();

    if (this.running()) {
      this.rafId = requestAnimationFrame(() => this.tick());
    }
  }

  private autoMiss(now: number): void {
    const events = this.events();
    if (
      this.nextIndex < events.length &&
      events[this.nextIndex].result === 'pending' &&
      now > events[this.nextIndex].time + HIT_WINDOW_MS + 50
    ) {
      this.setResults(this.nextIndex, 'miss', '—');
      this.nextIndex++;
    }
  }

  private setResults(index: number, result: HitResult, detectedChord: string): void {
    this.events.update(events =>
      events.map((e, i) => i === index ? { ...e, result, detectedChord } : e)
    );
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}