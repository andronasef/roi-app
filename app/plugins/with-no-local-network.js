// expo-dev-launcher adds NSLocalNetworkUsageDescription (Metro discovery on a
// physical device). Store builds don't need it, and dev runs on simulators.
// ponytail: stripped for every build; re-add it if you dev on a real iPhone.
const { withInfoPlist } = require('expo/config-plugins');

module.exports = (config) =>
  withInfoPlist(config, (cfg) => {
    delete cfg.modResults.NSLocalNetworkUsageDescription;
    return cfg;
  });
