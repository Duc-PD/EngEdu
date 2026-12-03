// API requests are intercepted by the browser tests.
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const root = path.resolve('.expo/test-web');
execFileSync(
  process.execPath,
  [
    'node_modules/expo/bin/cli',
    'export',
    '--platform',
    'web',
    '--output-dir',
    root,
    '--max-workers',
    '2',
  ],
  {
    env: { ...process.env, EXPO_OFFLINE: '1' },
    stdio: 'inherit',
  },
);
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
};
http
  .createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    if (url.pathname === '/engedu-api/v1/auth/session') {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(
        JSON.stringify({
          user: { id: 'test-student', email: 'student@example.test' },
          ready: true,
          project: '123456',
        }),
      );
      return;
    }
    const file = path.resolve(
      root,
      '.' + decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname),
    );
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
    fs.createReadStream(file).pipe(res);
  })
  .listen(8098, '127.0.0.1');
