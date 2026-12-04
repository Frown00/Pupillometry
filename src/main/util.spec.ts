import { afterEach, describe, expect, it, vi } from 'vitest';
import path from 'path';

const originalNodeEnv = process.env.NODE_ENV;
const originalPort = process.env.PORT;

afterEach(() => {
  Reflect.deleteProperty(globalThis, 'MAIN_WINDOW_VITE_DEV_SERVER_URL');
  Reflect.deleteProperty(globalThis, 'MAIN_WINDOW_VITE_NAME');
  if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalNodeEnv;
  if (originalPort === undefined) delete process.env.PORT;
  else process.env.PORT = originalPort;
  vi.resetModules();
});

describe('resolveHtmlPath', () => {
  it('uses the renderer URL supplied by the Forge Vite plugin', async () => {
    Object.defineProperty(globalThis, 'MAIN_WINDOW_VITE_DEV_SERVER_URL', {
      configurable: true,
      value: 'http://localhost:5173/',
    });
    process.env.NODE_ENV = 'development';
    vi.resetModules();

    const { resolveHtmlPath } = await import('./util');

    expect(resolveHtmlPath('index.html')).toBe(
      'http://localhost:5173/index.html'
    );
  });

  it('uses the development server port when resolving renderer URLs', async () => {
    process.env.NODE_ENV = 'development';
    process.env.PORT = '4321';
    vi.resetModules();

    const { resolveHtmlPath } = await import('./util');

    expect(resolveHtmlPath('index.html')).toBe(
      'http://localhost:4321/index.html'
    );
  });

  it('uses the default development port when PORT is unset', async () => {
    process.env.NODE_ENV = 'development';
    delete process.env.PORT;
    vi.resetModules();

    const { resolveHtmlPath } = await import('./util');

    expect(resolveHtmlPath('index.html')).toBe(
      'http://localhost:1212/index.html'
    );
  });

  it('resolves renderer files from the packaged path outside development', async () => {
    process.env.NODE_ENV = 'production';
    vi.resetModules();

    const { resolveHtmlPath } = await import('./util');

    expect(resolveHtmlPath('index.html')).toBe(
      `file://${path.resolve(__dirname, '../renderer/', 'index.html')}`
    );
  });

  it('resolves the Forge renderer output directory in packaged builds', async () => {
    Object.defineProperty(globalThis, 'MAIN_WINDOW_VITE_NAME', {
      configurable: true,
      value: 'main_window',
    });
    process.env.NODE_ENV = 'production';
    vi.resetModules();

    const { resolveHtmlPath } = await import('./util');

    expect(resolveHtmlPath('index.html')).toBe(
      `file://${path.resolve(
        __dirname,
        '../renderer/main_window/',
        'index.html'
      )}`
    );
  });
});
