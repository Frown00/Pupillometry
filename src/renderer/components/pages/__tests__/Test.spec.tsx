import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RecoilRoot } from 'recoil';
import { afterEach, describe, expect, test, vi } from 'vitest';
import testingConfigJson from '../../../../main/pupillary/configs/just-testing.json';
import { State } from '../../../../ipc/interfaces';
import IpcService from '../../../IpcService';
import { configsState } from '../../../assets/state';
import TestPage from '../Test';

const testingConfig = testingConfigJson as IConfig;

describe('TestPage', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  test('processes sample data with the selected config and clears its loading state', async () => {
    const send = vi.spyOn(IpcService, 'send').mockReturnValue('response');
    const on = vi.spyOn(IpcService, 'on').mockImplementation(() => undefined);
    const removeAllListeners = vi
      .spyOn(IpcService, 'removeAllListeners')
      .mockImplementation(() => undefined);

    const { unmount } = render(
      <RecoilRoot
        initializeState={({ set }) => {
          set(configsState, { 'Just testing': testingConfig });
        }}
      >
        <MemoryRouter>
          <TestPage />
        </MemoryRouter>
      </RecoilRoot>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Process' }));

    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send).toHaveBeenCalledWith(
      'pupillometry',
      expect.objectContaining({
        method: 'test',
        responseChannel: 'pupillometry_response',
        query: expect.objectContaining({
          form: expect.objectContaining({
            config: expect.objectContaining({ name: 'test' }),
          }),
        }),
      })
    );
    expect(await screen.findByText('It may take a while...')).toBeTruthy();

    const responseListener = on.mock.calls[0][1];
    act(() => {
      responseListener({} as Electron.IpcRendererEvent, {
        state: State.Done,
        progress: 1,
        result: [],
      });
    });

    await waitFor(() =>
      expect(screen.queryByText('It may take a while...')).toBeNull()
    );
    unmount();
    expect(removeAllListeners).toHaveBeenCalledWith('pupillometry_response');
  });
});
