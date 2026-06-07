import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ChordExcercise } from './chord-excercise';

describe('ChordExcercise', () => {
  let component: ChordExcercise;
  let fixture: ComponentFixture<ChordExcercise>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChordExcercise]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ChordExcercise);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
