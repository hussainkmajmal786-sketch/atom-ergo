// Runs Atom on Node 20+: `npm start` (reads .env if present).

import http from 'node:http';
import { realpathSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { configFromEnv } from './config.js';
import { createApp } from './app.js';

export function startServer(config, { port = 8787, host = '127.0.0.1', backend } = {}) {
  const app = createApp(config, backend ? { backend } : undefined);

  const server = http.createServer(async (req, res) => {
    const abort = new AbortController();
    res.on('close', () => abort.abort());

    const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
    const request = new Request(`http://${req.headers.host || 'localhost'}${req.url}`, {
      method: req.method,
      headers: req.headers,
      body: hasBody ? Readable.toWeb(req) : undefined,
      duplex: hasBody ? 'half' : undefined,
      signal: abort.signal,
    });
    const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    const ip = (process.env.ATOM_TRUST_PROXY === '1' && forwarded) || req.socket.remoteAddress || 'unknown';

    try {
      const response = await app.fetch(request, { ip });
      res.writeHead(response.status, Object.fromEntries(response.headers));
      if (!response.body) return res.end();
      for await (const chunk of response.body) {
        if (abort.signal.aborted) break;
        res.write(chunk);
      }
      res.end();
    } catch (err) {
      if (abort.signal.aborted) return;
      console.error(err);
      if (!res.headersSent) res.writeHead(500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'Server error.' }));
    }
  });

  return new Promise((resolve) => server.listen(port, host, () => resolve(server)));
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href;
if (isMain) {
  const config = configFromEnv(process.env);
  const port = Number(process.env.PORT) || 8787;
  const host = process.env.HOST || '127.0.0.1';
  const server = await startServer(config, { port, host });
  const { port: actual } = server.address();
  console.log(`Atom is running at http://${host === '0.0.0.0' ? 'localhost' : host}:${actual}`);
  console.log(
    config.backend === 'mock'
      ? 'Mode: mock (no AWS calls). Put BEDROCK_API_KEY in .env to use Amazon Ergo.'
      : `Mode: Amazon Ergo (${config.modelId}) via ${config.region}`,
  );
  if (!config.passcode && host !== '127.0.0.1') console.warn('Warning: ATOM_PASSCODE is not set, so anyone who can reach this server can spend your AWS credit.');
}
