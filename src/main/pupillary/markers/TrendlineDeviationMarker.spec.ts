import TrendlineDeviationMarker from './TrendlineDeviationMarker';

function sample(timestamp: number, pupil = 5): IPupilMarked {
  return {
    timestamp,
    leftPupil: pupil,
    rightPupil: pupil,
    segmentActive: '',
  };
}

describe('TrendlineDeviationMarker', () => {
  test('maps smoothed edge detections back to original samples', () => {
    const samples = Array.from({ length: 7 }, (_, index) =>
      sample(index * 10)
    );
    samples[3].leftMark = { type: 'missing' };

    new TrendlineDeviationMarker(1, 1, {
      min: 50,
      max: 70,
      padding: { backward: 50, forward: 50 },
    }, 4).run(samples);

    expect(samples[0].leftMark).toEqual({
      type: 'outliers',
      algorithm: 'Trendline Deviation',
    });
    expect(samples[6].rightMark).toEqual({
      type: 'outliers',
      algorithm: 'Trendline Deviation',
    });
    expect(samples[3].leftMark).toEqual({ type: 'missing' });
  });
});
