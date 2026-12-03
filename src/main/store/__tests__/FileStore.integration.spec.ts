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
});
