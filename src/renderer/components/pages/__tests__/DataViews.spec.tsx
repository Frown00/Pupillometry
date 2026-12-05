import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { RecoilRoot } from 'recoil';
import { afterEach, describe, expect, test, vi } from 'vitest';
import recommendedConfigJson from '../../../../main/pupillary/configs/recommended.json';
import { State } from '../../../../ipc/interfaces';
import IpcService from '../../../IpcService';
import {
  activeGroupState,
  activeStudyState,
  configsState,
} from '../../../assets/state';
import Group from '../Group';
import Respondent from '../Respondent';
import Study from '../Study';

const recommendedConfig = recommendedConfigJson as IConfig;
const stats: IPupillometryStats = {
  sample: {
    raw: 1,
    valid: 1,
    outlier: [],
    difference: 0,
    correlation: 1,
    missing: 0,
  },
  result: { mean: 3, min: 3, max: 3, std: 0 },
  resultSmoothed: { mean: 3, min: 3, max: 3, std: 0 },
  left: { mean: 3, min: 3, max: 3, std: 0, missing: 0 },
  right: { mean: 3, min: 3, max: 3, std: 0, missing: 0 },
};
const segment: IPupillometry = {
  name: 'Scene A',
  classification: 'Valid',
  duration: 1000,
  sampleRate: 10,
  samples: [],
  smoothed: [],
  stats,
};
const respondent: IPupillometryResult = {
  name: 'Participant 1',
  config: 'Recommended',
  segments: [segment],
};
const group: IGroup = {
  name: 'Control',
  isDependant: true,
  respondents: [respondent],
};
const study: IStudy = { name: 'Study Alpha', groups: [group] };

function mockIpcService() {
  const send = vi
    .spyOn(IpcService, 'send')
    .mockImplementation((channel) => `${channel}_response`);
  const on = vi.spyOn(IpcService, 'on').mockImplementation(() => undefined);
  vi.spyOn(IpcService, 'removeAllListeners').mockImplementation(
    () => undefined
  );
  return { send, on };
}

describe('study data views', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  test('loads and displays the groups in a study', async () => {
    const { send, on } = mockIpcService();
    render(
      <RecoilRoot>
        <MemoryRouter initialEntries={['/study/Study Alpha']}>
          <Routes>
            <Route path="/study/:studyName" element={<Study />} />
          </Routes>
        </MemoryRouter>
      </RecoilRoot>
    );

    expect(send).toHaveBeenCalledWith(
      'study',
      expect.objectContaining({
        method: 'readOne',
        query: { name: 'Study Alpha' },
      })
    );
    const listener = on.mock.calls[0]?.[1];
    if (!listener) throw new Error('Expected the study response listener');

    act(() => {
      listener({
        state: State.Done,
        progress: 1,
        result: study,
      });
    });

    expect(await screen.findByText('Control')).toBeTruthy();
    const groupRow = within(screen.getByRole('table')).getByRole('row', {
      name: /Control/,
    });
    expect(groupRow.textContent).toContain('1');
  });

  test('shows group details, respondent rows, and validity counts', () => {
    render(
      <RecoilRoot
        initializeState={({ set }) => {
          set(activeStudyState, study);
          set(activeGroupState, group);
        }}
      >
        <MemoryRouter initialEntries={['/study/Study Alpha/Control']}>
          <Routes>
            <Route
              path="/study/:studyName/:groupName"
              element={<Group />}
            />
          </Routes>
        </MemoryRouter>
      </RecoilRoot>
    );

    expect(screen.getByText('Name: Control')).toBeTruthy();
    expect(screen.getByText('Category: Dependant')).toBeTruthy();
    expect(
      within(screen.getByRole('table')).getByRole('row', {
        name: /Participant 1/,
      })
    ).toBeTruthy();
  });

  test('loads a respondent and persists a segment validity change', async () => {
    const { send, on } = mockIpcService();
    render(
      <RecoilRoot
        initializeState={({ set }) => {
          set(activeStudyState, study);
          set(activeGroupState, group);
          set(configsState, { Recommended: recommendedConfig });
        }}
      >
        <MemoryRouter
          initialEntries={[
            '/study/Study Alpha/Control/Participant 1',
          ]}
        >
          <Routes>
            <Route
              path="/study/:studyName/:groupName/:respondentName"
              element={<Respondent />}
            />
          </Routes>
        </MemoryRouter>
      </RecoilRoot>
    );

    expect(send).toHaveBeenCalledWith(
      'study',
      expect.objectContaining({
        method: 'readOne',
        query: expect.objectContaining({
          name: 'Study Alpha',
          group: 'Control',
          respondent: 'Participant 1',
          select: 'respondent',
        }),
      })
    );
    const readListener = on.mock.calls[0]?.[1];
    if (!readListener) throw new Error('Expected the respondent listener');

    act(() => {
      readListener({
        state: State.Done,
        progress: 1,
        result: respondent,
      });
    });

    expect(
      await screen.findByRole('heading', { name: 'Participant 1' })
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Mark as Invalid' }));

    await waitFor(() => expect(send).toHaveBeenCalledTimes(2));
    expect(send).toHaveBeenLastCalledWith(
      'study',
      expect.objectContaining({
        method: 'updateOne',
        query: expect.objectContaining({
          name: 'Study Alpha',
          group: 'Control',
          respondent: 'Participant 1',
          update: { segmentName: 'Scene A', validity: 'Invalid' },
        }),
      })
    );

    const updateListener = on.mock.calls[1]?.[1];
    if (!updateListener) throw new Error('Expected the update listener');
    act(() => {
      updateListener({
        state: State.Done,
        progress: 1,
        result: {
          ...respondent,
          segments: [{ ...segment, classification: 'Invalid' }],
        },
      });
    });

    expect(
      await screen.findByRole('button', { name: 'Mark as Valid' })
    ).toBeTruthy();
  });
});
