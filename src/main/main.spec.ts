import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const appListeners = new Map<string, (...args: unknown[]) => void>();
  const windowListeners = new Map<string, (...args: unknown[]) => void>();
  const window = {
    loadURL: vi.fn(() => Promise.resolve()),
    on: vi.fn((event: string, listener: (...args: unknown[]) => void) => {
      windowListeners.set(event, listener);
    }),
    show: vi.fn(),
    minimize: vi.fn(),
    webContents: {
      on: vi.fn(),
      setWindowOpenHandler: vi.fn(),
    },
  };
  const app = {
    isPackaged: false,
    on: vi.fn((event: string, listener: (...args: unknown[]) => void) => {
      appListeners.set(event, listener);
    }),
    whenReady: vi.fn(() => Promise.resolve()),
    quit: vi.fn(),
  };
  return {
    app,
    appListeners,
    browserWindow: vi.fn(function BrowserWindowMock() {
      return window;
    }),
    buildMenu: vi.fn(),
    fileStoreInitialize: vi.fn(),
    log: {
      error: vi.fn(),
      warn: vi.fn(),
      transports: { file: { level: '' } },
    },
    registerIpcChannels: vi.fn(),
    registerRendererScheme: vi.fn(),
    registerRendererProtocol: vi.fn(),
    resolveHtmlPath: vi.fn(() => 'pupillometry://app/index.html'),
    shellOpenExternal: vi.fn(() => Promise.resolve('')),
    window,
    windowListeners,
  };
});

vi.mock('electron', () => ({
  app: mocks.app,
  BrowserWindow: mocks.browserWindow,
  shell: { openExternal: mocks.shellOpenExternal },
}));

vi.mock('electron-log', () => ({
  default: mocks.log,
}));

vi.mock('../ipc', () => ({
  registerIpcChannels: mocks.registerIpcChannels,
}));

vi.mock('./menu', () => ({
  default: class {
    buildMenu = mocks.buildMenu;
  },
}));

vi.mock('./util', () => ({
  resolveHtmlPath: mocks.resolveHtmlPath,
}));

vi.mock('./protocol', () => ({
  registerRendererScheme: mocks.registerRendererScheme,
  registerRendererProtocol: mocks.registerRendererProtocol,
}));

vi.mock('./store/FileStore', () => ({
  default: { initialize: mocks.fileStoreInitialize },
}));

const originalEnv = {
  debugProd: process.env.DEBUG_PROD,
  nodeEnv: process.env.NODE_ENV,
  startMinimized: process.env.START_MINIMIZED,
};
const originalPlatform = Object.getOwnPropertyDescriptor(process, 'platform');
const originalResourcesPath = Object.getOwnPropertyDescriptor(
  process,
  'resourcesPath'
);

async function startMain() {
  vi.resetModules();
  const module = await import('./main');
  await vi.waitFor(() => expect(mocks.browserWindow).toHaveBeenCalled());
  return module;
}

async function importMain() {
  vi.resetModules();
  return import('./main');
}

describe('main process startup', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.appListeners.clear();
    mocks.windowListeners.clear();
    mocks.app.isPackaged = false;
    mocks.browserWindow.mockImplementation(function BrowserWindowMock() {
      return mocks.window;
    });
    mocks.app.whenReady.mockResolvedValue(undefined);
    process.env.NODE_ENV = 'test';
    delete process.env.DEBUG_PROD;
    delete process.env.START_MINIMIZED;
    Object.defineProperty(process, 'platform', {
      ...originalPlatform,
      value: 'darwin',
    });
  });

  afterEach(() => {
    if (originalEnv.nodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalEnv.nodeEnv;
    if (originalEnv.debugProd === undefined) delete process.env.DEBUG_PROD;
    else process.env.DEBUG_PROD = originalEnv.debugProd;
    if (originalEnv.startMinimized === undefined)
      delete process.env.START_MINIMIZED;
    else process.env.START_MINIMIZED = originalEnv.startMinimized;
    if (originalPlatform) {
      Object.defineProperty(process, 'platform', originalPlatform);
    }
    if (originalResourcesPath) {
      Object.defineProperty(process, 'resourcesPath', originalResourcesPath);
    } else {
      Reflect.deleteProperty(process, 'resourcesPath');
    }
  });

  it('creates a hidden window, loads the renderer, and registers app services', async () => {
    await startMain();

    expect(mocks.browserWindow).toHaveBeenCalledWith(
      expect.objectContaining({
        show: false,
        width: 1200,
        height: 800,
        webPreferences: {
          preload: expect.stringContaining('preload.cjs'),
          contextIsolation: true,
          nodeIntegration: false,
          sandbox: true,
          webSecurity: true,
        },
      })
    );
    expect(mocks.resolveHtmlPath).toHaveBeenCalledWith('index.html');
    expect(mocks.registerRendererScheme).toHaveBeenCalledOnce();
    expect(mocks.registerRendererProtocol).toHaveBeenCalledOnce();
    expect(mocks.registerRendererScheme.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.app.whenReady.mock.invocationCallOrder[0]
    );
    expect(mocks.registerRendererProtocol.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.window.loadURL.mock.invocationCallOrder[0]
    );
    expect(mocks.window.loadURL).toHaveBeenCalledWith('pupillometry://app/index.html');
    expect(mocks.fileStoreInitialize).toHaveBeenCalledWith({
      data: { location: expect.any(String) },
    });
    expect(mocks.registerIpcChannels).toHaveBeenCalledWith(
      mocks.window,
      'pupillometry://app/index.html'
    );
    expect(mocks.buildMenu).toHaveBeenCalledOnce();

    mocks.windowListeners.get('ready-to-show')?.();
    expect(mocks.window.show).toHaveBeenCalledOnce();
  });

  it('minimizes the first window when START_MINIMIZED is enabled', async () => {
    process.env.START_MINIMIZED = 'true';
    await startMain();

    mocks.windowListeners.get('ready-to-show')?.();

    expect(mocks.window.minimize).toHaveBeenCalledOnce();
    expect(mocks.window.show).not.toHaveBeenCalled();
  });

  it('uses packaged resource paths when the application is packaged', async () => {
    Object.defineProperty(process, 'resourcesPath', {
      configurable: true,
      value: '/app/resources',
    });
    mocks.app.isPackaged = true;

    await startMain();

    expect(mocks.browserWindow).toHaveBeenCalledWith(
      expect.objectContaining({
        icon: '/app/resources/assets/icon.png',
      })
    );
    expect(mocks.fileStoreInitialize).toHaveBeenCalledWith({
      data: { location: '/app/resources/data' },
    });
  });

  it('logs renderer loading errors', async () => {
    mocks.window.loadURL.mockRejectedValueOnce(
      new Error('renderer unavailable')
    );

    await startMain();

    await vi.waitFor(() =>
      expect(mocks.log.error).toHaveBeenCalledWith(
        'Failed to load the renderer',
        expect.any(Error)
      )
    );
  });

  it('logs application readiness failures without creating a window', async () => {
    mocks.app.whenReady.mockRejectedValueOnce(new Error('app not ready'));

    await importMain();

    await vi.waitFor(() =>
      expect(mocks.log.error).toHaveBeenCalledWith(
        'Failed to initialize the application',
        expect.any(Error)
      )
    );
    expect(mocks.browserWindow).not.toHaveBeenCalled();
  });

  it('logs window creation failures during startup and activation', async () => {
    mocks.fileStoreInitialize.mockImplementationOnce(() => {
      throw new Error('store unavailable');
    });

    await startMain();

    await vi.waitFor(() =>
      expect(mocks.log.error).toHaveBeenCalledWith(
        'Failed to initialize the application',
        expect.any(Error)
      )
    );

    mocks.windowListeners.get('closed')?.();
    mocks.fileStoreInitialize.mockImplementationOnce(() => {
      throw new Error('store unavailable');
    });
    mocks.appListeners.get('activate')?.();

    await vi.waitFor(() =>
      expect(mocks.log.error).toHaveBeenCalledWith(
        'Failed to create the main window',
        expect.any(Error)
      )
    );
  });

  it('denies popup windows and opens their URL externally', async () => {
    await startMain();
    const handler = mocks.window.webContents.setWindowOpenHandler.mock
      .calls[0][0] as (details: { url: string }) => { action: string };

    expect(handler({ url: 'https://example.com' })).toEqual({
      action: 'deny',
    });
    expect(mocks.shellOpenExternal).not.toHaveBeenCalled();

    handler({ url: 'https://github.com/Frown00/Pupillometry' });
    expect(mocks.shellOpenExternal).toHaveBeenCalledWith(
      'https://github.com/Frown00/Pupillometry'
    );
  });

  it('logs external URL failures', async () => {
    mocks.shellOpenExternal.mockRejectedValueOnce(
      new Error('browser unavailable')
    );
    await startMain();
    const handler = mocks.window.webContents.setWindowOpenHandler.mock
      .calls[0][0] as (details: { url: string }) => { action: string };

    handler({ url: 'https://github.com/Frown00/Pupillometry' });

    await vi.waitFor(() =>
      expect(mocks.log.error).toHaveBeenCalledWith(
        'Failed to open external URL',
        expect.any(Error)
      )
    );
  });

  it('blocks untrusted navigation and opens allowlisted HTTPS links externally', async () => {
    await startMain();
    const handler = mocks.window.webContents.on.mock.calls.find(
      ([eventName]) => eventName === 'will-navigate'
    )?.[1] as (
      event: { preventDefault: () => void },
      url: string
    ) => void;
    const event = { preventDefault: vi.fn() };

    handler(event, 'pupillometry://app/index.html#/study');
    expect(event.preventDefault).not.toHaveBeenCalled();
    handler(event, 'pupillometry://other/index.html');
    expect(event.preventDefault).toHaveBeenCalledOnce();

    handler(event, 'https://github.com/Frown00/Pupillometry');
    expect(event.preventDefault).toHaveBeenCalledTimes(2);
    expect(mocks.shellOpenExternal).toHaveBeenCalledWith(
      'https://github.com/Frown00/Pupillometry'
    );

    handler(event, 'https://attacker.example/');
    expect(event.preventDefault).toHaveBeenCalledTimes(3);
    expect(mocks.shellOpenExternal).toHaveBeenCalledOnce();
  });

  it('recreates a closed window on activation and respects platform quit behavior', async () => {
    await startMain();
    mocks.windowListeners.get('closed')?.();
    mocks.appListeners.get('activate')?.();

    await vi.waitFor(() =>
      expect(mocks.browserWindow).toHaveBeenCalledTimes(2)
    );
    mocks.appListeners.get('window-all-closed')?.();
    expect(mocks.app.quit).not.toHaveBeenCalled();

    Object.defineProperty(process, 'platform', {
      ...originalPlatform,
      value: 'win32',
    });
    mocks.appListeners.get('window-all-closed')?.();
    expect(mocks.app.quit).toHaveBeenCalledOnce();
  });

});
