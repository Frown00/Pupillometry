import { beforeEach, describe, expect, it, vi } from 'vitest';
import recommendedConfig from '../../../pupillary/configs/recommended.json';
import Store from '../../Store';
import StudyRepository from '../StudyRepository';
import type { IStudyQuery } from '../StudyRepository';

vi.mock('../../Store', () => ({
  default: {
    get: vi.fn(),
    set: vi.fn(),
    clear: vi.fn(),
  },
}));

const config = recommendedConfig as IConfig;

function stats(): IPupillometryStats {
  const result = { mean: 4, min: 3, max: 5, std: 1 };
  return {
    sample: {
      raw: 1,
      valid: 1,
      outlier: [],
      difference: 0,
      correlation: 1,
      missing: 0,
    },
    result,
    resultSmoothed: result,
    left: { ...result, missing: 0 },
    right: { ...result, missing: 0 },
  };
}

function respondent(name = 'Respondent'): IPupillometryResult {
  const sample: IPupilSample = {
    timestamp: 0,
    leftPupil: 4,
    rightPupil: 4,
    segmentActive: '',
  };
  return {
    name,
    config: config.name,
    segments: [
      {
        samples: [sample],
        smoothed: [sample],
        stats: stats(),
        name: 'Task',
        classification: 'Valid',
        sampleRate: 10,
        duration: 100,
      },
    ],
  };
}

function study(respondents: IPupillometryResult[] = []): IStudy {
  return {
    name: 'Study',
    groups: [{ name: 'Group', isDependant: false, respondents }],
  };
}

function setStudies(studies: IStudy[]) {
  vi.mocked(Store.get).mockReturnValue(studies);
}

describe('StudyRepository', () => {
  beforeEach(() => {
    vi.mocked(Store.get).mockReset();
    vi.mocked(Store.set).mockReset();
    vi.mocked(Store.clear).mockReset();
    setStudies([]);
  });

  it('requires a unique study name and persists a new study', () => {
    expect(() =>
      StudyRepository.create({ select: 'study', form: {} })
    ).toThrow('No study name');

    setStudies([study()]);
    expect(() =>
      StudyRepository.create({
        select: 'study',
        form: { studyName: 'Study' },
      })
    ).toThrow('Study must have unique name');

    setStudies([]);
    expect(
      StudyRepository.create({
        select: 'study',
        form: { studyName: 'New Study' },
      })
    ).toEqual({ name: 'New Study', groups: [] });
    expect(Store.set).toHaveBeenCalledWith('studies', [
      { name: 'New Study', groups: [] },
    ]);
  });

  it.each([
    [{}, 'Group name is required'],
    [{ groupName: 'New Group' }, 'Group category is required'],
    [{ groupName: 'New Group', isDependant: false }, 'Config is required'],
    [
      { groupName: 'New Group', isDependant: false, config },
      'No files',
    ],
  ])('validates required group fields: %s', (form, message) => {
    setStudies([{ name: 'Study', groups: [] }]);

    expect(() =>
      StudyRepository.create({
        select: 'group',
        name: 'Study',
        form,
      })
    ).toThrow(message);
  });

  it('creates a group with an empty file list and persists the study', () => {
    const studies: IStudy[] = [{ name: 'Study', groups: [] }];
    setStudies(studies);

    const created = StudyRepository.create({
      select: 'group',
      name: 'Study',
      form: {
        groupName: 'Control',
        isDependant: false,
        config,
        files: [],
      },
    });

    expect(created).toEqual({
      name: 'Control',
      isDependant: false,
      respondents: [],
    });
    expect(Store.set).toHaveBeenCalledWith('studies', studies);
  });

  it('rejects missing studies, groups, or respondent configuration', () => {
    expect(() =>
      StudyRepository.create({ select: 'group', name: 'Missing' })
    ).toThrow('Study Missing does not exist');

    setStudies([study()]);
    expect(() =>
      StudyRepository.create({
        select: 'respondent',
        name: 'Study',
        group: 'Missing',
      })
    ).toThrow('Group Missing does not exist');

    expect(() =>
      StudyRepository.create({
        select: 'respondent',
        name: 'Study',
        group: 'Group',
        form: {},
      })
    ).toThrow('Config is required');
  });

  it('adds respondents, clears their sample payloads, and persists the study', () => {
    const studies = [study()];
    const added = respondent();
    setStudies(studies);

    const group = StudyRepository.create({
      select: 'respondent',
      name: 'Study',
      group: 'Group',
      form: { config },
      results: [added],
    }) as IGroup;

    expect(group.respondents).toEqual([
      {
        ...added,
        segments: [{ ...added.segments[0], samples: [], smoothed: [] }],
      },
    ]);
    expect(added.segments[0].samples).toEqual([]);
    expect(added.segments[0].smoothed).toEqual([]);
    expect(Store.set).toHaveBeenCalledWith('studies', studies);
  });

  it('supports hierarchical reads and returns null for missing records', () => {
    const existingRespondent = respondent();
    setStudies([study([existingRespondent])]);

    expect(StudyRepository.readOne({})).toBeNull();
    expect(StudyRepository.readOne({ name: 'Missing' })).toBeNull();
    expect(StudyRepository.readOne({ name: 'Study' })).toMatchObject({
      name: 'Study',
    });
    expect(
      StudyRepository.readOne({ name: 'Study', group: 'Missing' })
    ).toBeNull();
    expect(
      StudyRepository.readOne({ name: 'Study', group: 'Group' })
    ).toMatchObject({ name: 'Group' });
    expect(
      StudyRepository.readOne({
        name: 'Study',
        group: 'Group',
        respondent: 'Respondent',
      })
    ).toBe(existingRespondent);
    expect(
      StudyRepository.readOne({
        name: 'Study',
        group: 'Group',
        respondent: 'Missing',
      })
    ).toBeNull();
  });

  it('reads studies, groups, and respondents according to the query', () => {
    const existingRespondent = respondent();
    const studies = [study([existingRespondent])];
    setStudies(studies);

    expect(StudyRepository.readAll({ select: 'study' })).toBe(studies);
    expect(StudyRepository.readAll({})).toBe(studies);
    expect(StudyRepository.readAll({ name: 'Missing' })).toEqual([]);
    expect(StudyRepository.readAll({ name: 'Study', select: 'group' })).toBe(
      studies[0].groups
    );
    expect(
      StudyRepository.readAll({ name: 'Study', group: 'Missing' })
    ).toEqual([]);
    expect(
      StudyRepository.readAll({
        name: 'Study',
        group: 'Group',
        select: 'respondent',
      })
    ).toEqual([existingRespondent]);
    expect(
      StudyRepository.readAll({
        name: 'Study',
        group: 'Group',
        respondent: 'Respondent',
      })
    ).toEqual([]);
  });

  it('deletes studies, groups, and respondents at the selected level', () => {
    const existingRespondent = respondent();
    const studies = [study([existingRespondent])];
    setStudies(studies);

    expect(StudyRepository.deleteOne({})).toBeNull();
    expect(
      StudyRepository.deleteOne({ name: 'Study', group: 'Missing' })
    ).toBeNull();
    expect(
      StudyRepository.deleteOne({
        name: 'Study',
        group: 'Group',
        respondent: 'Missing',
      })
    ).toBeNull();

    expect(
      StudyRepository.deleteOne({
        name: 'Study',
        group: 'Group',
        respondent: 'Respondent',
      })
    ).toBe(existingRespondent);
    expect(
      StudyRepository.deleteOne({ name: 'Study', group: 'Group' })
    ).toMatchObject({ name: 'Group' });
    expect(StudyRepository.deleteOne({ name: 'Study' })).toMatchObject({
      name: 'Study',
    });
  });

  it('updates segment validity only when the full respondent path exists', () => {
    const existingRespondent = respondent();
    const studies = [study([existingRespondent])];
    setStudies(studies);

    expect(StudyRepository.updateOne({})).toBeNull();
    expect(StudyRepository.updateOne({ name: 'Missing' })).toBeNull();
    expect(StudyRepository.updateOne({ name: 'Study', group: 'Missing' })).toBe(
      null
    );
    expect(
      StudyRepository.updateOne({
        name: 'Study',
        group: 'Group',
        respondent: 'Respondent',
      })
    ).toBeNull();
    expect(
      StudyRepository.updateOne({
        name: 'Study',
        group: 'Group',
        respondent: 'Respondent',
        update: { segmentName: 'Missing', validity: 'Invalid' },
      })
    ).toBeNull();

    const query: IStudyQuery = {
      name: 'Study',
      group: 'Group',
      respondent: 'Respondent',
      update: { segmentName: 'Task', validity: 'Invalid' },
    };
    expect(StudyRepository.updateOne(query)).toBe(existingRespondent);
    expect(existingRespondent.segments[0].classification).toBe('Invalid');
    expect(Store.set).toHaveBeenCalledWith('studies', studies);
  });

  it('clears the store', () => {
    expect(StudyRepository.clear()).toBe(true);
    expect(Store.clear).toHaveBeenCalledOnce();
  });
});
