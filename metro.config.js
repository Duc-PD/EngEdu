const { getDefaultConfig } = require('expo/metro-config');
const { middleware } = require('./server/ai.cjs');
const { published } = require('./server/published.cjs');

const config = getDefaultConfig(__dirname);
const previous = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (metro, server) => {
  const next = previous ? previous(metro, server) : metro;
  return (req, res, done) =>
    published(req, res, () => middleware(req, res, () => next(req, res, done)));
};
module.exports = config;
