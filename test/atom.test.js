import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { configFromEnv, costUsd } from '../src/config.js';
import { createApp, validateMessages } from '../src/app.js';
import { createMockBackend } from '../src/backends/mock.js';
import { startServer } from '../src/server.js';

// ---------- a fake Amazon Bedrock (OpenAI-compatible Chat Completions) ----------
const seen = [];
let mode = 'stream';
const fake = http.createServer((req, res) => {
  let raw = '';
  req.on('data', (c) => (raw += c));
  req.on('end', () => {
    seen.push({ url: req.url, auth: req.headers.authorization, body: JSON.parse(raw) });
    if (mode === 'forbidden') {
      res.writeHead(403, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ message: 'User is not authorized to perform bedrock:InvokeModel' }));
    }
    if (mode === 'payment') {
      res.writeHead(400, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ message: 'Model access is denied due to INVALID_PAYMENT_INSTRUMENT' }));
    }
    if (mode === 'json') {
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ choices: [{ message: { content: 'one piece' } }], usage: { prompt_tokens: 10, completion_tokens: 2 } }));
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const chunks = [
      { choices: [{ delta: { role: 'assistant', reasoning_content: 'thinking about it' } }] },
      { choices: [{ delta: { content: 'Namaskaram ' } }] },
      { choices: [{ delta: { content: 'Aju!' } }] },
      { choices: [{ delta: {}, finish_reason: 'stop' }] },
      { choices: [], usage: { prompt_tokens: 1000, completion_tokens: 500, prompt_tokens_details: { cached_tokens: 400 } } },
    ];
    // Split one event across two writes to exercise the SSE parser.
    const text = chunks.map((c) => `data: ${JSON.stringify(c)}\n\n`).join('') + 'data: [DONE]\n\n';
    res.write(text.slice(0, 37));
    setTimeout(() => res.end(text.slice(37)), 5);
  });
});
await new Promise((r) => fake.listen(0, '127.0.0.1', r));
const fakeUrl = `http://127.0.0.1:${fake.address().port}/openai/v1`;
after(() => fake.close());

const bedrockConfig = (extra = {}) =>
  configFromEnv({ BEDROCK_API_KEY: 'test-key-123', BEDROCK_BASE_URL: fakeUrl, ATOM_RATE_LIMIT_PER_MIN: '0', ...extra });

const post = (app, body, headers = {}, ip = '1.1.1.1') =>
  app.fetch(
    new Request('http://x/api/chat', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }),
    { ip },
  );

function readSse(text) {
  return text
    .trim()
    .split('\n\n')
    .map((block) => ({ event: block.match(/^event: (.*)$/m)[1], data: JSON.parse(block.match(/^data: (.*)$/m)[1]) }));
}

const hello = { messages: [{ role: 'user', content: 'Hi' }] };

// ---------- tests ----------
test('config defaults to mock without a key, and to Mumbai + Global Ergo with one', () => {
  assert.equal(configFromEnv({}).backend, 'mock');
  const c = configFromEnv({ BEDROCK_API_KEY: 'k' });
  assert.equal(c.backend, 'bedrock');
  assert.equal(c.baseUrl, 'https://bedrock-runtime.ap-south-1.amazonaws.com/openai/v1');
  assert.equal(c.modelId, 'global.amazon.ergo-1.0');
  assert.throws(() => configFromEnv({ ATOM_BACKEND: 'bedrock' }), /BEDROCK_API_KEY/);
});

test('cost uses $1 in, $3 out, $0.03 cached per million tokens', () => {
  const p = configFromEnv({}).pricing;
  assert.equal(costUsd({ inputTokens: 1_000_000, outputTokens: 0 }, p), 1);
  assert.equal(costUsd({ inputTokens: 0, outputTokens: 1_000_000 }, p), 3);
  assert.ok(Math.abs(costUsd({ inputTokens: 1000, outputTokens: 500, cachedInputTokens: 400 }, p) - 0.002112) < 1e-9);
});

test('bedrock backend sends the right request and streams Ergo text, thinking and cost', async () => {
  mode = 'stream';
  seen.length = 0;
  const app = createApp(bedrockConfig());
  const res = await post(app, { messages: [{ role: 'user', content: 'Say hi' }] });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/event-stream/);
  const events = readSse(await res.text());

  assert.deepEqual(events.map((e) => e.event), ['thinking', 'delta', 'delta', 'done']);
  assert.equal(events.filter((e) => e.event === 'delta').map((e) => e.data.text).join(''), 'Namaskaram Aju!');
  const done = events.at(-1).data;
  assert.deepEqual(done.usage, { inputTokens: 1000, outputTokens: 500, cachedInputTokens: 400 });
  assert.ok(Math.abs(done.costUsd - 0.002112) < 1e-9);

  const sent = seen[0];
  assert.equal(sent.url, '/openai/v1/chat/completions');
  assert.equal(sent.auth, 'Bearer test-key-123');
  assert.equal(sent.body.model, 'global.amazon.ergo-1.0');
  assert.equal(sent.body.stream, true);
  assert.equal(sent.body.reasoning_effort, 'low');
  assert.equal(sent.body.max_completion_tokens, 8192);
  assert.equal(sent.body.messages[0].role, 'system');
  assert.match(sent.body.messages[0].content, /You are Atom/);
  assert.deepEqual(sent.body.messages.at(-1), { role: 'user', content: 'Say hi' });
});

test('non-streaming mode returns one JSON reply (for a future WhatsApp bridge)', async () => {
  mode = 'stream';
  const res = await post(createApp(bedrockConfig()), { ...hello, stream: false });
  const body = await res.json();
  assert.equal(body.reply, 'Namaskaram Aju!');
  assert.equal(body.usage.outputTokens, 500);
});

test('handles a Bedrock answer that is plain JSON instead of a stream', async () => {
  mode = 'json';
  const res = await post(createApp(bedrockConfig()), { ...hello, stream: false });
  assert.equal((await res.json()).reply, 'one piece');
  mode = 'stream';
});

test('AWS errors become clear messages and never leak the key', async () => {
  for (const [m, re] of [
    ['forbidden', /refused access to Ergo/],
    ['payment', /payment method/],
  ]) {
    mode = m;
    const res = await post(createApp(bedrockConfig()), hello);
    const text = await res.text();
    const err = readSse(text).find((e) => e.event === 'error');
    assert.match(err.data.message, re);
    assert.ok(!text.includes('test-key-123'));

    const plain = await post(createApp(bedrockConfig()), { ...hello, stream: false });
    assert.equal(plain.status, m === 'forbidden' ? 403 : 400);
    assert.match((await plain.json()).error, re);
  }
  mode = 'stream';
});

test('passcode protects the chat endpoint', async () => {
  const app = createApp(bedrockConfig({ ATOM_PASSCODE: 'chai123' }), { backend: createMockBackend({ delayMs: 0 }) });
  assert.equal((await post(app, hello)).status, 401);
  assert.equal((await post(app, hello, { 'x-atom-passcode': 'wrong' })).status, 401);
  assert.equal((await post(app, hello, { 'x-atom-passcode': 'chai123' })).status, 200);
  const cfg = await (await app.fetch(new Request('http://x/api/config'))).json();
  assert.equal(cfg.needsPasscode, true);
});

test('rate limit stops runaway spending per visitor', async () => {
  let t = 0;
  const app = createApp(bedrockConfig({ ATOM_RATE_LIMIT_PER_MIN: '2' }), { backend: createMockBackend({ delayMs: 0 }), now: () => t });
  assert.equal((await post(app, hello, {}, 'a')).status, 200);
  assert.equal((await post(app, hello, {}, 'a')).status, 200);
  assert.equal((await post(app, hello, {}, 'a')).status, 429);
  assert.equal((await post(app, hello, {}, 'b')).status, 200);
  t = 61_000;
  assert.equal((await post(app, hello, {}, 'a')).status, 200);
});

test('validates and trims chat history', () => {
  const cfg = { maxHistory: 3, maxInputChars: 50 };
  assert.equal(validateMessages([], cfg).status, 400);
  assert.equal(validateMessages([{ role: 'system', content: 'x' }], cfg).status, 400);
  assert.equal(validateMessages([{ role: 'assistant', content: 'x' }], cfg).status, 400);
  assert.equal(validateMessages([{ role: 'user', content: 'x'.repeat(51) }], cfg).status, 413);
  const long = ['u1', 'a1', 'u2', 'a2', 'u3'].map((c) => ({ role: c[0] === 'u' ? 'user' : 'assistant', content: c }));
  assert.deepEqual(validateMessages(long, cfg).messages.map((m) => m.content), ['u2', 'a2', 'u3']);
  const odd = { maxHistory: 2, maxInputChars: 50 };
  assert.deepEqual(validateMessages(long, odd).messages.map((m) => m.content), ['u3']);
});

test('the Node server serves the chat page and streams a mock chat end to end', async () => {
  const server = await startServer(configFromEnv({}), { port: 0, backend: createMockBackend({ delayMs: 0 }) });
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const page = await fetch(base + '/');
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /<title>Atom<\/title>/);
    assert.ok(!html.includes('${'), 'page has no unfilled template slots');

    const res = await fetch(base + '/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(hello) });
    const events = readSse(await res.text());
    assert.equal(events.at(-1).event, 'done');
    assert.match(events.filter((e) => e.event === 'delta').map((e) => e.data.text).join(''), /mock mode/);

    assert.equal((await fetch(base + '/health')).status, 200);
    assert.equal((await fetch(base + '/nope')).status, 404);
  } finally {
    server.close();
  }
});

test('chat page script is valid JavaScript', async () => {
  const { renderPage } = await import('../src/ui.js');
  const script = renderPage().match(/<script>([\s\S]*)<\/script>/)[1];
  assert.doesNotThrow(() => new Function(script));
});
