import { IpcMainEvent } from 'electron';

export interface IpcRequest {
  responseChannel?: string;
  params?: string[];
}

export type IpcResponseResult =
  | IStudy
  | IGroup
  | IPupillometryResult
  | IStudy[]
  | IGroup[]
  | IPupillometryResult[]
  | IConfig
  | IConfigMap
  | string
  | boolean
  | null;

export interface IpcResponseMessage {
  state: State;
  progress: number;
  result: IpcResponseResult;
  error?: string;
}

export interface IpcChannel {
  getName(): string;
  handle(event: IpcMainEvent, request: IpcRequest): void | Promise<void>;
}

export const ChannelNames = {
  STUDY: 'study',
  CONFIG: 'config',
  PUPILLOMETRY: 'pupillometry',
  SHELL: 'shell',
} as const;

export type Channel = (typeof ChannelNames)[keyof typeof ChannelNames];
export type ResponseChannel =
  | `${Channel}_response`
  | `${Channel}_response_${number}`;

export enum State {
  Loading = 'loading',
  Done = 'done',
  Error = 'error',
}
