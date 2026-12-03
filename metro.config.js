const { getDefaultConfig } = require('expo/metro-config');
const { middleware } = require('./server/ai.cjs');
const { published } = require('./server/published.cjs');

const config = getDefaultConfig(__dirname);
const existingBlockList = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(existingBlockList) ? existingBlockList : [existingBlockList].filter(Boolean)),
  // Generated test bundles on OneDrive can appear as reparse points to Metro's file watcher.
  /[\\/]\.expo[\\/](?:test-web|[^\\/]+-native(?:-[^\\/]+)?)(?:[\\/]|$)/,
  /[\\/]\.engedu-auth[\\/]/,
  /[\\/](?:client_secret_[^\\/]+\.json|\.engedu[^\\/]*\.dpapi|\.env(?:\.[^\\/]+)?)$/,
];
const previous = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (metro, server) => {
  const next = previous ? previous(metro, server) : metro;
  return (req, res, done) =>
    published(req, res, () => middleware(req, res, () => next(req, res, done)));
};
module.exports = config;
