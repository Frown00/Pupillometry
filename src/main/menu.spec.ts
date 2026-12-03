import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BrowserWindow, MenuItemConstructorOptions } from 'electron';
import log from 'electron-log';
import { app, Menu, shell } from 'electron';
import MenuBuilder from './menu';

vi.mock('electron', () => ({
  app: { quit: vi.fn() },
  Menu: {
    buildFromTemplate: vi.fn(() => ({ popup: vi.fn() })),
    setApplicationMenu: vi.fn(),
  },
  shell: { openExternal: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock('electron-log', () => ({
  default: { error: vi.fn() },
}));

const originalNodeEnv = process.env.NODE_ENV;
const originalDebugProd = process.env.DEBUG_PROD;
const originalPlatform = Object.getOwnPropertyDescriptor(process, 'platform');

afterEach(() => {
  if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalNodeEnv;
  if (originalDebugProd === undefined) delete process.env.DEBUG_PROD;
  else process.env.DEBUG_PROD = originalDebugProd;
  if (originalPlatform) {
    Object.defineProperty(process, 'platform', originalPlatform);
  }
});

function makeWindow() {
  const listeners = new Map<string, (...args: unknown[]) => void>();
  const webContents = {
    on: vi.fn((event: string, callback: (...args: unknown[]) => void) => {
      listeners.set(event, callback);
    }),
    inspectElement: vi.fn(),
    reload: vi.fn(),
    toggleDevTools: vi.fn(),
  };
  const window = {
    close: vi.fn(),
    isFullScreen: vi.fn(() => false),
    setFullScreen: vi.fn(),
    webContents,
  } as unknown as BrowserWindow;

  return { window, webContents, listeners };
}

function submenu(
  template: MenuItemConstructorOptions[],
  label: string
): MenuItemConstructorOptions[] {
  const item = template.find((entry) => entry.label === label);
  const children = item?.submenu;
  return Array.isArray(children) ? children : [];
}

function clickMenuItem(
  items: MenuItemConstructorOptions[],
  label: string,
  window: BrowserWindow
) {
  const item = items.find((entry) => entry.label === label);
  expect(item?.click).toBeTypeOf('function');
  item?.click?.({} as Electron.MenuItem, window, {} as KeyboardEvent);
}

describe('MenuBuilder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NODE_ENV = 'test';
    delete process.env.DEBUG_PROD;
  });

  it('builds and installs the platform menu', () => {
    const { window } = makeWindow();
    const builder = new MenuBuilder(window);

    builder.buildMenu();

    expect(Menu.buildFromTemplate).toHaveBeenCalledOnce();
    expect(Menu.setApplicationMenu).toHaveBeenCalledOnce();
  });

  it.each([
    ['darwin', 'buildDarwinTemplate'],
    ['win32', 'buildDefaultTemplate'],
  ] as const)('uses the %s menu on that platform', (platform, templateMethod) => {
    Object.defineProperty(process, 'platform', {
      ...originalPlatform,
      value: platform,
    });
    const builder = new MenuBuilder(makeWindow().window);
    const darwinTemplate = vi.spyOn(builder, 'buildDarwinTemplate');
    const defaultTemplate = vi.spyOn(builder, 'buildDefaultTemplate');

    builder.buildMenu();

    expect(
      templateMethod === 'buildDarwinTemplate'
        ? darwinTemplate
        : defaultTemplate
    ).toHaveBeenCalledOnce();
  });

  it('adds developer actions and handles the context-menu inspect action', () => {
    process.env.NODE_ENV = 'development';
    const { window, listeners, webContents } = makeWindow();
    const builder = new MenuBuilder(window);

    const template = builder.buildDefaultTemplate();
    const viewItems = submenu(template, '&View');
    expect(viewItems.map((item) => item.label)).toContain('&Reload');

    builder.setupDevelopmentEnvironment();
    listeners.get('context-menu')?.({}, { x: 12, y: 34 });

    const contextTemplate = vi.mocked(Menu.buildFromTemplate).mock.calls.at(-1)?.[0];
    const contextMenu = vi.mocked(Menu.buildFromTemplate).mock.results.at(-1)
      ?.value;
    expect(contextTemplate).toMatchObject([
      { label: 'Inspect element' },
    ]);
    expect(contextMenu?.popup).toHaveBeenCalledWith({ window });
    const inspect = (contextTemplate?.[0] as MenuItemConstructorOptions).click;
    inspect?.({} as Electron.MenuItem, window, {} as KeyboardEvent);
    expect(webContents.inspectElement).toHaveBeenCalledWith(12, 34);
  });

  it('executes default menu actions for the window and developer tools', () => {
    process.env.NODE_ENV = 'development';
    const { window, webContents } = makeWindow();
    const builder = new MenuBuilder(window);
    const template = builder.buildDefaultTemplate();

    clickMenuItem(submenu(template, '&File'), '&Close', window);
    const viewItems = submenu(template, '&View');
    clickMenuItem(viewItems, '&Reload', window);
    vi.mocked(window.isFullScreen).mockReturnValueOnce(true);
    clickMenuItem(viewItems, 'Toggle &Full Screen', window);
    clickMenuItem(viewItems, 'Toggle &Full Screen', window);
    clickMenuItem(viewItems, 'Toggle &Developer Tools', window);

    expect(window.close).toHaveBeenCalledOnce();
    expect(webContents.reload).toHaveBeenCalledOnce();
    expect(window.setFullScreen).toHaveBeenNthCalledWith(1, false);
    expect(window.setFullScreen).toHaveBeenNthCalledWith(2, true);
    expect(webContents.toggleDevTools).toHaveBeenCalledOnce();
  });

  it('executes macOS menu actions and opens every help link', () => {
    process.env.NODE_ENV = 'development';
    const { window, webContents } = makeWindow();
    const template = new MenuBuilder(window).buildDarwinTemplate();
    const appItems = submenu(template, 'Electron');
    const viewItems = submenu(template, 'View');
    const helpItems = submenu(template, 'Help');

    clickMenuItem(appItems, 'Quit', window);
    clickMenuItem(viewItems, 'Toggle Full Screen', window);
    clickMenuItem(viewItems, 'Toggle Developer Tools', window);
    helpItems.forEach((item) =>
      item.click?.({} as Electron.MenuItem, window, {} as KeyboardEvent)
    );

    expect(app.quit).toHaveBeenCalledOnce();
    expect(window.setFullScreen).toHaveBeenCalledWith(true);
    expect(webContents.toggleDevTools).toHaveBeenCalledOnce();
    expect(shell.openExternal).toHaveBeenCalledWith(
      'https://github.com/Frown00/Pupillometry'
    );
    expect(shell.openExternal).toHaveBeenCalledWith(
      'https://github.com/Frown00/Pupillometry/releases'
    );
    expect(shell.openExternal).toHaveBeenCalledWith(
      'https://github.com/Frown00/Pupillometry/issues'
    );
  });

  it('enables developer menu actions for DEBUG_PROD', () => {
    process.env.NODE_ENV = 'production';
    process.env.DEBUG_PROD = 'true';
    const { window } = makeWindow();

    const template = new MenuBuilder(window).buildDefaultTemplate();

    expect(submenu(template, '&View').map((item) => item.label)).toContain(
      '&Reload'
    );
  });

  it('opens the repository link from the macOS help menu', () => {
    const { window } = makeWindow();
    const builder = new MenuBuilder(window);
    const template = builder.buildDarwinTemplate();
    const helpItems = submenu(template, 'Help');

    helpItems[0].click?.(
      {} as Electron.MenuItem,
      window,
      {} as KeyboardEvent
    );

    expect(shell.openExternal).toHaveBeenCalledWith(
      'https://github.com/Frown00/Pupillometry'
    );
  });

  it('logs errors from external links without breaking the menu action', async () => {
    vi.mocked(shell.openExternal).mockRejectedValueOnce(
      new Error('browser unavailable')
    );
    const { window } = makeWindow();
    const helpItems = submenu(
      new MenuBuilder(window).buildDefaultTemplate(),
      'Help'
    );

    helpItems[0].click?.(
      {} as Electron.MenuItem,
      window,
      {} as KeyboardEvent
    );

    expect(shell.openExternal).toHaveBeenCalledOnce();
    await vi.waitFor(() =>
      expect(log.error).toHaveBeenCalledWith(
        'Failed to open external URL',
        expect.any(Error)
      )
    );
  });
});
