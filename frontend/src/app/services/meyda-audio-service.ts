import { Injectable, signal } from '@angular/core';
import Meyda from 'meyda';
import { MeydaAnalyzer } from 'meyda/dist/esm/meyda-wa';

export interface ChordTemplate {
  name: string;
  weights: number[];
}

export type AnalysisMode = 'fast' | 'slow';

const FAST_FRAMES = 3;
const SLOW_FRAMES = 10;

@Injectable({ providedIn: 'root' })
export class MeydaAudioService {
  private readonly RMS_THRESHOLD = 0.02;
  private readonly SILENCE_RMS = 0.01;
  private readonly NOISE_GATE = 0.25;

  private readonly STRUM_THRESHOLD = 0.015;

  private templates: ChordTemplate[] | null = null;
  private threshold = 0.5;
  private mode: AnalysisMode = 'fast';

  currentChord = signal<string | null>(null);
  isHit = signal<boolean>(false);

  lastStrumEvent = signal<number>(0);

  private analyzer: MeydaAnalyzer | null = null;
  private audioContext: AudioContext | null = null;
  private stream: MediaStream | null = null;

  private chromaBuffer: number[][] = [];
  private targetFrames = FAST_FRAMES;
  private prevRMS: number = 0;
  private isWatiningAnalysis: boolean = false;

  configure(templates: ChordTemplate[], threshold: number, mode: AnalysisMode): void {
    this.templates = templates;
    this.threshold = threshold;
    this.mode = mode;
    this.targetFrames = mode === 'fast' ? FAST_FRAMES : SLOW_FRAMES;
  }

  setMode(mode: AnalysisMode): void {
    this.mode = mode;
    this.targetFrames = mode === 'fast' ? FAST_FRAMES : SLOW_FRAMES;
  }

  async startListening(): Promise<void> {
    if (this.analyzer) return;

    this.chromaBuffer = [];
    this.currentChord.set(null);

    this.audioContext = new AudioContext();
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const source = this.audioContext.createMediaStreamSource(this.stream);

    this.analyzer = Meyda.createMeydaAnalyzer({
      audioContext: this.audioContext,
      source,
      bufferSize: 4096,
      featureExtractors: ['chroma', 'rms'],
      callback: (features: any) => {
        if (!features?.chroma) return;
        this.processFrame(features.chroma as number[], features.rms as number);
      },
    });

    this.analyzer.start();
  }

  stopListening(): void {
    this.analyzer?.stop();
    this.analyzer = null;
    this.stream?.getTracks().forEach(t => t.stop());
    this.stream = null;
    this.audioContext?.close();
    this.audioContext = null;
    this.chromaBuffer = [];
    this.currentChord.set(null);
  }

  private processFrame(chroma: number[], rms: number): void {
    if (!this.templates) return;

    const deltaRMS = rms - this.prevRMS;
    this.prevRMS = rms;


    if (deltaRMS > this.STRUM_THRESHOLD && rms > this.RMS_THRESHOLD) {
      this.isHit.set(true);
      this.isWatiningAnalysis = true;
      this.chromaBuffer = [];
    }

    if (deltaRMS < 0 && !this.isWatiningAnalysis) {
      this.isHit.set(false);
    }

    if (this.isWatiningAnalysis) {
      this.chromaBuffer.push(chroma);

      if (this.chromaBuffer.length >= this.targetFrames) {
        const verdict = this.analyse(this.chromaBuffer);

        if (verdict) {
          this.currentChord.set(verdict);
          this.lastStrumEvent.set(performance.now());
        } else {
          this.currentChord.set(null);
        }

        this.isWatiningAnalysis = false;

        if (rms < this.prevRMS) {
          this.isHit.set(false);
        }
      }
    } else if (rms < this.SILENCE_RMS) {
      this.currentChord.set(null);
      this.isHit.set(false);
      this.chromaBuffer = [];
    }
  }

  private analyse(frames: number[][]): string | null {
    if (!this.templates) return null;

    const votes: Record<string, number> = {};

    for (const chroma of frames) {
      const clean = this.applyNoiseGate(chroma);
      let bestName = null as string | null;
      let bestSim = -Infinity;

      for (const t of this.templates) {
        const sim = this.cosineSimilarity(clean, t.weights);
        if (sim > bestSim) { bestSim = sim; bestName = t.name; }
      }

      if (bestName && bestSim >= this.threshold) {
        votes[bestName] = (votes[bestName] ?? 0) + 1;
      }
    }

    const winner = Object.entries(votes).sort((a, b) => b[1] - a[1])[0];
    return winner ? winner[0] : null;
  }

  private applyNoiseGate(chroma: number[]): number[] {
    return chroma.map(v => v >= this.NOISE_GATE ? v : 0);
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    let dot = 0, magA = 0, magB = 0;
    for (let i = 0; i < 12; i++) {
      dot += a[i] * b[i];
      magA += a[i] * a[i];
      magB += b[i] * b[i];
    }
    if (magA === 0 || magB === 0) return 0;
    return dot / (Math.sqrt(magA) * Math.sqrt(magB));
  }
}