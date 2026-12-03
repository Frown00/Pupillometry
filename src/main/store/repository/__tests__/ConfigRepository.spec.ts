import { beforeEach, describe, expect, it, vi } from 'vitest';
import recommendedConfig from '../../../pupillary/configs/recommended.json';
import testingConfig from '../../../pupillary/configs/just-testing.json';
import Store from '../../Store';
import ConfigRepository from '../ConfigRepository';

vi.mock('../../Store', () => ({
  default: {
    get: vi.fn(),
    set: vi.fn(),
  },
}));

const recommended = recommendedConfig as IConfig;
const testing = testingConfig as IConfig;

function config(name: string): IConfig {
  return { ...recommended, name };
}

describe('ConfigRepository', () => {
  beforeEach(() => {
    vi.mocked(Store.get).mockReset();
    vi.mocked(Store.set).mockReset();
    vi.mocked(Store.get).mockReturnValue({});
  });

  it('does not save when no configuration is provided', () => {
    expect(ConfigRepository.create()).toBeNull();
    expect(Store.set).not.toHaveBeenCalled();
  });

  it.each([recommended, testing])(
    'rejects the reserved configuration "$name"',
    (reservedConfig) => {
      expect(() => ConfigRepository.create(reservedConfig)).toThrow(
        `${reservedConfig.name} is reserved`
      );
      expect(Store.set).not.toHaveBeenCalled();
    }
  );

  it('creates and persists a custom configuration', () => {
    const customConfig = config('Custom');
    const configs: IConfigMap = { Existing: config('Existing') };
    vi.mocked(Store.get).mockReturnValue(configs);

    expect(ConfigRepository.create(customConfig)).toBe(customConfig);
    expect(configs.Custom).toBe(customConfig);
    expect(Store.set).toHaveBeenCalledWith('configs', configs);
  });

  it('returns the recommended configuration when no name is selected', () => {
    expect(ConfigRepository.readOne()).toBe(recommended);
  });

  it('reads named custom configurations and returns undefined for unknown names', () => {
    const customConfig = config('Custom');
    vi.mocked(Store.get).mockReturnValue({ Custom: customConfig });

    expect(ConfigRepository.readOne('Custom')).toBe(customConfig);
    expect(ConfigRepository.readOne('Unknown')).toBeUndefined();
  });

  it('always includes the built-in configurations in the configuration list', () => {
    const customConfig = config('Custom');
    const configs: IConfigMap = {
      Custom: customConfig,
      Recommended: config('Overridden'),
    };
    vi.mocked(Store.get).mockReturnValue(configs);

    expect(ConfigRepository.readAll()).toEqual({
      Custom: customConfig,
      Recommended: recommended,
      [testing.name]: testing,
    });
  });

  it('returns null without saving when no configuration name is selected for deletion', () => {
    expect(ConfigRepository.deleteOne()).toBeNull();
    expect(Store.set).not.toHaveBeenCalled();
  });

  it('deletes a named configuration and persists the updated map', () => {
    const customConfig = config('Custom');
    const configs: IConfigMap = { Custom: customConfig };
    vi.mocked(Store.get).mockReturnValue(configs);

    expect(ConfigRepository.deleteOne('Custom')).toBe('Custom');
    expect(configs).toEqual({});
    expect(Store.set).toHaveBeenCalledWith('configs', configs);
  });
});
