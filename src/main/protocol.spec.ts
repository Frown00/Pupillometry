import { promises as fs } from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL } from 'url';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  root: '',
  fetch: vi.fn(() => Promise.resolve(new Response('asset'))),
  handle: vi.fn(),
  registerSchemesAsPrivileged: vi.fn(),
  error: vi.fn(),
}));

vi.mock('electron', () => ({
  net: { fetch: mocks.fetch },
  protocol: {
    handle: mocks.handle,
    registerSchemesAsPrivileged: mocks.registerSchemesAsPrivileged,
  },
}));
vi.mock('electron-log', () => ({ default: { error: mocks.error } }));
vi.mock('./util', () => ({
  getRendererDirectory: () => mocks.root,
  rendererHost: 'app',
  rendererScheme: 'pupillometry',
}));

import {
  registerRendererProtocol,
  registerRendererScheme,
  serveRendererRequest,
} from './protocol';

let fixture: string;

beforeAll(async () => {
  fixture = await fs.mkdtemp(path.join(os.tmpdir(), 'pupillometry-protocol-'));
  mocks.root = await fs.realpath(fixture);
  mocks.root = path.join(mocks.root, 'renderer');
  await fs.mkdir(path.join(mocks.root, 'assets'), { recursive: true });
  await fs.writeFile(path.join(mocks.root, 'index.html'), 'index');
  await fs.writeFile(path.join(mocks.root, 'assets', 'main.js'), 'asset');
  await fs.writeFile(path.join(fixture, 'secret.txt'), 'secret');
  await fs.symlink(path.join(fixture, 'secret.txt'), path.join(mocks.root, 'escape'));
});

afterAll(async () => {
  await fs.rm(fixture, { recursive: true, force: true });
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('renderer protocol', () => {
  it('registers a standard secure scheme without bypassing CSP', () => {
    registerRendererScheme();
    registerRendererProtocol();
    expect(mocks.registerSchemesAsPrivileged).toHaveBeenCalledWith([
      {
        scheme: 'pupillometry',
        privileges: { standard: true, secure: true, supportFetchAPI: true },
      },
    ]);
    expect(mocks.handle).toHaveBeenCalledWith('pupillometry', serveRendererRequest);
  });

  it('serves the entry and assets from the renderer directory', async () => {
    for (const resource of ['index.html', 'assets/main.js']) {
      const response = await serveRendererRequest(
        new Request(`pupillometry://app/${resource}`)
      );
      expect(response.status).toBe(200);
      expect(mocks.fetch).toHaveBeenLastCalledWith(
        pathToFileURL(path.join(mocks.root, resource)).href,
        { method: 'GET' }
      );
    }
    await serveRendererRequest(
      new Request('pupillometry://app/index.html', { method: 'HEAD' })
    );
    expect(mocks.fetch).toHaveBeenLastCalledWith(
      pathToFileURL(path.join(mocks.root, 'index.html')).href,
      { method: 'HEAD' }
    );
  });

  it('rejects foreign authorities, traversal, malformed paths and symlink escapes', async () => {
    for (const url of [
      'pupillometry://other/index.html',
      'pupillometry://app:123/index.html',
      'pupillometry://app/%2e%2e%2fsecret.txt',
      'pupillometry://app/%5c..%5csecret.txt',
      'pupillometry://app/escape',
    ]) {
      expect((await serveRendererRequest(new Request(url))).status, url).toBe(403);
    }
    expect(
      (await serveRendererRequest(new Request('pupillometry://app/%zz'))).status
    ).toBe(400);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it('does not fall back to the entry for missing files or directories', async () => {
    for (const resource of ['missing.js', 'assets']) {
      expect(
        (await serveRendererRequest(new Request(`pupillometry://app/${resource}`))).status
      ).toBe(404);
    }
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(
      (await serveRendererRequest(
        new Request('pupillometry://app/index.html', { method: 'POST' })
      )).status
    ).toBe(405);
  });

  it('reports an unavailable renderer directory instead of treating it as a missing asset', async () => {
    const root = mocks.root;
    mocks.root = path.join(fixture, 'missing-renderer');
    try {
      expect(
        (await serveRendererRequest(new Request('pupillometry://app/index.html'))).status
      ).toBe(500);
      expect(mocks.error).toHaveBeenCalledWith(
        'Failed to resolve renderer directory',
        expect.any(Error)
      );
    } finally {
      mocks.root = root;
    }
  });
});
