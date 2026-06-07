import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TotalScore } from './total-score';

describe('TotalScore', () => {
  let component: TotalScore;
  let fixture: ComponentFixture<TotalScore>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TotalScore]
    })
    .compileComponents();

    fixture = TestBed.createComponent(TotalScore);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
