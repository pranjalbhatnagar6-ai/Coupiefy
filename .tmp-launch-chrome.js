// Launch Chrome with remote debugging on :9222 using a fresh temp profile.
// Then connect over CDP via WebSocket and drive the app.
const { spawn } = require('node:child_process');
const path = require('node:path');
const os = require('node:os');

const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const profile = path.join(os.tmpdir(), `coupiefy-chrome-${Date.now()}`);

const args = [
  '--remote-debugging-port=9222',
  `--user-data-dir=${profile}`,
  '--no-first-run',
  '--no-default-browser-check',
];

const child = spawn(chrome, args, { detached: true, stdio: 'ignore' });
child.unref();
console.log(JSON.stringify({ ok: true, pid: child.pid, profile }));
