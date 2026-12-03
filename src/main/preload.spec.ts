import Module from 'module';
import path from 'path';
import { describe, expect, it, vi } from 'vitest';

interface PreloadApi {
  getPathForFile(file: File): string;
  ipcRenderer: {
    send(channel: string, value: unknown): void;
    on(channel: string, listener: (event: unknown, value: unknown) => void): void;
    once(
      channel: string,
      listener: (event: unknown, value: unknown) => void
    ): void;
    removeAllListeners(channel: string): void;
    removeEventListener(channel: string, listener: (...args: unknown[]) => void): void;
  };
}

function loadApi() {
  const electron = {
    contextBridge: { exposeInMainWorld: vi.fn() },
    ipcRenderer: {
      send: vi.fn(),
      on: vi.fn(),
      once: vi.fn(),
      removeAllListeners: vi.fn(),
      removeListener: vi.fn(),
    },
    webUtils: { getPathForFile: vi.fn(() => '/data/input.csv') },
  };
  const preloadPath = path.join(__dirname, 'preload.js');
  const nodeRequire = Module.createRequire(__filename);
  const resolvedPath = nodeRequire.resolve(preloadPath);
  const moduleLoader = Module as typeof Module & {
    _load: (
      request: string,
      parent: NodeModule | null,
      isMain: boolean
    ) => unknown;
  };
  const originalLoad = moduleLoader._load;
  delete nodeRequire.cache[resolvedPath];
  moduleLoader._load = function loadMockedElectron(
    request: string,
    parent: NodeModule | null,
    isMain: boolean
  ) {
    if (request === 'electron') return electron;
    return originalLoad.call(this, request, parent, isMain);
  };
  try {
    nodeRequire(resolvedPath);
  } finally {
    moduleLoader._load = originalLoad;
  }

  return {
    api: electron.contextBridge.exposeInMainWorld.mock.calls[0][1] as PreloadApi,
    electron,
  };
}

describe('preload API', () => {
  it('exposes file paths through the restricted bridge', () => {
    const { api, electron } = loadApi();

    expect(api.getPathForFile({} as File)).toBe('/data/input.csv');
    expect(electron.webUtils.getPathForFile).toHaveBeenCalledOnce();
    expect(electron.contextBridge.exposeInMainWorld).toHaveBeenCalledWith(
      'api',
      api
    );
  });

  it('sends only allowlisted request channels', () => {
    const { api, electron } = loadApi();

    api.ipcRenderer.send('study', { name: 'Study' });
    expect(electron.ipcRenderer.send).toHaveBeenCalledWith('study', {
      name: 'Study',
    });

    expect(() => api.ipcRenderer.send('unknown', {})).toThrow(
      'Trying to use invalid channel'
    );
    expect(electron.ipcRenderer.send).toHaveBeenCalledOnce();
  });

  it('allows base and timestamped response channels and strips extra event arguments', () => {
    const { api, electron } = loadApi();
    const listener = vi.fn();
    const event = { sender: 'private' };

    api.ipcRenderer.on('study_response_123', listener);
    const wrappedListener = electron.ipcRenderer.on.mock.calls[0][1] as (
      ...args: unknown[]
    ) => void;
    wrappedListener(event, 'response', 'ignored');

    expect(listener).toHaveBeenCalledWith(event, 'response');
    expect(() => api.ipcRenderer.on('study_response_invalid', listener)).toThrow(
      'Trying to use invalid channel'
    );
  });

  it('registers one-shot listeners and removes only allowed channels', () => {
    const { api, electron } = loadApi();
    const listener = vi.fn();

    api.ipcRenderer.once('config_response', listener);
    api.ipcRenderer.removeAllListeners('config_response');
    api.ipcRenderer.removeEventListener('pupillometry_response_42', listener);

    expect(electron.ipcRenderer.once).toHaveBeenCalledOnce();
    expect(electron.ipcRenderer.removeAllListeners).toHaveBeenCalledWith(
      'config_response'
    );
    expect(electron.ipcRenderer.removeListener).toHaveBeenCalledWith(
      'pupillometry_response_42',
      listener
    );
    expect(() =>
      api.ipcRenderer.removeAllListeners('shell_response_1x')
    ).toThrow('Trying to use invalid channel');
  });
});
