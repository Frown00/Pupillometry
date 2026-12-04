/* eslint import/prefer-default-export: off, import/no-mutable-exports: off */
import { URL } from 'url';
import path from 'path';

export let resolveHtmlPath: (htmlFileName: string) => string;
export const rendererScheme = 'pupillometry';
export const rendererHost = 'app';

const viteDevServerUrl =
  typeof MAIN_WINDOW_VITE_DEV_SERVER_URL === 'string'
    ? MAIN_WINDOW_VITE_DEV_SERVER_URL
    : undefined;
const viteRendererName =
  typeof MAIN_WINDOW_VITE_NAME === 'string'
    ? MAIN_WINDOW_VITE_NAME
    : undefined;

export function getRendererDirectory(): string {
  const rendererDirectory = viteRendererName
    ? `../renderer/${viteRendererName}/`
    : '../renderer/';
  return path.resolve(__dirname, rendererDirectory);
}

if (viteDevServerUrl) {
  resolveHtmlPath = (htmlFileName: string) => {
    const url = new URL(viteDevServerUrl);
    url.pathname = htmlFileName;
    return url.href;
  };
} else if (process.env.NODE_ENV === 'development') {
  const port = process.env.PORT || 1212;
  resolveHtmlPath = (htmlFileName: string) => {
    const url = new URL(`http://localhost:${port}`);
    url.pathname = htmlFileName;
    return url.href;
  };
} else {
  resolveHtmlPath = (htmlFileName: string) => {
    return new URL(htmlFileName, `${rendererScheme}://${rendererHost}/`).href;
  };
}
