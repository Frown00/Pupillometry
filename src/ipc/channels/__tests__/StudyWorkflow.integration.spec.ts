import fs from 'fs';
import os from 'os';
import path from 'path';
import { EventEmitter } from 'events';
import ExcelJS from 'exceljs';
import { ipcMain } from 'electron';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { registerIpcChannels } from '../../index';
import { ChannelNames, State } from '../../interfaces';
import type { IpcResponseMessage } from '../../interfaces';
import FileStore from '../../../main/store/FileStore';
import ConfigRepository from '../../../main/store/repository/ConfigRepository';
import StudyRepository from '../../../main/store/repository/StudyRepository';
import PupillometryChannel from '../PupillometryChannel';
import type { IConfigRequest } from '../ConfigChannel';
import type { IStudyRequest } from '../StudyChannel';
import type { IPupillometryRequest } from '../PupillometryChannel';
import testingConfigJson from '../../../main/pupillary/configs/just-testing.json';

vi.mock('electron', async () => {
  const { EventEmitter: MockEventEmitter } =
    await vi.importActual<typeof import('events')>('events');
  return {
    ipcMain: new MockEventEmitter(),
    dialog: { showOpenDialog: vi.fn() },
    shell: { openPath: vi.fn().mockResolvedValue('') },
  };
});

vi.mock('electron-store', () => {
  const values = new Map<string, unknown>();

  class MemoryElectronStore {
    static initRenderer() {}

    get(key: string) {
      return values.get(key);
    }

    set(key: string, value: unknown) {
      values.set(key, value);
    }

    clear() {
      values.clear();
    }
  }

  return { default: MemoryElectronStore };
});

vi.mock('electron-log', () => ({
  default: {
    info: vi.fn(),
    error: vi.fn(),
    warn: vi.fn(),
  },
}));

const renderer = new EventEmitter();
const configBase = testingConfigJson as IConfig;
const config: IConfig = {
  ...configBase,
  name: 'Integration test',
  markers: {
    ...configBase.markers,
    dilatationSpeed: { ...configBase.markers.dilatationSpeed, on: false },
    trendlineDeviation: { ...configBase.markers.trendlineDeviation, on: false },
    temporallyIsolatedSamples: {
      ...configBase.markers.temporallyIsolatedSamples,
      on: false,
    },
  },
  smoothing: { ...configBase.smoothing, on: false },
  validity: { missing: 100, correlation: 0, difference: 10 },
};

let temporaryDirectory: string;
let requestCounter = 0;
type WorkflowRequest =
  | IConfigRequest
  | IStudyRequest
  | IPupillometryRequest;

const mainFrame = { url: 'app://index.html' };
const sender = {
  mainFrame,
  send: (channel: string, response: IpcResponseMessage) => {
    renderer.emit(channel, {}, response);
  },
};
const mainEvent = {
  sender,
  senderFrame: mainFrame,
} as unknown as Electron.IpcMainEvent;

function sendRequest(
  channel: string,
  request: WorkflowRequest
): Promise<IpcResponseMessage[]> {
  const responseChannel = `${channel}_response_${requestCounter += 1}`;
  request.responseChannel = responseChannel;
  const responses: IpcResponseMessage[] = [];

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      renderer.removeListener(responseChannel, listener);
      reject(new Error(`Timed out waiting for ${responseChannel}`));
    }, 5000);
    const listener = (_event: unknown, response: IpcResponseMessage) => {
      responses.push(response);
      if (response.state === State.Done || response.state === State.Error) {
        clearTimeout(timeout);
        renderer.removeListener(responseChannel, listener);
        resolve(responses);
      }
    };

    renderer.on(responseChannel, listener);
    queueMicrotask(() => {
      ipcMain.emit(channel, mainEvent, request);
    });
  });
}

function writeCsv(fileName: string) {
  const filePath = path.join(temporaryDirectory, fileName);
  fs.writeFileSync(
    filePath,
    [
      '#DATA',
      'Timestamp,ET_PupilLeft,ET_PupilRight,Scene active',
      '0,3.0,3.1,Scene A',
      '100,3.2,3.3,Scene A',
      '200,3.4,3.5,Scene A',
      '300,3.1,3.2,Scene B',
      '400,3.3,3.4,Scene B',
      '500,3.5,3.6,Scene B',
      '',
    ].join('\n')
  );
  return filePath;
}

async function createStudy(name: string) {
  return sendRequest(ChannelNames.STUDY, {
    method: 'create',
    query: {
      select: 'study',
      form: { studyName: name, config },
    },
  });
}

async function createGroup(
  studyName: string,
  groupName: string,
  files: { path: string }[]
) {
  return sendRequest(ChannelNames.STUDY, {
    method: 'create',
    query: {
      name: studyName,
      select: 'group',
      form: {
        groupName,
        isDependant: false,
        files,
        config,
      },
    },
  });
}

describe('study workflow integration', () => {
  beforeAll(() => {
    temporaryDirectory = fs.mkdtempSync(
      path.join(os.tmpdir(), 'pupillometry-study-workflow-')
    );
    FileStore.initialize({ data: { location: temporaryDirectory } });
  });

  beforeEach(() => {
    ipcMain.removeAllListeners();
    renderer.removeAllListeners();
    StudyRepository.clear();
    ConfigRepository.create(config);
    registerIpcChannels(
      { webContents: sender } as Electron.BrowserWindow,
      'app://index.html'
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(() => {
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  });

  it('creates a study, processes a group, and reads the saved respondent samples', async () => {
    const studyName = 'Study happy path';
    const groupName = 'Control';
    await createStudy(studyName);

    const responses = await createGroup(studyName, groupName, [
      { path: writeCsv('participant-a.csv') },
    ]);

    expect(responses.at(-1)).toMatchObject({
      state: State.Done,
      progress: 1,
    });
    const group = StudyRepository.readOne({
      name: studyName,
      group: groupName,
    }) as IGroup;
    expect(group.respondents.map(({ name }) => name)).toEqual([
      'participant-a',
    ]);

    const readResponses = await sendRequest(ChannelNames.STUDY, {
      method: 'readOne',
      query: {
        name: studyName,
        group: groupName,
        respondent: 'participant-a',
        select: 'respondent',
      },
    });
    const respondent = readResponses.at(-1)?.result as IPupillometryResult;

    expect(respondent.segments.some(({ samples }) => samples.length > 0)).toBe(
      true
    );
  });

  it('adds a respondent to an existing group and persists the new result', async () => {
    const studyName = 'Study respondent happy path';
    const groupName = 'Control';
    await createStudy(studyName);
    await createGroup(studyName, groupName, [
      { path: writeCsv('first-participant.csv') },
    ]);

    const responses = await sendRequest(ChannelNames.STUDY, {
      method: 'create',
      query: {
        name: studyName,
        group: groupName,
        select: 'respondent',
        form: {
          files: [{ path: writeCsv('second-participant.csv') }],
          config,
        },
      },
    });

    expect(responses.at(-1)).toMatchObject({
      state: State.Done,
      progress: 1,
    });
    const group = StudyRepository.readOne({
      name: studyName,
      group: groupName,
    }) as IGroup;
    expect(group.respondents.map(({ name }) => name).sort()).toEqual([
      'first-participant',
      'second-participant',
    ]);
    expect(
      fs.existsSync(
        FileStore.getFilePath(studyName, groupName, 'second-participant')
      )
    ).toBe(true);
  });

  it('creates and reads back a saved configuration through the config channel', async () => {
    const savedConfig = { ...config, name: 'Saved integration config' };
    const created = await sendRequest(ChannelNames.CONFIG, {
      method: 'create',
      query: { form: savedConfig },
    } as IConfigRequest);
    const read = await sendRequest(ChannelNames.CONFIG, {
      method: 'readOne',
      query: { name: savedConfig.name },
    } as IConfigRequest);

    expect(created.at(-1)).toMatchObject({
      state: State.Done,
      result: savedConfig,
    });
    expect(read.at(-1)).toMatchObject({
      state: State.Done,
      result: savedConfig,
    });

    const reservedConfig = await sendRequest(ChannelNames.CONFIG, {
      method: 'create',
      query: { form: configBase },
    } as IConfigRequest);
    expect(reservedConfig.at(-1)).toMatchObject({
      state: State.Error,
      error: `${configBase.name} is reserved`,
    });
  });

  it('updates segment validity and exports the persisted samples', async () => {
    const studyName = 'Study export workflow';
    const groupName = 'Control';
    await createStudy(studyName);
    await createGroup(studyName, groupName, [
      { path: writeCsv('export-participant.csv') },
    ]);

    const updateResponses = await sendRequest(ChannelNames.STUDY, {
      method: 'updateOne',
      query: {
        name: studyName,
        group: groupName,
        respondent: 'export-participant',
        update: { segmentName: 'Scene A', validity: 'Invalid' },
      },
    });
    expect(updateResponses.at(-1)?.state).toBe(State.Done);
    const updatedRespondent = StudyRepository.readOne({
      name: studyName,
      group: groupName,
      respondent: 'export-participant',
    }) as IPupillometryResult;
    expect(
      updatedRespondent.segments.find(({ name }) => name === 'Scene A')
        ?.classification
    ).toBe('Invalid');

    const study = StudyRepository.readOne({ name: studyName }) as IStudy;
    const channel = new PupillometryChannel({} as Electron.BrowserWindow);
    await channel.handle(mainEvent, {
      method: 'export-samples',
      query: { export: { study } },
    });
    await channel.handle(mainEvent, {
      method: 'export',
      query: {
        export: {
          study,
          taskGroups: { [groupName]: [] },
        },
      },
    });

    const sampleExportPath = path.join(
      temporaryDirectory,
      studyName,
      '_samples',
      groupName,
      'export-participant.xlsx'
    );
    expect(fs.existsSync(sampleExportPath)).toBe(true);
    const sampleWorkbook = new ExcelJS.Workbook();
    await sampleWorkbook.xlsx.readFile(sampleExportPath);
    expect(sampleWorkbook.getWorksheet('Preprocessed Samples')).toBeDefined();

    const metricExportDirectory = path.join(
      temporaryDirectory,
      studyName,
      '_export'
    );
    const metricFiles = fs
      .readdirSync(metricExportDirectory)
      .filter((fileName) => fileName.endsWith('.xlsx'));
    expect(metricFiles).toHaveLength(1);
    const metricWorkbook = new ExcelJS.Workbook();
    await metricWorkbook.xlsx.readFile(
      path.join(metricExportDirectory, metricFiles[0])
    );
    expect(metricWorkbook.getWorksheet('Pupil01')).toBeDefined();

    const errorResponses = await sendRequest(ChannelNames.PUPILLOMETRY, {
      method: 'export',
      query: { export: { study } },
    });
    expect(errorResponses.at(-1)).toMatchObject({
      state: State.Error,
      error: 'No task groups',
    });
  });

  it('reports an export failure when the destination cannot be written', async () => {
    const studyName = 'Study failed export';
    const groupName = 'Control';
    await createStudy(studyName);
    await createGroup(studyName, groupName, [
      { path: writeCsv('export-participant.csv') },
    ]);

    fs.writeFileSync(
      path.join(temporaryDirectory, studyName, '_export'),
      'not a directory'
    );
    const study = StudyRepository.readOne({ name: studyName }) as IStudy;
    const responses = await sendRequest(ChannelNames.PUPILLOMETRY, {
      method: 'export',
      query: {
        export: { study, taskGroups: { [groupName]: [] } },
      },
    });

    expect(responses.at(-1)).toMatchObject({
      state: State.Error,
      error: expect.any(String),
    });
    expect(responses.at(-1)?.error).not.toBe('');
  });

  it('rolls back a newly created group and its saved files after a partial import failure', async () => {
    const studyName = 'Study failed group import';
    const groupName = 'Partial group';
    await createStudy(studyName);

    const responses = await createGroup(studyName, groupName, [
      { path: writeCsv('saved-before-error.csv') },
      { path: path.join(temporaryDirectory, 'missing-file.csv') },
    ]);

    expect(responses.at(-1)).toMatchObject({
      state: State.Error,
      error: expect.stringContaining('File not found'),
    });
    expect(
      StudyRepository.readAll({ name: studyName, select: 'group' })
    ).toEqual([]);
    expect(
      fs.existsSync(path.join(temporaryDirectory, studyName, groupName))
    ).toBe(false);
  });

  it('reports rollback failures while still removing group metadata', async () => {
    const studyName = 'Study failed rollback';
    const groupName = 'Partial group';
    await createStudy(studyName);
    vi.spyOn(FileStore, 'removeGroup').mockImplementation(() => {
      throw new Error('Unable to remove group files');
    });

    const responses = await createGroup(studyName, groupName, [
      { path: writeCsv('saved-before-rollback-error.csv') },
      { path: path.join(temporaryDirectory, 'missing-file.csv') },
    ]);

    expect(responses.at(-1)).toMatchObject({
      state: State.Error,
      error: expect.stringContaining(
        'Rollback failed: Unable to remove group files'
      ),
    });
    expect(
      StudyRepository.readAll({ name: studyName, select: 'group' })
    ).toEqual([]);
    expect(
      fs.existsSync(path.join(temporaryDirectory, studyName, groupName))
    ).toBe(true);
  });

  it('keeps existing group data and removes partial additions after respondent import failure', async () => {
    const studyName = 'Study failed respondent import';
    const groupName = 'Control';
    await createStudy(studyName);
    await createGroup(studyName, groupName, [
      { path: writeCsv('existing-participant.csv') },
    ]);

    const failedImport = await sendRequest(ChannelNames.STUDY, {
      method: 'create',
      query: {
        name: studyName,
        group: groupName,
        select: 'respondent',
        form: {
          files: [
            { path: writeCsv('new-participant.csv') },
            { path: path.join(temporaryDirectory, 'missing-file.csv') },
          ],
          config,
        },
      },
    });

    expect(failedImport.at(-1)?.state).toBe(State.Error);
    const group = StudyRepository.readOne({
      name: studyName,
      group: groupName,
    }) as IGroup;
    expect(group.respondents.map(({ name }) => name)).toEqual([
      'existing-participant',
    ]);
    expect(
      fs.existsSync(
        FileStore.getFilePath(studyName, groupName, 'existing-participant')
      )
    ).toBe(true);
    expect(
      fs.existsSync(
        FileStore.getFilePath(studyName, groupName, 'new-participant')
      )
    ).toBe(false);

    const duplicateImport = await sendRequest(ChannelNames.STUDY, {
      method: 'create',
      query: {
        name: studyName,
        group: groupName,
        select: 'respondent',
        form: {
          files: [{ path: writeCsv('existing-participant.csv') }],
          config,
        },
      },
    });

    expect(duplicateImport.at(-1)?.state).toBe(State.Error);
    expect(
      fs.existsSync(
        FileStore.getFilePath(studyName, groupName, 'existing-participant')
      )
    ).toBe(true);
    expect(group.respondents).toHaveLength(1);
  });

  it('rolls back files and metadata when the final respondent write fails', async () => {
    const studyName = 'Study failed metadata write';
    const groupName = 'Control';
    await createStudy(studyName);
    await createGroup(studyName, groupName, [
      { path: writeCsv('existing-participant.csv') },
    ]);

    const create = StudyRepository.create.bind(StudyRepository);
    vi.spyOn(StudyRepository, 'create').mockImplementation((query) => {
      const result = create(query);
      if (query.select === 'respondent') {
        throw new Error('Metadata write failed after update');
      }
      return result;
    });

    const failedImport = await sendRequest(ChannelNames.STUDY, {
      method: 'create',
      query: {
        name: studyName,
        group: groupName,
        select: 'respondent',
        form: {
          files: [{ path: writeCsv('new-participant.csv') }],
          config,
        },
      },
    });

    expect(failedImport.at(-1)).toMatchObject({
      state: State.Error,
      error: 'Metadata write failed after update',
    });
    const group = StudyRepository.readOne({
      name: studyName,
      group: groupName,
    }) as IGroup;
    expect(group.respondents.map(({ name }) => name)).toEqual([
      'existing-participant',
    ]);
    expect(
      fs.existsSync(
        FileStore.getFilePath(studyName, groupName, 'existing-participant')
      )
    ).toBe(true);
    expect(
      fs.existsSync(
        FileStore.getFilePath(studyName, groupName, 'new-participant')
      )
    ).toBe(false);
  });

  it('rejects a group without files before adding its metadata', async () => {
    const studyName = 'Study empty import';
    await createStudy(studyName);

    const responses = await createGroup(studyName, 'Empty group', []);

    expect(responses.at(-1)).toMatchObject({
      state: State.Error,
      error: 'Selected zero files',
    });
    expect(
      StudyRepository.readAll({ name: studyName, select: 'group' })
    ).toEqual([]);
  });
});
