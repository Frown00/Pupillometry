import { promises as fs } from 'fs';
import path from 'path';
import { pathToFileURL } from 'url';
import { net, protocol } from 'electron';
import log from 'electron-log';
import { getRendererDirectory, rendererHost, rendererScheme } from './util';

export function registerRendererScheme(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: rendererScheme,
      privileges: { standard: true, secure: true, supportFetchAPI: true },
    },
  ]);
}

function isInside(root: string, file: string): boolean {
  const relative = path.relative(root, file);
  return relative !== '' && relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

export async function serveRendererRequest(request: Request): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405 });
  }

  let url: URL;
  let pathname: string;
  try {
    url = new URL(request.url);
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return new Response('Invalid URL', { status: 400 });
  }

  if (
    url.protocol !== `${rendererScheme}:` ||
    url.host !== rendererHost ||
    url.username ||
    url.password ||
    pathname.includes('\\') ||
    pathname.includes('\0') ||
    pathname.split('/').some((part) => part === '.' || part === '..')
  ) {
    return new Response('Forbidden', { status: 403 });
  }

  let root: string;
  try {
    root = await fs.realpath(getRendererDirectory());
  } catch (error) {
    log.error('Failed to resolve renderer directory', error);
    return new Response('Internal server error', { status: 500 });
  }

  try {
    const candidate = path.resolve(root, `.${pathname}`);
    if (!isInside(root, candidate)) {
      return new Response('Forbidden', { status: 403 });
    }
    const file = await fs.realpath(candidate);
    if (!isInside(root, file)) {
      return new Response('Forbidden', { status: 403 });
    }
    if (!(await fs.stat(file)).isFile()) {
      return new Response('Not found', { status: 404 });
    }
    return await net.fetch(pathToFileURL(file).href, { method: request.method });
  } catch (error) {
    if (
      error instanceof Error &&
      'code' in error &&
      (error.code === 'ENOENT' || error.code === 'ENOTDIR')
    ) {
      return new Response('Not found', { status: 404 });
    }
    log.error('Failed to serve renderer resource', error);
    return new Response('Internal server error', { status: 500 });
  }
}

export function registerRendererProtocol(): void {
  protocol.handle(rendererScheme, serveRendererRequest);
}
