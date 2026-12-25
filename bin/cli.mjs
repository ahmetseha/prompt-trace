#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const args = process.argv.slice(2);
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

if (args.includes('--version') || args.includes('-v')) {
  console.log(version);
  process.exit(0);
}
if (args.includes('--help') || args.includes('-h')) {
  console.log([
    'PromptTrace ' + version,
    'Usage: prompttrace [scan] [options]',
    '  scan        Import available histories and exit',
    '  --port N    Start looking for a free loopback port at N (default 3001)',
    '  --no-open   Skip browser launch',
    '  --no-scan   Disable startup and background scans',
    '  --no-cache  Reprocess unchanged sources',
  ].join('\n'));
  process.exit(0);
}

async function main() {
  const port = args.includes('--port') ? Number(args[args.indexOf('--port') + 1]) : 3001;
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Expected --port 1-65535');
  const scanOnly = args[0] === 'scan';
  const autoScan = !args.includes('--no-scan');
  const appDir = join(homedir(), '.prompttrace');
  mkdirSync(appDir, { recursive: true });
  process.chdir(appDir);
  process.env.NODE_ENV = 'production';
  process.env.PROMPTTRACE_AUTO_SCAN = autoScan ? '1' : '0';
  const { startServer, scanAll } = createRequire(import.meta.url)('../server-dist/index.cjs');
  console.log('PromptTrace ' + version);
  if (scanOnly || autoScan) {
    try {
      const result = await scanAll(args.includes('--no-cache'));
      console.log(result.message);
      if (result.errors.length) {
        console.error(result.errors.join('\n'));
        if (scanOnly) process.exitCode = 1;
      }
    } catch (error) {
      if (scanOnly) throw error;
      console.error('Scan failed:', error.message);
    }
  }
  if (scanOnly) return;

  const server = await startServer(port, true);
  const url = 'http://127.0.0.1:' + server.address().port;
  console.log('Dashboard ready at ' + url);
  if (!args.includes('--no-open')) {
    const command = process.platform === 'win32' ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
    const browser = spawn(command, [url], { stdio: 'ignore', windowsHide: true });
    browser.on('error', () => console.warn('Open ' + url + ' in your browser.'));
    browser.unref();
  }
}

main().catch(error => {
  console.error('PromptTrace:', error.message);
  process.exitCode = 1;
});
