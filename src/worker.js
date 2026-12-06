// Cloudflare Workers entry: `npx wrangler deploy`. Secrets: BEDROCK_API_KEY, ATOM_PASSCODE.

import { configFromEnv } from './config.js';
import { createApp } from './app.js';

let app; // built once per Worker isolate, so the rate limiter keeps its counts

export default {
  async fetch(request, env) {
    app ??= createApp(configFromEnv(env));
    const ip = request.headers.get('cf-connecting-ip') || 'unknown';
    return app.fetch(request, { ip });
  },
};
