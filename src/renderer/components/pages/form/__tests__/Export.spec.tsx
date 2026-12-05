import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { RecoilRoot } from 'recoil';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ChannelNames } from '../../../../../ipc/interfaces';
import IpcService from '../../../../IpcService';
import { activeStudyState, taskGroupsState } from '../../../../assets/state';
import Export from '../Export';

const study: IStudy = {
  name: 'Study Alpha',
  groups: [{ name: 'Group Alpha', isDependant: true, respondents: [] }],
};
const taskGroups = {
  'Group Alpha': [{ name: 'Reading tasks', tasks: ['Reading'] }],
};

describe('Export', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  test('sends the configured task groups and clears them after export', () => {
    const send = vi
      .spyOn(IpcService, 'send')
      .mockReturnValue('pupillometry_response_1');

    render(
      <RecoilRoot
        initializeState={({ set }) => {
          set(activeStudyState, study);
          set(taskGroupsState, taskGroups);
        }}
      >
        <MemoryRouter initialEntries={['/export/study/Study Alpha']}>
          <Routes>
            <Route
              path="/export/study/:studyName"
              element={<Export />}
            />
          </Routes>
        </MemoryRouter>
      </RecoilRoot>
    );

    expect(screen.getByText('Reading tasks')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));

    expect(send).toHaveBeenCalledWith(
      ChannelNames.PUPILLOMETRY,
      expect.objectContaining({
        method: 'export',
        query: {
          export: { study, taskGroups },
        },
      })
    );
    expect(screen.queryByText('Reading tasks')).toBeNull();
  });
});
