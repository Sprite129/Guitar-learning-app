import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SongData, SongService } from '../../services/song-service';
import { RecommendationService, RecommendationResponse } from '../../services/recommendation-service';

const PAGE_SIZE = 6;

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss'
})
export class HomePage implements OnInit {
  private readonly recService = inject(RecommendationService);
  private readonly songsService = inject(SongService);

  recLoading = signal(true);
  recError = signal<string | null>(null);
  recData = signal<RecommendationResponse | null>(null);

  allSongs = signal<SongData[]>([]);
  songsLoading = signal(true);
  currentPage = signal(1);

  totalPages = computed(() => Math.ceil(this.allSongs().length / PAGE_SIZE));

  pagedSongs = computed(() => {
    const start = (this.currentPage() - 1) * PAGE_SIZE;
    return this.allSongs().slice(start, start + PAGE_SIZE);
  });

  pages = computed(() =>
    Array.from({ length: this.totalPages() }, (_, i) => i + 1)
  );

  availableChords = computed(() => {
    const set = new Set<string>();
    this.allSongs().forEach(s => s.events.forEach(e => set.add(e.chord)));
    this.recData()?.recommendation?.recommendedChords.forEach(c => set.add(c));
    return Array.from(set).sort();
  });

  selectedChord = signal<string>('');
  selectedBpm = signal<number>(120);

  ngOnInit(): void {
    this.loadRecommendations();
    this.loadSongs();
  }

  loadRecommendations(): void {
    this.recLoading.set(true);
    this.recError.set(null);

    this.recService.getRecommendations().subscribe({
      next: (response) => {
        this.recData.set(response);
        const firstChord = response.recommendation?.recommendedChords[0];
        if (firstChord) this.selectedChord.set(firstChord);
        const bpm = response.recommendation?.recommendBpmRange?.min;
        if (bpm) this.selectedBpm.set(bpm);
        this.recLoading.set(false);
      },
      error: () => {
        this.recError.set('Could not load recommendations. Is the backend running?');
        this.recLoading.set(false);
      }
    });
  }

  loadSongs(): void {
    this.songsLoading.set(true);
    this.songsService.getAll().subscribe({
      next: (songs) => {
        this.allSongs.set(songs);
        this.songsLoading.set(false);
      },
      error: () => this.songsLoading.set(false)
    });
  }

  goToPage(p: number): void {
    if (p >= 1 && p <= this.totalPages()) this.currentPage.set(p);
  }

  get rhythmBpm(): number {
    return this.recData()?.recommendation?.recommendBpmRange?.min ?? 100;
  }
}