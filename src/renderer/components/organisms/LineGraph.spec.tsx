import { cleanup, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, test } from 'vitest';
import testingConfigJson from '../../../main/pupillary/configs/just-testing.json';
import LineGraph from './LineGraph';

const config = testingConfigJson as IConfig;

const makeStats = (): IPupillometryStats => ({
  sample: {
    raw: 2,
    valid: 2,
    outlier: [],
    difference: 0,
    correlation: 1,
    missing: 0,
  },
  result: { mean: 4, min: 3, max: 5, std: 1 },
  resultSmoothed: { mean: 4, min: 3, max: 5, std: 1 },
  left: { mean: 3, min: 2, max: 4, std: 1, missing: 0 },
  right: { mean: 5, min: 4, max: 6, std: 1, missing: 0 },
});

const makeSamples = (mean: number): IPupillometry => ({
  name: 'Segment 1',
  classification: 'Valid',
  duration: 1000,
  sampleRate: 1000,
  stats: makeStats(),
  samples: [
    {
      timestamp: 0,
      leftPupil: 3,
      rightPupil: 5,
      segmentActive: '1',
      mean,
    },
    {
      timestamp: 1000,
      leftPupil: 4,
      rightPupil: 6,
      segmentActive: '1',
      mean: mean + 1,
    },
  ],
  smoothed: [],
});

describe('LineGraph', () => {
  afterEach(cleanup);

  test('renders once in StrictMode and cleans D3 groups on update and unmount', () => {
    const first = makeSamples(4);
    const second = makeSamples(5);
    const { container, rerender, unmount } = render(
      <StrictMode>
        <LineGraph
          config={config}
          name="Respondent"
          samples={first}
          chartType="Mean"
        />
      </StrictMode>
    );

    const svg = container.querySelector('svg.container');
    expect(svg).not.toBeNull();
    expect(svg?.querySelectorAll(':scope > g')).toHaveLength(1);

    rerender(
      <StrictMode>
        <LineGraph
          config={config}
          name="Respondent"
          samples={second}
          chartType="Mean"
        />
      </StrictMode>
    );
    expect(svg?.querySelectorAll(':scope > g')).toHaveLength(1);

    unmount();
    expect(container.querySelector('svg.container')).toBeNull();
  });
});
