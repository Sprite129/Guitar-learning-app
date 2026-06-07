import { TestBed } from '@angular/core/testing';

import { MeydaAudioService } from './meyda-audio-service';

describe('MeydaAudioService', () => {
  let service: MeydaAudioService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(MeydaAudioService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
