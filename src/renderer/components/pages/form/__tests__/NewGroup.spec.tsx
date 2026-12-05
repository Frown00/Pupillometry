import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { RecoilRoot } from 'recoil';
import { afterEach, describe, expect, test, vi } from 'vitest';
import recommendedConfigJson from '../../../../../main/pupillary/configs/recommended.json';
import { State } from '../../../../../ipc/interfaces';
import IpcService from '../../../../IpcService';
import { activeStudyState, configsState } from '../../../../assets/state';
import NewGroup from '../NewGroup';

const recommendedConfig = recommendedConfigJson as IConfig;
const study: IStudy = { name: 'Study Alpha', groups: [] };

function renderNewGroup() {
  return render(
    <RecoilRoot
      initializeState={({ set }) => {
        set(activeStudyState, study);
        set(configsState, { Recommended: recommendedConfig });
      }}
    >
      <MemoryRouter initialEntries={['/form/Study Alpha/newGroup']}>
        <Routes>
          <Route
            path="/form/:studyName/newGroup"
            element={<NewGroup />}
          />
          <Route
            path="/study/:studyName/:groupName"
            element={<div>Group details</div>}
          />
        </Routes>
      </MemoryRouter>
    </RecoilRoot>
  );
}

describe('NewGroup', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  test('sends the group details and selected source files, then navigates on success', async () => {
    const send = vi
      .spyOn(IpcService, 'send')
      .mockImplementation((channel) => `${channel}_response`);
    const on = vi.spyOn(IpcService, 'on').mockImplementation(() => undefined);
    vi.spyOn(IpcService, 'removeAllListeners').mockImplementation(
      () => undefined
    );
    const getPathForFile = vi.fn().mockReturnValue('/data/participant.csv');
    Object.defineProperty(window, 'api', {
      configurable: true,
      value: { getPathForFile },
    });
    const { container } = renderNewGroup();

    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'Group Alpha' },
    });
    const file = new File(['timestamp,left,right'], 'participant.csv', {
      type: 'text/csv',
    });
    const fileInput = container.querySelector<HTMLInputElement>(
      'input[type="file"]'
    );
    if (!fileInput) throw new Error('Expected the source-file input');
    fireEvent.change(fileInput, { target: { files: [file] } });
    expect(await screen.findByText('participant.csv')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));

    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(getPathForFile).toHaveBeenCalledWith(file);
    expect(send).toHaveBeenCalledWith(
      'study',
      expect.objectContaining({
        method: 'create',
        query: expect.objectContaining({
          name: 'Study Alpha',
          select: 'group',
          form: expect.objectContaining({
            groupName: 'Group Alpha',
            isDependant: true,
            config: recommendedConfig,
            files: [
              { name: 'participant.csv', path: '/data/participant.csv' },
            ],
          }),
        }),
      })
    );

    const [responseChannel, responseListener] = on.mock.calls[0];
    act(() => {
      responseListener({
        state: State.Done,
        progress: 1,
        result: { name: 'Group Alpha', isDependant: true, respondents: [] },
      });
    });

    expect(await screen.findByText('Group details')).toBeTruthy();
    expect(IpcService.removeAllListeners).toHaveBeenCalledWith(responseChannel);
  });

  test('reports when Electron cannot resolve a selected file path', async () => {
    const send = vi
      .spyOn(IpcService, 'send')
      .mockImplementation((channel) => `${channel}_response`);
    vi.spyOn(IpcService, 'on').mockImplementation(() => undefined);
    vi.spyOn(IpcService, 'removeAllListeners').mockImplementation(
      () => undefined
    );
    Object.defineProperty(window, 'api', {
      configurable: true,
      value: { getPathForFile: vi.fn().mockReturnValue('') },
    });
    const { container } = renderNewGroup();

    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'Group Alpha' },
    });
    const file = new File(['timestamp,left,right'], 'participant.csv', {
      type: 'text/csv',
    });
    const fileInput = container.querySelector<HTMLInputElement>(
      'input[type="file"]'
    );
    if (!fileInput) throw new Error('Expected the source-file input');
    fireEvent.change(fileInput, { target: { files: [file] } });
    expect(await screen.findByText('participant.csv')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));

    expect(
      await screen.findByText(
        'Cannot access the path for selected file: participant.csv'
      )
    ).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
  });
});
