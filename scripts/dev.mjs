#!/usr/bin/env node
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';

const candidates = [3000, 3001, 3002, 3003, 3004, 3005];

function checkPort(port) {
  return new Promise((resolve) => {
    const srv = createServer();
    srv.once('error', () => resolve(false));
    srv.once('listening', () => {
      srv.close(() => resolve(true));
    });
    srv.listen(port, '127.0.0.1');
  });
}

async function findPort() {
  for (const p of candidates) {
    // If server can bind temporarily, it's free
    const free = await checkPort(p);
    if (free) return p;
  }
  return 3000;
}

(async () => {
  const port = await findPort();
  console.log(`[dev] starting Next.js on :${port}`);
  const cmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const child = spawn(cmd, ['next', 'dev', '-p', String(port)], {
    stdio: 'inherit',
    env: process.env,
  });
  child.on('exit', (code) => process.exit(code ?? 0));
})();

