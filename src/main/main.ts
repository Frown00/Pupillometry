/* eslint global-require: off, no-console: off, promise/always-return: off */

/**
 * This module executes inside of electron's main process. You can start
 * electron renderer process from here and communicate with the other processes
 * through IPC.
 *
 * When running `npm run build` or `npm run build:main`, this file is compiled to
 * `./src/main.js` using webpack. This gives us some performance wins.
 */
import 'core-js/stable';
import 'regenerator-runtime/runtime';
import path from 'path';
import { app, BrowserWindow, shell } from 'electron';
import log from 'electron-log';
import { registerIpcChannels } from '../ipc';
import { isAllowedExternalUrl, isTrustedRendererUrl } from '../ipc/security';
import MenuBuilder from './menu';
import { resolveHtmlPath } from './util';
import FileStore from './store/FileStore';

let mainWindow: BrowserWindow | null = null;

if (process.env.NODE_ENV === 'production') {
  const sourceMapSupport = require('source-map-support');
  sourceMapSupport.install();
}

const isDevelopment =
  process.env.NODE_ENV === 'development' || process.env.DEBUG_PROD === 'true';

if (isDevelopment) {
  require('electron-debug')();
}

const installExtensions = async () => {
  const installer = require('electron-devtools-installer');
  const forceDownload = !!process.env.UPGRADE_EXTENSIONS;
  const extensions = ['REACT_DEVELOPER_TOOLS'];

  return installer
    .default(
      extensions.map((name) => installer[name]),
      forceDownload
    )
    .catch(console.log);
};

const createWindow = async () => {
  if (isDevelopment) {
    await installExtensions();
  }

  const RESOURCES_PATH = app.isPackaged
    ? path.join(process.resourcesPath, 'assets')
    : path.join(__dirname, '..', '..', 'assets');

  const getAssetPath = (...paths: string[]): string => {
    return path.join(RESOURCES_PATH, ...paths);
  };

  const getDataPath = (): string => {
    return app.isPackaged
      ? path.join(process.resourcesPath, 'data')
      : path.join(__dirname, '..', '..', 'data');
  };

  mainWindow = new BrowserWindow({
    show: false,
    width: 1200,
    height: 800,
    icon: getAssetPath('icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  const rendererUrl = resolveHtmlPath('index.html');
  void mainWindow.loadURL(rendererUrl).catch((error: unknown) => {
    log.error('Failed to load the renderer', error);
  });

  mainWindow.on('ready-to-show', () => {
    if (!mainWindow) {
      throw new Error('"mainWindow" is not defined');
    }

    if (process.env.START_MINIMIZED) {
      mainWindow.minimize();
    } else {
      mainWindow.show();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  const menuBuilder = new MenuBuilder(mainWindow);
  menuBuilder.buildMenu();
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (isTrustedRendererUrl(url, rendererUrl)) return;

    event.preventDefault();
    if (isAllowedExternalUrl(url)) {
      void shell.openExternal(url).catch((error: unknown) => {
        log.error('Failed to open external URL', error);
      });
    } else {
      log.warn('Blocked navigation to an untrusted URL', url);
    }
  });

  mainWindow.webContents.setWindowOpenHandler((details) => {
    if (isAllowedExternalUrl(details.url)) {
      void shell.openExternal(details.url).catch((error: unknown) => {
        log.error('Failed to open external URL', error);
      });
    } else {
      log.warn('Blocked opening an untrusted URL', details.url);
    }
    return { action: 'deny' };
  });

  // Init
  FileStore.initialize({ data: { location: getDataPath() } });
  registerIpcChannels(<BrowserWindow>mainWindow, rendererUrl);
};

/**
 * Add event listeners...
 */

app.on('window-all-closed', () => {
  // Respect the OSX convention of having the application in memory even
  // after all windows have been closed
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  // On macOS it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (mainWindow === null) {
    void createWindow().catch((error: unknown) => {
      log.error('Failed to create the main window', error);
    });
  }
});

app
  .whenReady()
  .then(createWindow)
  .catch((error: unknown) => {
    log.error('Failed to initialize the application', error);
  });
