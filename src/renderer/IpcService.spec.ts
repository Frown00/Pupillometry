import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChannelNames } from '../ipc/interfaces';
import IpcService from './IpcService';

describe('IpcService response channels', () => {
  const send = vi.fn();

  afterEach(() => {
    vi.clearAllMocks();
    Reflect.deleteProperty(globalThis, 'window');
  });

  it('sends requests with a response channel for the selected IPC channel', () => {
    // arrange
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { api: { ipcRenderer: { send } } },
    });

    // act
    const responseChannel = IpcService.send(ChannelNames.CONFIG, {
      responseChannel: 'config_response_123',
      method: 'readAll',
      query: {},
    });

    // assert
    expect(responseChannel).toBe('config_response_123');
    expect(send).toHaveBeenCalledOnce();
  });

  it('rejects a response channel belonging to another IPC channel', () => {
    // arrange
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { api: { ipcRenderer: { send } } },
    });

    // act
    const sendRequest = () =>
      IpcService.send(ChannelNames.CONFIG, {
        responseChannel: 'study_response_123',
        method: 'readAll',
        query: {},
      });

    // assert
    expect(sendRequest).toThrow('Invalid IPC response channel');
    expect(send).not.toHaveBeenCalled();
  });
});
