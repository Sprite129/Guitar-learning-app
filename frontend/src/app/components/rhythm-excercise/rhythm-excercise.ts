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
  OnInit,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { MeydaAudioService } from '../../services/meyda-audio-service';

type HitResult = 'hit' | 'miss' | 'pending';

export interface EventState {
  time: number;
  result: HitResult;
}

export const HIT_LINE_OFFSET = 50;
export const HIT_WINDOW_MS = 150;
export const LOOKAHEAD_MS = 1800;
export const TRACK_HEIGHT = 400;
export const EARLY_MISS_WINDOW_MS = 400;

@Component({
  selector: 'app-rhythm-trainer',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './rhythm-excercise.html',
  styleUrl: './rhythm-excercise.scss',
})
export class RhythmExcercise implements OnInit, OnDestroy {
  private readonly cdr = inject(ChangeDetectorRef);
  public readonly meydaService = inject(MeydaAudioService);
  private readonly route = inject(ActivatedRoute);

  public readonly isDev = signal(true);

  bpm = signal<number>(120);
  doubleTime = signal<boolean>(false);
  totalBeats = signal<number>(16);

  running = signal(false);
  elapsed = signal(0);
  events = signal<EventState[]>([]);

  private nextIndex = 0;
  private startTime = 0;
  private rafId: number | null = null;
  private lastHitTime = 0;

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
      total: events.length,
    };
  });

  accuracy = computed(() => {
    const score = this.score();
    if (score.total === 0) return 0;
    return (score.hits / score.total) * 100;
  });

  finished = computed(() => {
    const events = this.events();
    return events.length > 0 && events.every(e => e.result !== 'pending');
  });

  constructor() {
    effect(() => {
      const isHit = this.meydaService.isHit();
      if (isHit) {
        untracked(() => this.handleHit());
      }
    });
  }

  ngOnInit(): void {
    const routeBpm = this.route.snapshot.queryParamMap.get('bpm') || this.route.snapshot.paramMap.get('bpm');
    if (routeBpm && !isNaN(+routeBpm)) {
      this.bpm.set(+routeBpm);
    }
  }

  ngOnDestroy(): void {
    this.stopLoop();
    this.meydaService.stopListening();
  }

  @HostListener('document:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (!this.running() || !this.isDev()) return;

    if (event.key === ' ') {
      event.preventDefault();
      this.handleHit(true);
    }
  }

  async start(): Promise<void> {
    this.meydaService.configure(
      [{ name: 'RhythmTemplate', weights: new Array(12).fill(1) }],
      0.5,
      'fast'
    );
    await this.meydaService.startListening();

    this.generateRhythmTrack();
    this.elapsed.set(0);
    this.nextIndex = 0;
    this.lastHitTime = 0;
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

  private generateRhythmTrack(): void {
    const baseInterval = 60000 / this.bpm();
    const interval = this.doubleTime() ? baseInterval / 2 : baseInterval;
    const startDelay = 2000;
    const generated: EventState[] = [];

    for (let i = 0; i < this.totalBeats(); i++) {
      generated.push({
        time: startDelay + (i * interval),
        result: 'pending'
      });
    }
    
    this.events.set(generated);
  }

  private handleHit(isCheatTriggered = false): void {
    if (!this.running()) return;

    const nowTime = performance.now();
    if (!isCheatTriggered && (nowTime - this.lastHitTime < 150)) return;
    this.lastHitTime = nowTime;

    const events = this.events();
    if (this.nextIndex >= events.length) return;

    const target = events[this.nextIndex];
    const now = this.elapsed();

    const timeDiff = target.time - now;
    const absDiff = Math.abs(timeDiff);

    if (absDiff <= HIT_WINDOW_MS) {
      this.setResult(this.nextIndex, 'hit');
      this.nextIndex++;
    } else if (timeDiff > HIT_WINDOW_MS && timeDiff <= EARLY_MISS_WINDOW_MS) {
      this.setResult(this.nextIndex, 'miss');
      this.nextIndex++;
    } else if (timeDiff < -HIT_WINDOW_MS) {
      this.setResult(this.nextIndex, 'miss');
      this.nextIndex++;
    }

    this.cdr.markForCheck();
  }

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
      this.setResult(this.nextIndex, 'miss');
      this.nextIndex++;
    }
  }

  private setResult(index: number, result: HitResult): void {
    this.events.update(events =>
      events.map((e, i) => i === index ? { ...e, result } : e)
    );
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }
}