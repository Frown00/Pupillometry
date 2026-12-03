import testingConfigJson from './configs/just-testing.json';
import Pupillometry from './Pupillometry';

const baseConfig = testingConfigJson as IConfig;

function makeConfig(overrides: Partial<IConfig> = {}): IConfig {
  return {
    ...baseConfig,
    ...overrides,
    chart: { ...baseConfig.chart, ...overrides.chart },
    measurement: {
      ...baseConfig.measurement,
      segmentation: 'no',
      baseline: { type: 'from Start', param: 1000 },
      ...overrides.measurement,
    },
    markers: {
      ...baseConfig.markers,
      dilatationSpeed: {
        ...baseConfig.markers.dilatationSpeed,
        on: false,
        ...overrides.markers?.dilatationSpeed,
      },
      trendlineDeviation: {
        ...baseConfig.markers.trendlineDeviation,
        on: false,
        ...overrides.markers?.trendlineDeviation,
      },
      temporallyIsolatedSamples: {
        ...baseConfig.markers.temporallyIsolatedSamples,
        on: false,
        ...overrides.markers?.temporallyIsolatedSamples,
      },
    },
    resampling: {
      ...baseConfig.resampling,
      on: false,
      acceptableGap: 0,
      ...overrides.resampling,
    },
    smoothing: {
      ...baseConfig.smoothing,
      on: false,
      ...overrides.smoothing,
    },
    validity: {
      ...baseConfig.validity,
      missing: 100,
      correlation: 0,
      difference: 0,
      ...overrides.validity,
    },
  };
}

function rawSample(
  timestamp: number,
  leftPupil: number,
  rightPupil: number,
  segmentActive = ''
): IPupilSampleRaw {
  return {
    Timestamp: String(timestamp),
    LeftPupil: String(leftPupil),
    RightPupil: String(rightPupil),
    SegmentActive: segmentActive,
  };
}

describe('Pupillometry', () => {
  test('keeps detailed samples in test results and reduces them in process results', () => {
    const rawSamples = [
      rawSample(0, 4, 6),
      rawSample(1000, 6, 8),
      rawSample(2000, 8, 10),
      rawSample(3000, 10, 12),
    ];
    const config = makeConfig();

    const testResult = new Pupillometry('Study', rawSamples, config).test();
    const processResult = new Pupillometry('Study', rawSamples, config).process();

    expect(testResult.segments[0].samples[0]).toMatchObject({
      leftPupil: 4,
      rightPupil: 6,
    });
    expect('leftPupil' in processResult.segments[0].samples[0]).toBe(false);
    expect(processResult.segments[0].samples[0].mean).toBe(5);
  });

  test('uses a matching baseline segment with normalized name matching', () => {
    const rawSamples = [
      rawSample(0, 2, 2, 'Baseline'),
      rawSample(100, 4, 4, 'Baseline'),
      rawSample(200, 4, 4, 'Task'),
      rawSample(300, 6, 6, 'Task'),
    ];
    const config = makeConfig({
      measurement: {
        ...baseConfig.measurement,
        segmentation: 'scene',
        baseline: { type: 'selected segment', param: ' baseline ' },
      },
    });

    const result = new Pupillometry('Study', rawSamples, config).test();
    const task = result.segments.find((segment) => segment.name === 'Task');

    expect(task?.baseline?.value).toBe(3);
  });

  test('applies the configured speed marker to segment boundaries', () => {
    const rawSamples = [
      rawSample(0, 5, 5),
      rawSample(10, 5, 5),
      rawSample(20, 5, 5),
      rawSample(30, 5, 5),
    ];
    const config = makeConfig({
      markers: {
        ...baseConfig.markers,
        dilatationSpeed: {
          ...baseConfig.markers.dilatationSpeed,
          on: true,
        },
      },
    });

    const result = new Pupillometry('Study', rawSamples, config).test();
    const { samples } = result.segments[0];

    expect(samples[0].leftMark).toEqual({
      type: 'outliers',
      algorithm: 'Dilation Speed',
    });
    expect(samples[1].leftMark).toBeUndefined();
    expect(samples[3].rightMark).toEqual({
      type: 'outliers',
      algorithm: 'Dilation Speed',
    });
  });
});
