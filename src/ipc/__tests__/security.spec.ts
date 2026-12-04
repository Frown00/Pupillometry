import type { BrowserWindow, IpcMainEvent, WebFrameMain } from 'electron';
import { describe, expect, it } from 'vitest';
import {
  isAllowedExternalUrl,
  isTrustedIpcSender,
  isTrustedRendererUrl,
} from '../security';

describe('IPC security helpers', () => {
  it('accepts only HTTPS URLs on the external host allowlist', () => {
    expect(
      isAllowedExternalUrl('https://github.com/Frown00/Pupillometry')
    ).toBe(true);
    expect(
      isAllowedExternalUrl('https://drive.google.com/drive/folders/example')
    ).toBe(true);
    expect(isAllowedExternalUrl('http://github.com')).toBe(false);
    expect(isAllowedExternalUrl('https://github.com:8443/')).toBe(false);
    expect(isAllowedExternalUrl('https://github.com.attacker.example')).toBe(
      false
    );
    expect(isAllowedExternalUrl('javascript:alert(1)')).toBe(false);
    expect(
      isAllowedExternalUrl('https://user:password@github.com/')
    ).toBe(false);
  });

  it('matches the trusted renderer origin and entry point, ignoring its hash', () => {
    expect(
      isTrustedRendererUrl(
        'http://localhost:1212/index.html#/study',
        'http://localhost:1212/index.html'
      )
    ).toBe(true);
    expect(
      isTrustedRendererUrl(
        'http://localhost:1213/index.html',
        'http://localhost:1212/index.html'
      )
    ).toBe(false);
    expect(
      isTrustedRendererUrl(
        'http://localhost:1212/attacker.html',
        'http://localhost:1212/index.html'
      )
    ).toBe(false);
    const trusted = 'pupillometry://app/index.html';
    expect(isTrustedRendererUrl(`${trusted}#/study`, trusted)).toBe(true);
    expect(isTrustedRendererUrl('pupillometry://other/index.html', trusted)).toBe(false);
    expect(isTrustedRendererUrl('pupillometry://app/other.html', trusted)).toBe(false);
    expect(isTrustedRendererUrl('pupillometry://user@app/index.html', trusted)).toBe(false);
    expect(isTrustedRendererUrl('file:///index.html', trusted)).toBe(false);
  });

  it('accepts IPC only from the trusted main frame of the app window', () => {
    const mainFrame = { url: 'pupillometry://app/index.html#/study' } as WebFrameMain;
    const webContents = { mainFrame };
    const mainWindow = { webContents } as BrowserWindow;
    const event = {
      sender: webContents,
      senderFrame: mainFrame,
    } as IpcMainEvent;

    expect(
      isTrustedIpcSender(event, mainWindow, 'pupillometry://app/index.html')
    ).toBe(true);
    expect(
      isTrustedIpcSender(
        { ...event, sender: {} } as IpcMainEvent,
        mainWindow,
        'pupillometry://app/index.html'
      )
    ).toBe(false);
    expect(
      isTrustedIpcSender(
        { ...event, senderFrame: { url: 'app://index.html' } } as IpcMainEvent,
        mainWindow,
        'pupillometry://app/index.html'
      )
    ).toBe(false);
    expect(
      isTrustedIpcSender(
        { ...event, senderFrame: { url: 'https://attacker.example' } } as IpcMainEvent,
        mainWindow,
        'pupillometry://app/index.html'
      )
    ).toBe(false);
  });
});
