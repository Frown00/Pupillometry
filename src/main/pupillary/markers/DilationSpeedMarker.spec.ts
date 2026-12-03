import DilationSpeedMarker from './DilationSpeedMarker';

function sample(
  timestamp: number,
  leftPupil = 5,
  rightPupil = 5
): IPupilMarked {
  return { timestamp, leftPupil, rightPupil, segmentActive: '' };
}

describe('DilationSpeedMarker', () => {
  test('marks segment boundaries when speed cannot be calculated', () => {
    const samples = [sample(0), sample(10), sample(20)];

    new DilationSpeedMarker(3).run(samples);

    expect(samples[0].leftMark).toEqual({
      type: 'outliers',
      algorithm: 'Dilation Speed',
    });
    expect(samples[1].leftMark).toBeUndefined();
    expect(samples[2].rightMark).toEqual({
      type: 'outliers',
      algorithm: 'Dilation Speed',
    });
  });

  test('marks rapid changes per eye and preserves an existing mark', () => {
    const samples = [5, 5, 5, 5, 10, 5, 5, 5, 5].map((leftPupil, index) =>
      sample(index, leftPupil)
    );
    samples[4].rightMark = { type: 'missing' };

    new DilationSpeedMarker(0.1).run(samples);

    expect(samples[4].leftMark).toEqual({
      type: 'outliers',
      algorithm: 'Dilation Speed',
    });
    expect(samples[4].rightMark).toEqual({ type: 'missing' });
    expect(samples.every((entry) => !('speed' in entry))).toBe(true);
  });

  test('marks padding around a gap at the inclusive duration limits', () => {
    const samples = Array.from({ length: 7 }, (_, index) =>
      sample(index * 10)
    );
    samples[2].leftMark = { type: 'missing' };
    samples[3].leftMark = { type: 'missing' };

    new DilationSpeedMarker(3, {
      min: 10,
      max: 10,
      padding: { backward: 10, forward: 10 },
    }).run(samples);

    expect(samples[1].leftMark).toEqual({
      type: 'outliers',
      algorithm: 'Dilation Speed - Gap',
    });
    expect(samples[4].leftMark).toEqual({
      type: 'outliers',
      algorithm: 'Dilation Speed - Gap',
    });
    expect(samples[2].leftMark).toEqual({ type: 'missing' });
  });

  test('does not pad gaps longer than the configured maximum', () => {
    const samples = Array.from({ length: 7 }, (_, index) =>
      sample(index * 10)
    );
    samples[2].leftMark = { type: 'missing' };
    samples[3].leftMark = { type: 'missing' };
    samples[4].leftMark = { type: 'missing' };

    new DilationSpeedMarker(3, {
      min: 10,
      max: 10,
      padding: { backward: 10, forward: 10 },
    }).run(samples);

    expect(samples[1].leftMark).toBeUndefined();
    expect(samples[5].leftMark).toBeUndefined();
  });
});
