const { contextBridge, ipcRenderer, webUtils } = require('electron');
const {
  isValidRequestChannel,
  isValidResponseChannel,
} = require('../ipc/validChannels');

/** @type {{ getPathForFile: (file: File) => string; ipcRenderer: import('../ipc/types').IIpcRendererApi }} */
const api = {
  getPathForFile(file) {
    return webUtils.getPathForFile(file);
  },
  ipcRenderer: {
    send(channel, value) {
      if (isValidRequestChannel(channel)) {
        ipcRenderer.send(channel, value);
      } else {
        throw new Error('Trying to use invalid channel');
      }
    },

    on(channel, func) {
      if (isValidResponseChannel(channel)) {
        ipcRenderer.on(channel, (_event, ...args) => func(args[0]));
      } else {
        throw new Error('Trying to use invalid channel');
      }
    },
    once(channel, func) {
      if (isValidResponseChannel(channel)) {
        ipcRenderer.once(channel, (_event, ...args) => func(args[0]));
      } else {
        throw new Error('Trying to use invalid channel');
      }
    },
    removeAllListeners(channel) {
      if (isValidResponseChannel(channel)) {
        ipcRenderer.removeAllListeners(channel);
      } else {
        throw new Error('Trying to use invalid channel');
      }
    },
  },
};

contextBridge.exposeInMainWorld('api', api);
