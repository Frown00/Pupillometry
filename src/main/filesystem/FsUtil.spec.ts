import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FsUtil from './FsUtil';

describe('FsUtil', () => {
  let temporaryDirectory: string;

  beforeEach(() => {
    temporaryDirectory = fs.mkdtempSync(
      path.join(os.tmpdir(), 'pupillometry-fs-util-')
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  });

  it('creates a folder once and leaves an existing folder untouched', () => {
    const folderPath = path.join(temporaryDirectory, 'nested');

    FsUtil.createFolder(folderPath);
    FsUtil.createFolder(folderPath);

    expect(fs.statSync(folderPath).isDirectory()).toBe(true);
  });

  it('reports an actionable error when a parent folder is missing', () => {
    const folderPath = path.join(temporaryDirectory, 'missing', 'nested');

    expect(() => FsUtil.createFolder(folderPath)).toThrow(
      `Unable to create folder located in ${folderPath}`
    );
  });

  it('requires a path when removing a folder', () => {
    expect(() => FsUtil.removeFolder('')).toThrow('No folder path');
  });

  it('wraps errors when a folder cannot be removed', () => {
    const folderPath = path.join(temporaryDirectory, 'folder');
    vi.spyOn(fs, 'rmSync').mockImplementation(() => {
      throw new Error('remove failed');
    });

    expect(() => FsUtil.removeFolder(folderPath)).toThrow(
      `Wrong folder path ${folderPath}`
    );
  });

  it('creates files exclusively and reports duplicate-file errors', async () => {
    const filePath = path.join(temporaryDirectory, 'data.txt');

    await expect(FsUtil.createFile(filePath, 'first')).resolves.toBe(true);
    await expect(FsUtil.createFile(filePath, 'second')).rejects.toThrow(
      'Cannot save file: EEXIST'
    );
    expect(fs.readFileSync(filePath, 'utf8')).toBe('first');
  });

  it('returns false for a missing file and reads an existing file', async () => {
    const filePath = path.join(temporaryDirectory, 'data.txt');

    expect(FsUtil.readFile(filePath)).toBe(false);
    await FsUtil.createFile(filePath, 'contents');
    expect(FsUtil.readFile(filePath)).toBe('contents');
  });

  it('wraps file read errors with context', async () => {
    const filePath = path.join(temporaryDirectory, 'data.txt');
    await FsUtil.createFile(filePath, 'contents');
    vi.spyOn(fs, 'readFileSync').mockImplementation(() => {
      throw new Error('read failed');
    });

    expect(() => FsUtil.readFile(filePath)).toThrow(
      'Cannot read data Error: read failed'
    );
  });

  it('removes files and wraps filesystem errors', () => {
    const filePath = path.join(temporaryDirectory, 'data.txt');
    fs.writeFileSync(filePath, 'contents');

    FsUtil.removeFile(filePath);
    expect(fs.existsSync(filePath)).toBe(false);

    vi.spyOn(fs, 'rmSync').mockImplementation(() => {
      throw new Error('remove failed');
    });
    expect(() => FsUtil.removeFile(filePath)).toThrow(
      `Remove file failed ${filePath}: remove failed`
    );
  });
});
