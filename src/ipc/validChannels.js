const requestChannels = ['study', 'config', 'pupillometry', 'shell'];

/** @param {string} channel */
const isValidRequestChannel = (channel) => requestChannels.includes(channel);

/**
 * @param {string} channel
 * @param {string} [requestChannel]
 * @returns {channel is import('./interfaces').ResponseChannel}
 */
const isValidResponseChannel = (channel, requestChannel) =>
  typeof channel === 'string' &&
  (requestChannel ? [requestChannel] : requestChannels).some((validChannel) => {
    const responsePrefix = `${validChannel}_response`;
    if (channel === responsePrefix) return true;

    const timestampPrefix = `${responsePrefix}_`;
    return (
      channel.startsWith(timestampPrefix) &&
      /^\d+$/.test(channel.slice(timestampPrefix.length))
    );
  });

module.exports = {
  requestChannels,
  isValidRequestChannel,
  isValidResponseChannel,
};
