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
import recommendedConfigJson from '../../../../main/pupillary/configs/recommended.json';
import { State } from '../../../../ipc/interfaces';
import IpcService from '../../../IpcService';
import { configsState } from '../../../assets/state';
import Config from '../Config';

const recommendedConfig = recommendedConfigJson as IConfig;

describe('Config', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  test('saves a named configuration and returns to the start page on success', async () => {
    const send = vi
      .spyOn(IpcService, 'send')
      .mockImplementation((channel) => `${channel}_response`);
    const on = vi.spyOn(IpcService, 'on').mockImplementation(() => undefined);

    render(
      <RecoilRoot
        initializeState={({ set }) => {
          set(configsState, { Recommended: recommendedConfig });
        }}
      >
        <MemoryRouter initialEntries={['/config']}>
          <Routes>
            <Route path="/config" element={<Config />} />
            <Route path="/" element={<div>Study list</div>} />
          </Routes>
        </MemoryRouter>
      </RecoilRoot>
    );

    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
      target: { value: 'Custom Alpha' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit/ }));

    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(send).toHaveBeenCalledWith(
      'config',
      expect.objectContaining({
        method: 'create',
        query: expect.objectContaining({
          form: expect.objectContaining({
            name: 'Custom Alpha',
            file: recommendedConfig.file,
            measurement: expect.objectContaining({
              windows: recommendedConfig.measurement.windows,
            }),
          }),
        }),
      })
    );

    const responseListener = on.mock.calls[0][1];
    act(() => {
      responseListener({
        state: State.Done,
        progress: 1,
        result: recommendedConfig,
      });
    });

    expect(await screen.findByText('Study list')).toBeTruthy();
  });
});
