import TemporallyIsolatedMarker from './TemporallyIsolatedMarker';

function sample(timestamp: number): IPupilMarked {
  return {
    timestamp,
    leftPupil: 5,
    rightPupil: 5,
    segmentActive: '',
  };
}

describe('TemporallyIsolatedMarker', () => {
  test('marks a short island bounded by qualifying gaps', () => {
    const samples = [0, 50, 60, 110].map(sample);

    new TemporallyIsolatedMarker(10, 40).run(samples);

    expect(samples[1].leftMark).toEqual({
      type: 'outliers',
      algorithm: 'Temporal Isolated Island',
    });
    expect(samples[2].rightMark).toEqual({
      type: 'outliers',
      algorithm: 'Temporal Isolated Island',
    });
    expect(samples[0].leftMark).toBeUndefined();
    expect(samples[3].rightMark).toBeUndefined();
  });

  test('keeps existing marks and evaluates each eye independently', () => {
    const samples = [0, 50, 60, 110].map(sample);
    samples[1].leftMark = { type: 'invalid' };

    new TemporallyIsolatedMarker(10, 40).run(samples);

    expect(samples[1].leftMark).toEqual({ type: 'invalid' });
    expect(samples[2].leftMark).toEqual({
      type: 'outliers',
      algorithm: 'Temporal Isolated Island',
    });
    expect(samples[2].rightMark).toEqual({
      type: 'outliers',
      algorithm: 'Temporal Isolated Island',
    });
  });

  test('marks a singleton after an isolation gap', () => {
    const samples = [sample(0), sample(50)];

    new TemporallyIsolatedMarker(0, 40).run(samples);

    expect(samples[1].leftMark).toEqual({
      type: 'outliers',
      algorithm: 'Temporal Isolated Island',
    });
  });
});
