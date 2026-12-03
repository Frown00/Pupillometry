import { shell } from 'electron';
import type { IpcMainEvent } from 'electron';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ShellChannel from '../ShellChannel';

vi.mock('electron', () => ({
  shell: { openExternal: vi.fn(() => Promise.resolve()) },
}));

describe('ShellChannel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('opens an allowlisted HTTPS URL', async () => {
    const channel = new ShellChannel();
    const request = {
      method: 'open',
      options: { href: 'https://github.com/Frown00/Pupillometry' },
    } as const;

    await channel.handle({} as IpcMainEvent, request);

    expect(shell.openExternal).toHaveBeenCalledWith(
      'https://github.com/Frown00/Pupillometry'
    );
  });

  it('rejects URLs outside the external allowlist', async () => {
    const channel = new ShellChannel();
    const request = {
      method: 'open',
      options: { href: 'https://attacker.example/' },
    } as const;

    await expect(channel.handle({} as IpcMainEvent, request)).rejects.toThrow(
      'The requested external URL is not allowed'
    );
    expect(shell.openExternal).not.toHaveBeenCalled();
  });
});
