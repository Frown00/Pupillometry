import { beforeEach, describe, expect, it, vi } from 'vitest';
import Store from './Store';

const electronStore = vi.hoisted(() => ({
  get: vi.fn(),
  set: vi.fn(),
  clear: vi.fn(),
  initRenderer: vi.fn(),
}));

vi.mock('electron-store', () => ({
  default: class {
    static initRenderer = electronStore.initRenderer;

    get = electronStore.get;

    set = electronStore.set;

    clear = electronStore.clear;
  },
}));

describe('Store', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('initializes the renderer and reuses its singleton instance', () => {
    const first = new Store();
    const second = new Store();

    expect(second).toBe(first);
    expect(electronStore.initRenderer).toHaveBeenCalledTimes(2);
  });

  it('delegates read, write, and clear operations to electron-store', () => {
    electronStore.get.mockReturnValue([]);

    expect(Store.get('studies')).toEqual([]);
    Store.set('studies', []);
    Store.clear();

    expect(electronStore.get).toHaveBeenCalledWith('studies');
    expect(electronStore.set).toHaveBeenCalledWith('studies', []);
    expect(electronStore.clear).toHaveBeenCalledOnce();
  });
});
