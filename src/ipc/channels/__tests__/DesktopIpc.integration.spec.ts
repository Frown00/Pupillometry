import { EventEmitter } from 'events';
import Module from 'module';
import path from 'path';
import { ipcMain } from 'electron';
import type { BrowserWindow, IpcMainEvent } from 'electron';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChannelNames, State } from '../../interfaces';
import type { IpcResponseMessage } from '../../interfaces';
import { registerIpcChannels } from '../../index';
import type { IConfigRequest } from '../ConfigChannel';
import IpcService from '../../../renderer/IpcService';

vi.mock('electron', async () => {
  const { EventEmitter: MockEventEmitter } =
    await vi.importActual<typeof import('events')>('events');
  return { ipcMain: new MockEventEmitter() };
});

vi.mock('electron-store', () => ({
  default: class {
    static initRenderer() {}

    get() {
      return undefined;
    }

    set() {}

    clear() {}
  },
}));

vi.mock('../StudyChannel', () => ({
  default: class {
    getName() {
      return 'study';
    }

    handle() {}
  },
}));

vi.mock('../PupillometryChannel', () => ({
  default: class {
    getName() {
      return 'pupillometry';
    }

    handle() {}
  },
}));

vi.mock('../ShellChannel', () => ({
  default: class {
    getName() {
      return 'shell';
    }

    handle() {}
  },
}));

const renderer = new EventEmitter();
const mainFrame = { url: 'app://index.html' };
const webContents = { mainFrame };
const mainEvent = {
  sender: {
    ...webContents,
    send: (channel: string, response: IpcResponseMessage) => {
      renderer.emit(channel, {}, response);
    },
  },
  senderFrame: mainFrame,
} as unknown as IpcMainEvent;
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');

function exposePreloadApi() {
  const electron = {
    contextBridge: {
      exposeInMainWorld: vi.fn((_name: string, api: Window['api']) => {
        Object.defineProperty(globalThis, 'window', {
          configurable: true,
          value: { api },
        });
      }),
    },
    ipcRenderer: {
      send: (channel: string, request: unknown) => {
        ipcMain.emit(channel, mainEvent, request);
      },
      on: (channel: string, listener: (...args: unknown[]) => void) => {
        renderer.on(channel, listener);
      },
      once: (channel: string, listener: (...args: unknown[]) => void) => {
        renderer.once(channel, listener);
      },
      removeAllListeners: (channel: string) => {
        renderer.removeAllListeners(channel);
      },
      removeListener: (
        channel: string,
        listener: (...args: unknown[]) => void
      ) => {
        renderer.removeListener(channel, listener);
      },
    },
    webUtils: { getPathForFile: vi.fn() },
  };
  const nodeRequire = Module.createRequire(__filename);
  const resolvedPath = nodeRequire.resolve(
    path.join(__dirname, '../../../main/preload.js')
  );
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
}

describe('renderer-preload-main IPC integration', () => {
  beforeEach(() => {
    ipcMain.removeAllListeners();
    renderer.removeAllListeners();
    registerIpcChannels(
      { webContents: mainEvent.sender } as BrowserWindow,
      'app://index.html'
    );
    exposePreloadApi();
  });

  it('sends a renderer request through the preload bridge and receives the main response', async () => {
    const responseChannel = 'config_response_123';
    const responseStates: State[] = [];
    const completed = new Promise<IpcResponseMessage>((resolve) => {
      IpcService.on(responseChannel, (response) => {
        responseStates.push(response.state);
        if (response.state === State.Done) resolve(response);
      });
    });
    IpcService.send(ChannelNames.CONFIG, {
      responseChannel,
      method: 'readOne',
      query: { name: 'Recommended' },
    } as IConfigRequest);

    await expect(completed).resolves.toMatchObject({
      state: State.Done,
      progress: 1,
      result: { name: 'Recommended' },
    });
    expect(responseStates).toEqual([State.Loading, State.Done]);
  });

  afterEach(() => {
    if (originalWindow) {
      Object.defineProperty(globalThis, 'window', originalWindow);
    } else {
      Reflect.deleteProperty(globalThis, 'window');
    }
  });
});
