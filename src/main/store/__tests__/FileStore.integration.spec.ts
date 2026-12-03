import fs from 'fs';
import os from 'os';
import path from 'path';
import FileStore from '../FileStore';

describe('FileStore integration', () => {
  let temporaryDirectory: string;

  beforeAll(() => {
    temporaryDirectory = fs.mkdtempSync(
      path.join(os.tmpdir(), 'pupillometry-file-store-')
    );
    FileStore.initialize({ data: { location: temporaryDirectory } });
  });

  afterAll(() => {
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  });

  it('creates nested data folders and resolves respondent paths', () => {
    expect(FileStore.getDataFolder()).toBe(temporaryDirectory);
    expect(FileStore.getDataFolder('Study A')).toBe(
      path.join(temporaryDirectory, 'Study A')
    );

    const dataPath = FileStore.getDataFolder('Study A', 'Group B');

    expect(dataPath).toBe(path.join(temporaryDirectory, 'Study A', 'Group B'));
    expect(fs.statSync(dataPath).isDirectory()).toBe(true);
    expect(
      FileStore.getFilePath('Study A', 'Group B', 'participant.pupil')
    ).toBe(
      path.join(temporaryDirectory, 'Study A', 'Group B', 'participant.pupil')
    );
  });

  it('round-trips an existing result format through the filesystem', async () => {
    const dataPath = FileStore.getDataFolder('Study', 'Group');
    const result: IPupillometryResult = {
      name: 'participant.pupil',
      config: 'Just testing',
      segments: [],
    };

    const savedPath = await FileStore.saveFile(result, dataPath);

    expect(savedPath).toBe(path.join(dataPath, result.name));
    expect(FileStore.readFile(savedPath)).toEqual(result);
  });

  it('returns false for missing paths and preserves save errors', async () => {
    expect(FileStore.readFile()).toBe(false);
    expect(FileStore.readFile(path.join(temporaryDirectory, 'missing'))).toBe(
      false
    );

    const dataPath = FileStore.getDataFolder('Study', 'Group');
    const result: IPupillometryResult = {
      name: 'duplicate.pupil',
      config: 'Just testing',
      segments: [],
    };

    await FileStore.saveFile(result, dataPath);
    await expect(FileStore.saveFile(result, dataPath)).rejects.toThrow(
      'Cannot save respondent data: Cannot save file: EEXIST'
    );

    const invalidFile = path.join(temporaryDirectory, 'invalid.pupil');
    fs.writeFileSync(invalidFile, 'invalid serialized data');
    expect(() => FileStore.readFile(invalidFile)).toThrow('Unexpected scalar');
  });

  it('removes respondents, groups, and studies at their respective paths', () => {
    const studyPath = FileStore.getDataFolder('Remove Study');
    const groupPath = FileStore.getDataFolder('Remove Study', 'Remove Group');
    const respondentPath = path.join(groupPath, 'respondent.pupil');
    fs.writeFileSync(respondentPath, 'data');

    FileStore.removeRespondent('Remove Study', 'Remove Group', 'respondent.pupil');
    expect(fs.existsSync(respondentPath)).toBe(false);

    FileStore.removeGroup('Remove Study', 'Remove Group');
    expect(fs.existsSync(groupPath)).toBe(false);

    FileStore.removeStudy('Remove Study');
    expect(fs.existsSync(studyPath)).toBe(false);
  });

  it('creates study and group folders, reports creation errors, and removes all data', () => {
    FileStore.createStudyFolder('Created Study');
    FileStore.createGroupFolder('Created Study', 'Created Group');
    expect(
      fs.statSync(
        path.join(temporaryDirectory, 'Created Study', 'Created Group')
      ).isDirectory()
    ).toBe(true);

    const blockingFile = path.join(temporaryDirectory, 'blocking-file');
    fs.writeFileSync(blockingFile, 'file');
    expect(() =>
      FileStore.createStudyFolder('blocking-file/child')
    ).toThrow('Cannot create study folder');
    expect(() =>
      FileStore.createGroupFolder('blocking-file', 'child')
    ).toThrow('Cannot create group folder');

    FileStore.removeAll();
    expect(fs.existsSync(temporaryDirectory)).toBe(false);
  });
});
