// Talks to Amazon Ergo through Amazon Bedrock's OpenAI-compatible Chat Completions API.
// Auth is a Bedrock API key sent as a Bearer token, so no AWS SDK or request signing is needed
// and the same code runs on Node and on Cloudflare Workers.

import { BackendError, parseSse } from './sse.js';

export function createBedrockBackend(config) {
  const url = `${config.baseUrl}/chat/completions`;

  return {
    name: 'bedrock',
    model: config.modelId,

    async *chat({ messages, signal }) {
      const timeout = AbortSignal.timeout(config.timeoutMs);
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${config.apiKey}`,
          'content-type': 'application/json',
          accept: 'text/event-stream',
        },
        body: JSON.stringify({
          model: config.modelId,
          messages,
          stream: true,
          stream_options: { include_usage: true },
          reasoning_effort: config.reasoningEffort,
          max_completion_tokens: config.maxTokens,
        }),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      }).catch((err) => {
        if (err?.name === 'TimeoutError') throw new BackendError(504, 'Ergo took too long to answer. Try again.');
        if (err?.name === 'AbortError') throw err;
        throw new BackendError(502, 'Could not reach Amazon Bedrock. Check your internet connection and AWS_REGION.');
      });

      if (!res.ok) throw await toBackendError(res);

      const type = res.headers.get('content-type') || '';
      if (type.includes('application/json')) {
        // Some gateways ignore stream:true and answer in one piece.
        yield* fromCompletion(await res.json());
        return;
      }

      let sentReasoning = false;
      for await (const data of parseSse(res.body)) {
        if (data === '[DONE]') break;
        let chunk;
        try {
          chunk = JSON.parse(data);
        } catch {
          continue;
        }
        if (chunk.error) throw new BackendError(502, friendly(502, chunk.error.message || ''));
        const delta = chunk.choices?.[0]?.delta || {};
        if (!sentReasoning && (delta.reasoning_content || delta.reasoning)) {
          sentReasoning = true;
          yield { type: 'reasoning' };
        }
        if (delta.content) yield { type: 'text', text: delta.content };
        if (chunk.usage) yield { type: 'usage', usage: normaliseUsage(chunk.usage) };
      }
    },
  };
}

function* fromCompletion(body) {
  const text = body.choices?.[0]?.message?.content;
  if (text) yield { type: 'text', text };
  if (body.usage) yield { type: 'usage', usage: normaliseUsage(body.usage) };
}

export function normaliseUsage(u) {
  return {
    inputTokens: u.prompt_tokens ?? u.input_tokens ?? 0,
    outputTokens: u.completion_tokens ?? u.output_tokens ?? 0,
    cachedInputTokens: u.prompt_tokens_details?.cached_tokens ?? u.cache_read_input_tokens ?? 0,
  };
}

async function toBackendError(res) {
  let detail = '';
  try {
    const text = await res.text();
    try {
      const j = JSON.parse(text);
      detail = j.error?.message || j.message || j.Message || text;
    } catch {
      detail = text;
    }
  } catch {
    /* ignore */
  }
  return new BackendError(res.status, friendly(res.status, String(detail).slice(0, 500)));
}

// Turns AWS error responses into messages Aju can act on. Never includes the API key.
export function friendly(status, detail) {
  if (/INVALID_PAYMENT_INSTRUMENT/i.test(detail)) {
    return 'AWS says the account has no valid payment method for this model. Add or verify a payment method in the AWS Billing console.';
  }
  if (status === 401) return 'AWS did not accept the Bedrock API key. Check BEDROCK_API_KEY, or make a new key.';
  if (status === 403) {
    return 'AWS refused access to Ergo. Check that the key’s IAM user has the atom-ergo-invoke policy and that AWS_REGION supports the Global profile.';
  }
  if (status === 404) return 'Bedrock could not find the Ergo model. Check ERGO_MODEL_ID and AWS_REGION.';
  if (status === 429) return 'Ergo is busy or your AWS quota is used up. Wait a minute and try again.';
  if (status === 400) return `Bedrock rejected the request: ${detail || 'bad request'}`;
  return `Bedrock returned an error (${status}). Try again in a moment.`;
}
