import type {
  Channel,
  IpcResponseMessage,
  ResponseChannel,
} from '../ipc/interfaces';
import type { IIpcRendererApi, IpcRequestByChannel } from '../ipc/types';

function isValidResponseChannel(
  responseChannel: string,
  requestChannel: Channel
): responseChannel is ResponseChannel {
  const responsePrefix = `${requestChannel}_response`;
  if (responseChannel === responsePrefix) return true;

  const timestampPrefix = `${responsePrefix}_`;
  return (
    responseChannel.startsWith(timestampPrefix) &&
    /^\d+$/.test(responseChannel.slice(timestampPrefix.length))
  );
}

export default class IpcService {
  private static ipcRenderer?: IIpcRendererApi;

  private constructor() {
    //
  }

  static send<C extends Channel>(
    channel: C,
    request: IpcRequestByChannel[C]
  ): ResponseChannel {
    // If the ipcRenderer is not available try to initialize it
    if (!IpcService.ipcRenderer) {
      IpcService.initializeIpcRenderer();
    }
    const responseChannel =
      request.responseChannel ?? `${channel}_response_${Date.now()}`;
    if (!isValidResponseChannel(responseChannel, channel)) {
      throw new Error('Invalid IPC response channel');
    }
    request.responseChannel = responseChannel;
    const { ipcRenderer } = IpcService;
    if (!ipcRenderer) {
      throw new Error('No ipcRenderer connected');
    }
    ipcRenderer.send(channel, request);
    // This method returns a promise which will be resolved when the response has arrived.
    return responseChannel;
  }

  static receive<T extends IpcResponseMessage>(
    channel: ResponseChannel
  ): Promise<T> {
    const { ipcRenderer, initializeIpcRenderer } = IpcService;
    if (!ipcRenderer) {
      initializeIpcRenderer();
    }
    if (!ipcRenderer) {
      throw new Error('No ipcRenderer connected');
    }
    return new Promise((resolve) => {
      ipcRenderer.once(channel, (response) => resolve(response as T));
    });
  }

  static on<T extends IpcResponseMessage>(
    channel: ResponseChannel,
    listener: (response: T) => void
  ) {
    const { ipcRenderer, initializeIpcRenderer } = IpcService;
    if (!ipcRenderer) {
      initializeIpcRenderer();
    }
    IpcService.ipcRenderer?.on(channel, (response) => {
      listener(response as T);
    });
  }

  static removeAllListeners(channel: ResponseChannel) {
    const { ipcRenderer, initializeIpcRenderer } = IpcService;
    if (!ipcRenderer) {
      initializeIpcRenderer();
    }
    IpcService.ipcRenderer?.removeAllListeners(channel);
  }

  private static initializeIpcRenderer() {
    if (typeof window === 'undefined') {
      throw new Error(`Unable to require renderer process`);
    }
    IpcService.ipcRenderer = window.api.ipcRenderer;
  }
}
