import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RhythmExcercise } from './rhythm-excercise';

describe('RhythmExcercise', () => {
  let component: RhythmExcercise;
  let fixture: ComponentFixture<RhythmExcercise>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RhythmExcercise]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RhythmExcercise);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
