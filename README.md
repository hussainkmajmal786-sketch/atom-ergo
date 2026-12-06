# Atom

A ChatGPT-style assistant for India, with Amazon Ergo as its brain.

Ergo is Amazon's 1.1-trillion-parameter open-weight model (55B active per token, 1M-token context). It is far too big to run on a laptop or a free GPU, so Atom calls it through Amazon Bedrock and pays only for the tokens it uses.

- Streaming chat page with saved chats, Markdown and code blocks, light and dark themes
- Answers in English, Malayalam, Hindi and other Indian languages
- Shows the cost of every reply
- Passcode and per-person rate limit, so a public link can't drain your AWS credit
- Mock mode that needs no AWS account, for building and testing
- No dependencies. One codebase runs on Node and on Cloudflare Workers.

## Quick start

```bash
npm start            # mock mode, no AWS needed
```

Open http://localhost:8787.

To use the real Ergo, follow [SETUP.md](SETUP.md), put your Bedrock API key in `.env`, then:

```bash
npm run check        # one tiny test call to Ergo
npm start
```

## How it works

```
browser ──► Atom (Node or Cloudflare Worker) ──► Amazon Bedrock, Mumbai ──► Ergo (Global profile)
            system prompt, limits, cost             /openai/v1/chat/completions
```

| File | What it does |
|---|---|
| `src/app.js` | HTTP routes, passcode, rate limit, streaming |
| `src/backends/bedrock.js` | Calls Ergo via Bedrock's OpenAI-compatible API with a Bearer API key |
| `src/backends/mock.js` | Offline stand-in for Ergo |
| `src/prompt.js` | Atom's personality: edit this to change how Atom talks |
| `src/ui.js` | The chat page |
| `src/server.js` / `src/worker.js` | Node and Cloudflare entry points |
| `deploy/iam-policy.json` | Least-privilege IAM policy: Ergo only, from Mumbai only |

## API

`POST /api/chat` with `{"messages":[{"role":"user","content":"Hi"}]}` streams server-sent events: `thinking`, `delta` (`{"text"}`), then `done` (`{"usage","costUsd"}`) or `error` (`{"message"}`).

Add `"stream": false` to get one JSON answer, `{"reply","usage","costUsd"}`. This is the endpoint a WhatsApp bridge would call. If `ATOM_PASSCODE` is set, send it in the `x-atom-passcode` header.

## Settings

All settings are environment variables. See [.env.example](.env.example).

| Variable | Default | Meaning |
|---|---|---|
| `BEDROCK_API_KEY` | (empty: mock mode) | Amazon Bedrock API key |
| `AWS_REGION` | `ap-south-1` | Region Atom calls Bedrock in |
| `ERGO_MODEL_ID` | `global.amazon.ergo-1.0` | Inference profile |
| `ERGO_REASONING_EFFORT` | `low` | `low`, `medium`, `high`, `xhigh` or `max`. Higher thinks longer and costs more |
| `ERGO_MAX_TOKENS` | `8192` | Output cap per reply, including thinking |
| `ATOM_PASSCODE` | (none) | Required before you deploy publicly |
| `ATOM_RATE_LIMIT_PER_MIN` | `10` | Messages per minute per visitor |
| `ATOM_MAX_HISTORY` | `20` | Past messages sent with each question |
| `ATOM_MAX_INPUT_CHARS` | `24000` | Longest chat Atom will send |

## Cost

Bedrock charges $1 per million input tokens, $3 per million output tokens and $0.03 per million cached input tokens on the Global profile (December 2026). Ergo's thinking counts as output.

| Use | Rough cost |
|---|---|
| One quick question | about $0.0025 |
| A 10-message chat | about $0.045 |
| 20 messages a day for a month | about $3 |

These are estimates at `low` reasoning. Each reply in the app shows its real cost. Indian (AISPL) accounts are billed in rupees and add GST.

## Tests

```bash
npm test
```

The tests run against a fake Bedrock server, so they need no AWS account and cost nothing.

## License

MIT © 2026 Ajmal Hussain. Ergo itself is under the Amazon Ergo Open-Weights License.
