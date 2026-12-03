import { describe, expect, it } from 'vitest';
import { getAllTasks, mergeString } from './utils';

describe('export utilities', () => {
  it('gets task names from the first respondent', () => {
    const respondents: IPupillometryResult[] = [
      {
        name: 'Respondent 1',
        config: 'test',
        segments: [
          { name: 'Task A' } as IPupillometry,
          { name: 'Task B' } as IPupillometry,
        ],
      },
      {
        name: 'Respondent 2',
        config: 'test',
        segments: [{ name: 'Different task' } as IPupillometry],
      },
    ];

    expect(getAllTasks(respondents)).toEqual(['Task A', 'Task B']);
  });

  it.each([
    [0, 'A'],
    [25, 'Z'],
    [26, 'AA'],
    [701, 'ZZ'],
    [702, 'AAA'],
  ])('converts Excel column %i to %s', (column, letters) => {
    expect(mergeString(4, column, column)).toBe(
      `${letters}4:${letters}4`
    );
  });
});
