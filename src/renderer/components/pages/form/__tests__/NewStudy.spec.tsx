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
import { configsState } from '../../../../assets/state';
import NewStudy from '../NewStudy';

const recommendedConfig = recommendedConfigJson as IConfig;

function renderNewStudy() {
  render(
    <RecoilRoot
      initializeState={({ set }) => {
        set(configsState, { Recommended: recommendedConfig });
      }}
    >
      <MemoryRouter initialEntries={['/form/newStudy']}>
        <Routes>
          <Route path="/form/newStudy" element={<NewStudy />} />
          <Route
            path="/study/:studyName"
            element={<div>Study details</div>}
          />
        </Routes>
      </MemoryRouter>
    </RecoilRoot>
  );
}

function mockIpcService() {
  const send = vi
    .spyOn(IpcService, 'send')
    .mockImplementation((channel) => `${channel}_response`);
  const on = vi.spyOn(IpcService, 'on').mockImplementation(() => undefined);
  const removeAllListeners = vi
    .spyOn(IpcService, 'removeAllListeners')
    .mockImplementation(() => undefined);
  return { send, on, removeAllListeners };
}

describe('NewStudy', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  test('submits the study and reports an IPC error', async () => {
    const { send, on, removeAllListeners } = mockIpcService();
    renderNewStudy();

    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'Study Alpha' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));

    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send).toHaveBeenCalledWith(
      'study',
      expect.objectContaining({
        method: 'create',
        query: expect.objectContaining({
          select: 'study',
          form: expect.objectContaining({
            studyName: 'Study Alpha',
            config: recommendedConfig,
          }),
        }),
      })
    );

    const [responseChannel, responseListener] = on.mock.calls[0];
    const submitButton = screen.getByRole('button', { name: /Submit/ });
    expect(submitButton.classList.contains('ant-btn-loading')).toBe(true);

    act(() => {
      responseListener({
        state: State.Error,
        progress: 0,
        result: null,
        error: 'Storage unavailable',
      });
    });

    expect(await screen.findByText('Storage unavailable')).toBeTruthy();
    await waitFor(() =>
      expect(submitButton.classList.contains('ant-btn-loading')).toBe(false)
    );
    expect(removeAllListeners).toHaveBeenCalledWith(responseChannel);
  });

  test('navigates to the new study after a successful response', async () => {
    const { send, on, removeAllListeners } = mockIpcService();
    renderNewStudy();

    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'Study Alpha' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));

    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send).toHaveBeenCalledWith(
      'study',
      expect.objectContaining({
        query: expect.objectContaining({
          form: expect.objectContaining({ config: recommendedConfig }),
        }),
      })
    );
    const [responseChannel, responseListener] = on.mock.calls[0];

    act(() => {
      responseListener({
        state: State.Done,
        progress: 1,
        result: null,
      });
    });

    expect(await screen.findByText('Study details')).toBeTruthy();
    expect(removeAllListeners).toHaveBeenCalledWith(responseChannel);
  });
});
