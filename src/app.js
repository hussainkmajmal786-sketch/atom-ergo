// Atom's HTTP app, written against the standard Fetch API (Request -> Response),
// so the same code runs under Node (src/server.js) and Cloudflare Workers (src/worker.js).

import { costUsd } from './config.js';
import { BackendError } from './backends/sse.js';
import { createBedrockBackend } from './backends/bedrock.js';
import { createMockBackend } from './backends/mock.js';
import { systemPrompt } from './prompt.js';
import { renderPage } from './ui.js';

export function createBackend(config) {
  return config.backend === 'bedrock' ? createBedrockBackend(config) : createMockBackend();
}

export function createApp(config, { backend = createBackend(config), now = () => Date.now() } = {}) {
  const hits = new Map(); // ip -> timestamps in the last minute (per process / per Worker isolate)

  function rateLimited(ip) {
    if (!config.rateLimitPerMin) return false;
    const t = now();
    const recent = (hits.get(ip) || []).filter((x) => t - x < 60_000);
    if (recent.length >= config.rateLimitPerMin) {
      hits.set(ip, recent);
      return true;
    }
    recent.push(t);
    hits.set(ip, recent);
    if (hits.size > 5000) hits.clear();
    return false;
  }

  function authorised(request) {
    if (!config.passcode) return true;
    const given = request.headers.get('x-atom-passcode') || '';
    return timingSafeEqual(given, config.passcode);
  }

  async function chat(request, ip) {
    if (!authorised(request)) return json({ error: 'Passcode needed.' }, 401);
    if (rateLimited(ip)) return json({ error: 'Too many messages. Wait a minute and try again.' }, 429);

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: 'Send JSON: {"messages":[{"role":"user","content":"..."}]}' }, 400);
    }
    const checked = validateMessages(body?.messages, config);
    if (checked.error) return json({ error: checked.error }, checked.status);

    const messages = [{ role: 'system', content: systemPrompt() }, ...checked.messages];
    const events = backend.chat({ messages, signal: request.signal });

    if (body.stream === false) return collect(events);
    return streamSse(events);
  }

  async function collect(events) {
    let reply = '';
    let usage = null;
    try {
      for await (const ev of events) {
        if (ev.type === 'text') reply += ev.text;
        if (ev.type === 'usage') usage = ev.usage;
      }
    } catch (err) {
      return errorJson(err);
    }
    return json({ reply, usage, costUsd: costUsd(usage, config.pricing) });
  }

  function streamSse(events) {
    const enc = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (event, data) => controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        let usage = null;
        try {
          for await (const ev of events) {
            if (ev.type === 'text') send('delta', { text: ev.text });
            else if (ev.type === 'reasoning') send('thinking', {});
            else if (ev.type === 'usage') usage = ev.usage;
          }
          send('done', { usage, costUsd: costUsd(usage, config.pricing) });
        } catch (err) {
          if (err?.name !== 'AbortError') send('error', { message: publicMessage(err) });
        } finally {
          controller.close();
        }
      },
    });
    return new Response(stream, {
      headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', 'x-accel-buffering': 'no' },
    });
  }

  return {
    async fetch(request, { ip = 'unknown' } = {}) {
      const { pathname } = new URL(request.url);
      try {
        if (request.method === 'GET' && pathname === '/') {
          return new Response(renderPage(), {
            headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...securityHeaders },
          });
        }
        if (request.method === 'GET' && pathname === '/health') return json({ ok: true });
        if (request.method === 'GET' && pathname === '/api/config') {
          return json({ name: 'Atom', backend: backend.name, model: backend.model, needsPasscode: Boolean(config.passcode) });
        }
        if (pathname === '/api/chat') {
          if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
          return await chat(request, ip);
        }
        return json({ error: 'Not found.' }, 404);
      } catch (err) {
        return errorJson(err);
      }
    },
  };
}

export function validateMessages(messages, config) {
  if (!Array.isArray(messages) || messages.length === 0) return { error: 'messages must be a non-empty array.', status: 400 };
  const clean = [];
  for (const m of messages) {
    if (!m || !['user', 'assistant'].includes(m.role) || typeof m.content !== 'string') {
      return { error: 'Each message needs role "user" or "assistant" and text content.', status: 400 };
    }
    if (m.content.trim()) clean.push({ role: m.role, content: m.content });
  }
  if (clean.at(-1)?.role !== 'user') return { error: 'The last message must be from the user.', status: 400 };
  const trimmed = clean.slice(-config.maxHistory);
  while (trimmed.length && trimmed[0].role !== 'user') trimmed.shift();
  const chars = trimmed.reduce((n, m) => n + m.content.length, 0);
  if (chars > config.maxInputChars) {
    return { error: `This chat is too long (${chars} characters, limit ${config.maxInputChars}). Start a new chat.`, status: 413 };
  }
  return { messages: trimmed };
}

const securityHeaders = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...securityHeaders },
  });
}

function publicMessage(err) {
  return err instanceof BackendError ? err.message : 'Something went wrong on the server.';
}

function errorJson(err) {
  if (!(err instanceof BackendError)) console.error(err);
  return json({ error: publicMessage(err) }, err instanceof BackendError ? err.status : 500);
}

function timingSafeEqual(a, b) {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}
