// The local panel. Listens on this computer only; run with --ac to open the browser.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { append, readError, readEvents } from '../src/log.mjs';
import { buildState } from '../src/state.mjs';
import { toEvent } from '../src/user-event.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 4178);
const url = `http://localhost:${port}`;
const hosts = new Set([`localhost:${port}`, `127.0.0.1:${port}`]);
const FILES = {
  '/': ['index.html', 'text/html'],
  '/app.js': ['app.js', 'text/javascript'],
  '/style.css': ['style.css', 'text/css'],
};

const stateJson = () => JSON.stringify({ ...buildState(readEvents()), error: readError() });

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 20_000) return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function handle(req, res) {
  const send = (status, type, body) => {
    res.writeHead(status, {
      'content-type': `${type}; charset=utf-8`,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'self'",
    });
    res.end(body);
  };
  // Comments reach Claude, so no other web page may read or write them
  const { host, origin } = req.headers;
  if (!hosts.has(host) || (origin && !hosts.has(origin.replace('http://', '')))) {
    return send(403, 'text/plain', '');
  }
  if (req.method === 'GET' && Object.hasOwn(FILES, req.url)) {
    const [file, type] = FILES[req.url];
    return send(200, type, readFileSync(join(here, file)));
  }
  if (req.method === 'GET' && req.url === '/api/state') return send(200, 'application/json', stateJson());
  if (req.method === 'POST' && req.url === '/api/event') {
    if (req.headers['content-type'] !== 'application/json') return send(415, 'text/plain', '');
    const event = toEvent(await readBody(req), buildState(readEvents()));
    if (!event) return send(400, 'text/plain', '');
    append([event]);
    return send(200, 'application/json', stateJson());
  }
  return send(404, 'text/plain', '');
}

function openBrowser() {
  if (!process.argv.includes('--ac')) return;
  const [command, args] = {
    win32: ['cmd', ['/c', 'start', '', url]],
    darwin: ['open', [url]],
  }[process.platform] ?? ['xdg-open', [url]];
  spawn(command, args, { stdio: 'ignore', windowsHide: true }).on('error', () => {});
}

const server = createServer((req, res) => {
  handle(req, res).catch(() => {
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
});
server.on('error', (error) => {
  if (error.code !== 'EADDRINUSE') throw error;
  console.log(`Panel zaten açık: ${url}`);
  openBrowser();
});
server.listen(port, '127.0.0.1', () => {
  console.log(`Karar paneli: ${url} (kapatmak için bu pencereyi kapat)`);
  openBrowser();
});
