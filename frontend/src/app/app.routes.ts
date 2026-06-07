import { Routes } from '@angular/router';
import { HomePage } from './components/home-page/home-page';
import { SongGame } from './components/song-game/song-game';
import { ChordExcercise } from './components/chord-excercise/chord-excercise';
import { RhythmExcercise } from './components/rhythm-excercise/rhythm-excercise';

export const routes: Routes = [
    {path: "", component: HomePage, pathMatch: 'full'},
    {path: "game/:id", component: SongGame},
    {path: "excercise/:chordName", component: ChordExcercise},
    {path: "rhythm/:bpm", component: RhythmExcercise},
    {path: "**", redirectTo: ""},
];
