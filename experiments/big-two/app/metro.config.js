// The rules live one folder up in ../engine.js, shared with the web page and the server,
// so Metro has to watch that folder too.
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
const shared = path.resolve(__dirname, "..");
config.watchFolders = [...(config.watchFolders || []), shared];
config.resolver.blockList = [/big-two[\\/]server[\\/].*/, /big-two[\\/]img[\\/].*/];
module.exports = config;
