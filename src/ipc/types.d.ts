import type {
  Channel,
  IpcRequest,
  IpcResponseMessage,
  ResponseChannel,
} from './interfaces';

export interface IpcRequestByChannel {
  study: IpcRequest & {
    method:
      | 'create'
      | 'readOne'
      | 'readAll'
      | 'deleteOne'
      | 'updateOne'
      | 'clear';
    query: object;
  };
  config: IpcRequest & {
    method: 'create' | 'readOne' | 'readAll' | 'deleteOne' | 'deleteMany';
    query: object;
  };
  pupillometry: IpcRequest & {
    method: 'test' | 'process' | 'export' | 'export-samples';
    query: object;
    internal?: boolean;
  };
  shell: IpcRequest & {
    method: 'open';
    options?: { href?: string };
  };
}

export interface IIpcRendererApi {
  send<C extends Channel>(channel: C, value: IpcRequestByChannel[C]): void;
  on(
    channel: ResponseChannel,
    listener: (response: IpcResponseMessage) => void
  ): void;
  once(
    channel: ResponseChannel,
    listener: (response: IpcResponseMessage) => void
  ): void;
  removeAllListeners(channel: ResponseChannel): void;
}

declare global {
  interface Window {
    api: {
      getPathForFile(file: File): string;
      ipcRenderer: IIpcRendererApi;
    };
  }
}
