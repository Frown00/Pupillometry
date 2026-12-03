import { IpcMainEvent, ipcMain } from 'electron';
import FileStore from '../../main/store/FileStore';
import ConfigRepository from '../../main/store/repository/ConfigRepository';
import StudyRepository, {
  IFile,
  IStudyQuery,
} from '../../main/store/repository/StudyRepository';
import { ChannelNames, IpcChannel, IpcRequest, State } from '../interfaces';
import type { IpcResponseResult } from '../interfaces';
import {
  IPupillometryRequest,
  IPupillometryResponse,
} from './PupillometryChannel';

export interface IStudyRequest extends IpcRequest {
  method:
    | 'create'
    | 'readOne'
    | 'readAll'
    | 'deleteOne'
    | 'updateOne'
    | 'clear';
  query: IStudyQuery;
}

export interface IStudyResponse<
  T extends IpcResponseResult = IpcResponseResult
> {
  state: State;
  progress: number;
  result: T | null;
  error?: string;
}

export default class StudyChannel implements IpcChannel {
  private name = ChannelNames.STUDY;

  getName(): string {
    return this.name;
  }

  // eslint-disable-next-line class-methods-use-this
  private emitProcess(
    event: IpcMainEvent,
    params: { responseChannel: string; files: IFile[]; config: IConfig }
  ) {
    const { files, config, responseChannel } = params;
    const processRequest: IPupillometryRequest = {
      method: 'process',
      query: {
        form: {
          config,
          files,
        },
      },
      responseChannel,
      internal: true,
    };

    ipcMain.emit(ChannelNames.PUPILLOMETRY, event, processRequest);
  }

  // eslint-disable-next-line class-methods-use-this
  private listenProcess(
    event: IpcMainEvent,
    params: {
      responseChannel: string;
      files: IFile[];
      dataPath: string;
      config: IConfig;
      groupName: string;
      studyName: string;
      createdGroup: boolean;
    }
  ) {
    const {
      files,
      responseChannel,
      dataPath,
      groupName,
      config,
      studyName,
      createdGroup,
    } = params;
    let doneCounter = 0;
    let finished = false;
    let failed = false;
    let metadataWriteStarted = false;
    let progressQueue = Promise.resolve();
    const pendingSaves: Promise<void>[] = [];
    const saveErrors: string[] = [];
    const savedRespondents: string[] = [];
    let respondentsToRollback: string[] = [];

    const removeListener = () =>
      ipcMain.removeListener(responseChannel, onProcessResponse);

    const rollback = async (response: IPupillometryResponse) => {
      await Promise.all(pendingSaves);
      const rollbackErrors: string[] = [];

      if (createdGroup) {
        try {
          FileStore.removeGroup(studyName, groupName);
        } catch (err) {
          rollbackErrors.push(
            err instanceof Error ? err.message : String(err)
          );
        }
        try {
          StudyRepository.deleteOne({ name: studyName, group: groupName });
        } catch (err) {
          rollbackErrors.push(
            err instanceof Error ? err.message : String(err)
          );
        }
      } else {
        for (const respondent of savedRespondents) {
          try {
            FileStore.removeRespondent(studyName, groupName, respondent);
          } catch (err) {
            rollbackErrors.push(
              err instanceof Error ? err.message : String(err)
            );
          }
        }
        if (metadataWriteStarted) {
          for (const respondent of respondentsToRollback) {
            try {
              StudyRepository.deleteOne({
                name: studyName,
                group: groupName,
                respondent,
              });
            } catch (err) {
              rollbackErrors.push(
                err instanceof Error ? err.message : String(err)
              );
            }
          }
        }
      }

      const error =
        rollbackErrors.length > 0
          ? `${response.error ?? 'Import failed'}. Rollback failed: ${rollbackErrors.join('; ')}`
          : response.error;
      const saveError =
        saveErrors.length > 0 ? ` File save failed: ${saveErrors.join('; ')}` : '';
      try {
        event.sender.send(responseChannel, {
          ...response,
          error: `${error ?? 'Import failed'}${saveError}`,
        });
      } finally {
        removeListener();
      }
    };

    const fail = (response: IPupillometryResponse) => {
      if (finished) return;
      finished = true;
      failed = true;
      void rollback(response);
    };

    const onProcessResponse = (_: IpcMainEvent, res: IPupillometryResponse) => {
      if (res.state === State.Error) {
        fail(res);
        return;
      }
      if (res.state === State.Loading) {
        doneCounter += 1;
        const result = res.result[0];
        if (!result) {
          fail({
            ...res,
            state: State.Error,
            error: 'Processing returned no respondent data',
          });
          return;
        }
        const progress = doneCounter / files.length;
        const save = FileStore.saveFile(result, dataPath);
        result.dataPath = FileStore.getFilePath(
          studyName,
          groupName,
          result.name
        );
        const saveTask = progressQueue.then(async () => {
          try {
            const filePath = await save;
            savedRespondents.push(result.name);
            result.dataPath = filePath;
            if (failed || saveErrors.length > 0) return undefined;
            res.progress = progress;
            event.sender.send(responseChannel, res);
            return undefined;
          } catch (err) {
            saveErrors.push(err instanceof Error ? err.message : String(err));
            return undefined;
          }
        });
        progressQueue = saveTask;
        pendingSaves.push(saveTask);
        return;
      }
      if (finished) return;
      finished = true;
      respondentsToRollback = res.result.map((respondent) => respondent.name);
      void pendingSaves
        .reduce(
          (pending, save) => pending.then(() => save),
          Promise.resolve()
        )
        .then(() => {
          if (saveErrors.length > 0) {
            throw new Error('One or more respondent files could not be saved');
          }
          metadataWriteStarted = true;
          StudyRepository.create({
            name: studyName,
            group: groupName,
            select: 'respondent',
            results: res.result,
            form: {
              config,
            },
          });
          const result = StudyRepository.readOne({
            name: studyName,
            group: groupName,
          }) as IGroup | null;
          if (!result) {
            throw new Error('Cannot read the imported group after saving');
          }
          event.sender.send(responseChannel, {
            result,
            state: State.Done,
            progress: 1,
          });
          removeListener();
          return undefined;
        })
        .catch((err: unknown) => {
          const errorMessage =
            err instanceof Error ? err.message : String(err);
          void rollback({
            ...res,
            state: State.Error,
            result: [],
            error: errorMessage,
          });
        });
    };

    ipcMain.on(responseChannel, onProcessResponse);
  }

  handle(event: IpcMainEvent, request: IStudyRequest): void {
    try {
      this.handleRequest(event, request);
    } catch (err) {
      if (request.responseChannel) {
        const errorMessage =
          err instanceof Error
            ? err.message
            : 'Cannot complete the study operation';
        event.sender.send(request.responseChannel, {
          state: State.Error,
          progress: 0,
          result: null,
          error: errorMessage,
        });
      }
    }
  }

  private handleRequest(event: IpcMainEvent, request: IStudyRequest): void {
    if (!request.responseChannel) {
      request.responseChannel = `${this.getName()}_response`;
    }
    const response: IStudyResponse = {
      progress: 0,
      state: State.Loading,
      result: null,
    };
    event.sender.send(request.responseChannel, { ...response });
    // Process
    const { query, method } = request;
    if (method === 'create') {
      const config = ConfigRepository.readOne(query.form?.config?.name);
      query.form = {
        ...query.form,
        config,
      };
      if (query.select === 'study') {
        // create study
        StudyRepository.create(query);
      }
      if (query.select === 'group') {
        // create group
        if (!query.name)
          throw new Error('Group must be assigned to some study');
        const files = query.form?.files;
        if (!files?.length) throw new Error('Selected zero files');
        const newGroup = <IGroup>StudyRepository.create(query);
        let dataPath: string;
        try {
          dataPath = FileStore.getDataFolder(query.name, newGroup.name);
        } catch (err) {
          const rollbackErrors: string[] = [];
          try {
            FileStore.removeGroup(query.name, newGroup.name);
          } catch (rollbackError) {
            rollbackErrors.push(
              rollbackError instanceof Error
                ? rollbackError.message
                : String(rollbackError)
            );
          }
          try {
            StudyRepository.deleteOne({
              name: query.name,
              group: newGroup.name,
            });
          } catch (rollbackError) {
            rollbackErrors.push(
              rollbackError instanceof Error
                ? rollbackError.message
                : String(rollbackError)
            );
          }
          if (rollbackErrors.length > 0) {
            const errorMessage =
              err instanceof Error ? err.message : String(err);
            throw new Error(
              `${errorMessage}. Rollback failed: ${rollbackErrors.join('; ')}`
            );
          }
          throw err;
        }
        this.listenProcess(event, {
          responseChannel: request.responseChannel,
          files,
          dataPath,
          config,
          groupName: newGroup.name,
          createdGroup: true,
          studyName: query.name,
        });
        this.emitProcess(event, {
          responseChannel: request.responseChannel,
          files,
          config,
        });
        return;
      }
      if (query.select === 'respondent') {
        const files = query.form?.files;
        if (!files?.length) throw new Error('Selected zero files');
        if (!query.name) throw new Error('No study name');
        if (!query.group) throw new Error('No group name');
        const group = <IGroup>StudyRepository.readOne(query);
        if (!group) throw new Error('No group');
        const dataPath = FileStore.getDataFolder(query.name, query.group);
        this.listenProcess(event, {
          responseChannel: request.responseChannel,
          files,
          dataPath,
          config,
          groupName: group.name,
          createdGroup: false,
          studyName: query.name,
        });
        this.emitProcess(event, {
          responseChannel: request.responseChannel,
          files,
          config,
        });
        return;
      }
    }
    if (method === 'readOne') {
      response.result = StudyRepository.readOne(query);
      if (query.select === 'respondent') {
        if (!query.name) throw new Error('To read respondent pass study name');
        if (!query.group) throw new Error('To read respondent pass group name');
        if (!query.respondent)
          throw new Error('To read respondent pass respondent name');
        const result = <IPupillometryResult>response.result;
        const dataPath = FileStore.getFilePath(
          query.name,
          query.group,
          query.respondent
        );
        const data = <IPupillometryResult>FileStore.readFile(dataPath);
        result.segments.map((s) => {
          s.samples =
            data.segments.find((s2) => s2.name === s.name)?.samples ?? [];
          s.smoothed =
            data.segments.find((s2) => s2.name === s.name)?.smoothed ?? [];
          return s;
        });
        response.result = result;
      }
    }
    if (method === 'readAll') response.result = StudyRepository.readAll(query);
    if (method === 'deleteOne') {
      if (!query.name) return;
      if (query.select === 'study') {
        FileStore.removeStudy(query.name);
      }
      if (query.select === 'group') {
        if (!query.group) return;
        FileStore.removeGroup(query.name, query.group);
      }
      if (query.select === 'respondent') {
        if (!query.group) return;
        if (!query.respondent) return;
        FileStore.removeRespondent(query.name, query.group, query.respondent);
      }
      response.result = StudyRepository.deleteOne(query);
    }
    if (method === 'clear') {
      response.result = StudyRepository.clear();
      FileStore.removeAll();
    }
    if (method === 'updateOne') {
      const result = <IPupillometryResult>StudyRepository.updateOne(query);
      response.result = result;
    }
    response.progress = 1;
    response.state = State.Done;
    event.sender.send(request.responseChannel, response);
  }
}
