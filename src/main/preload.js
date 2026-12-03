const { contextBridge, ipcRenderer, webUtils } = require('electron');

const objValidChannels = [
  'study',
  'config',
  'pupillometry',
  'session',
  'shell',
];

/** @param {string} channel */
const isValidResponseChannel = (channel) =>
  objValidChannels.some((validChannel) => {
    const responsePrefix = `${validChannel}_response`;
    if (channel === responsePrefix) {
      return true;
    }

    const timestampPrefix = `${responsePrefix}_`;
    return (
      channel.startsWith(timestampPrefix) &&
      /^\d+$/.test(channel.slice(timestampPrefix.length))
    );
  });

/** @type {{ getPathForFile: (file: File) => string; ipcRenderer: import('../ipc/types').IIpcRendererApi }} */
const api = {
  getPathForFile(file) {
    return webUtils.getPathForFile(file);
  },
  ipcRenderer: {
    send(channel, value) {
      if (objValidChannels.includes(channel)) {
        // Deliberately strip event as it includes `sender`
        ipcRenderer.send(channel, value);
      } else {
        throw new Error('Trying to use invalid channel');
      }
    },

    on(channel, func) {
      if (objValidChannels.includes(channel) || isValidResponseChannel(channel)) {
        ipcRenderer.on(channel, (event, ...args) => func(event, args[0]));
      } else {
        throw new Error('Trying to use invalid channel');
      }
    },
    once(channel, func) {
      if (objValidChannels.includes(channel) || isValidResponseChannel(channel)) {
        ipcRenderer.once(channel, (event, ...args) => func(event, args[0]));
      } else {
        throw new Error('Trying to use invalid channel');
      }
    },
    removeAllListeners(channel) {
      if (objValidChannels.includes(channel) || isValidResponseChannel(channel)) {
        ipcRenderer.removeAllListeners(channel);
      } else {
        throw new Error('Trying to use invalid channel');
      }
    },
    removeEventListener(channel, listener) {
      if (objValidChannels.includes(channel) || isValidResponseChannel(channel)) {
        ipcRenderer.removeListener(channel, listener);
      } else {
        throw new Error('Trying to use invalid channel');
      }
    },
  },
};

contextBridge.exposeInMainWorld('api', api);
