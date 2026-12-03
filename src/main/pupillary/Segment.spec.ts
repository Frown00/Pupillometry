import { vi } from 'vitest';
import Segment from './Segment';

function sample(
  timestamp: number,
  leftPupil = 5,
  rightPupil = 5
): IPupilSample {
  return {
    timestamp,
    leftPupil,
    rightPupil,
    segmentActive: '',
  };
}

describe('Segment', () => {
  test('skips processing for a segment with fewer than two samples', () => {
    const segment = new Segment('Short', [sample(0)]);
    const marker: IMarker = { name: 'spy', run: vi.fn() };

    segment
      .markOutliers([marker])
      .validity(50, 0.5, 1)
      .resampling(true, 100, 0)
      .smoothing(true, 4)
      .calcResultStats()
      .reduce();

    expect(marker.run).not.toHaveBeenCalled();
    expect(segment.getInfo()).toMatchObject({
      classification: 'Wrong',
      duration: 0,
      sampleRate: 0,
    });
  });

  test('accepts a segment exactly at the missing-sample validity threshold', () => {
    const samples = [sample(0), sample(10), sample(20), sample(30)];
    samples[0].leftMark = { type: 'missing' };
    samples[0].rightMark = { type: 'missing' };
    const segment = new Segment('Threshold', samples);

    segment.calcBeforeReshape(false).validity(25, 1, 1);

    expect(segment.getInfo().classification).toBe('Valid');
    expect(segment.getInfo().stats.sample.missing).toBe(1);
  });

  test('rejects a segment above the missing-sample threshold', () => {
    const samples = [sample(0), sample(10), sample(20), sample(30)];
    samples[0].leftMark = { type: 'missing' };
    samples[0].rightMark = { type: 'missing' };
    const segment = new Segment('Invalid', samples);

    segment.calcBeforeReshape(false).validity(24, 1, 1);

    expect(segment.getInfo().classification).toBe('Invalid');
  });

  test('uses only positive means inside the inclusive baseline window', () => {
    const samples = [
      { ...sample(100), mean: 2 },
      { ...sample(150), mean: 4 },
      { ...sample(200), mean: 8 },
      { ...sample(201), mean: 100 },
    ];
    const segment = new Segment('Baseline', samples);

    segment.setBaseline({ baselineWindowSize: 100 });

    expect(segment.getInfo().baseline).toMatchObject({ value: 4 });
  });

  test('invalidates a segment whose median pupil difference exceeds its limit', () => {
    const samples = [
      sample(0, 2, 4),
      sample(10, 3, 5),
      sample(20, 4, 6),
    ];
    const segment = new Segment('Difference', samples);

    segment.calcBeforeReshape(false).validity(100, 0.5, 1);

    expect(segment.getInfo().stats.sample.correlation).toBe(1);
    expect(segment.getInfo().stats.sample.difference).toBe(2);
    expect(segment.getInfo().classification).toBe('Invalid');
  });
});
