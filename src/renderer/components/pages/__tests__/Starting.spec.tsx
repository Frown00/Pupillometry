import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RecoilRoot } from 'recoil';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { State } from '../../../../ipc/interfaces';
import IpcService from '../../../IpcService';
import StartingPage from '../Starting';

describe('StartingPage', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  test('shows a loading state while studies are fetched and then renders them', () => {
    const send = vi
      .spyOn(IpcService, 'send')
      .mockImplementation((channel) => `${channel}_response`);
    const on = vi
      .spyOn(IpcService, 'on')
      .mockImplementation(() => undefined);
    vi.spyOn(IpcService, 'removeAllListeners').mockImplementation(
      () => undefined
    );

    render(
      <RecoilRoot>
        <MemoryRouter>
          <StartingPage />
        </MemoryRouter>
      </RecoilRoot>
    );

    expect(send).toHaveBeenCalledWith(
      'study',
      expect.objectContaining({ method: 'readAll' })
    );
    expect(send).toHaveBeenCalledWith(
      'config',
      expect.objectContaining({ method: 'readAll' })
    );

    const studyListener = on.mock.calls.find(
      ([channel]) => channel === 'study_response'
    )?.[1];
    const configListener = on.mock.calls.find(
      ([channel]) => channel === 'config_response'
    )?.[1];
    if (!studyListener || !configListener) {
      throw new Error('Expected study and config response listeners');
    }

    const event = {} as unknown as Electron.IpcRendererEvent;
    act(() => {
      studyListener(event, {
        state: State.Loading,
        progress: 0,
        result: null,
      });
    });
    expect(screen.getByText('It may take a while...')).toBeTruthy();

    act(() => {
      studyListener(event, {
        state: State.Done,
        progress: 1,
        result: [{ name: 'Study Alpha', groups: [] }],
      });
      configListener(event, {
        state: State.Done,
        progress: 1,
        result: {},
      });
    });

    expect(screen.queryByText('It may take a while...')).toBeNull();
    expect(screen.getByText('Study Alpha')).toBeTruthy();
  });
});
