const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
const existing = config.resolver.blockList;

// SDK 58's development env context matches every root .env* file, but its
// transformer only understands standard Expo env filenames. Keep backend
// secrets and example files out of the graph (and development error overlays).
config.resolver.blockList = [
  ...(Array.isArray(existing) ? existing : existing ? [existing] : []),
  /[/\\]\.env\.(?:ai|client)(?:\.|$)/,
];

module.exports = config;
