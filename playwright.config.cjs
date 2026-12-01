const { defineConfig } = require('@playwright/test');
const fs = require('node:fs');
const edge = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
module.exports = defineConfig({
  testDir: './tests',
  workers: 1,
  timeout: 90000,
  use: {
    baseURL: 'http://127.0.0.1:8098',
    viewport: { width: 1365, height: 900 },
    permissions: ['microphone'],
    launchOptions: {
      executablePath: process.env.ENGEDU_BROWSER || (fs.existsSync(edge) ? edge : undefined),
      args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    },
  },
  webServer: {
    command: 'node tests/serve.cjs',
    url: 'http://127.0.0.1:8098',
    timeout: 160000,
    reuseExistingServer: false,
  },
});
