import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SongGame } from './song-game';

describe('SongGame', () => {
  let component: SongGame;
  let fixture: ComponentFixture<SongGame>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SongGame]
    })
    .compileComponents();

    fixture = TestBed.createComponent(SongGame);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
