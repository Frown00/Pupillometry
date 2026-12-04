import type { BrowserWindow, IpcMainEvent } from 'electron';

const allowedExternalHosts = new Set(['github.com', 'drive.google.com']);

export function isAllowedExternalUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' &&
      url.port === '' &&
      allowedExternalHosts.has(url.hostname.toLowerCase()) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export function isTrustedRendererUrl(
  candidate: string,
  trustedUrl: string
): boolean {
  try {
    const url = new URL(candidate);
    const trusted = new URL(trustedUrl);
    return (
      url.protocol === trusted.protocol &&
      url.host === trusted.host &&
      url.pathname === trusted.pathname &&
      !url.username &&
      !url.password &&
      !trusted.username &&
      !trusted.password
    );
  } catch {
    return false;
  }
}

export function isTrustedIpcSender(
  event: IpcMainEvent,
  mainWindow: BrowserWindow,
  trustedUrl: string
): boolean {
  const { senderFrame } = event;
  return (
    event.sender === mainWindow.webContents &&
    senderFrame !== null &&
    senderFrame === mainWindow.webContents.mainFrame &&
    isTrustedRendererUrl(senderFrame.url, trustedUrl)
  );
}
