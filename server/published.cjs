const files = require('../src/data/published-assets.json');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');

// These publisher-hosted documents and recordings are served with a generic text MIME type.
async function published(req, res, next) {
  const prefix = '/engedu-material/';
  if (!req.url.startsWith(prefix)) return next();
  const name = req.url.slice(prefix.length).split('?')[0];
  if (!Object.hasOwn(files, name) || !['GET', 'HEAD'].includes(req.method))
    return res.writeHead(404).end();
  const controller = new AbortController();
  res.on('close', () => controller.abort());
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const headers = req.headers.range ? { Range: req.headers.range } : {};
    const source = await fetch(files[name], {
      method: req.method,
      headers,
      signal: controller.signal,
    });
    if (!source.ok) return res.writeHead(source.status).end();
    const meta = {
      'Content-Type': name.endsWith('-audio') ? 'audio/mpeg' : 'application/pdf',
      'Cache-Control': 'private, max-age=86400',
      'X-Content-Type-Options': 'nosniff',
    };
    for (const key of ['content-range', 'accept-ranges', 'last-modified']) {
      if (source.headers.has(key)) meta[key] = source.headers.get(key);
    }
    if (!source.headers.has('content-encoding') && source.headers.has('content-length'))
      meta['content-length'] = source.headers.get('content-length');
    res.writeHead(source.status, meta);
    if (source.body) await pipeline(Readable.fromWeb(source.body), res);
    else res.end();
  } catch {
    if (!res.headersSent && !res.destroyed) res.writeHead(502).end();
    else if (!res.destroyed) res.destroy();
  } finally {
    clearTimeout(timer);
  }
}
module.exports = { published };
