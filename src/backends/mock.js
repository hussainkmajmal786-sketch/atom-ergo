// Offline stand-in for Ergo, so the app can be run and tested without an AWS account or any cost.

const estimateTokens = (s) => Math.max(1, Math.ceil(s.length / 4));

export function createMockBackend({ delayMs = 15 } = {}) {
  return {
    name: 'mock',
    model: 'mock-ergo',

    async *chat({ messages, signal }) {
      const last = [...messages].reverse().find((m) => m.role === 'user')?.content || '';
      const reply =
        `Hi, I'm **Atom** (running in mock mode, so no AWS calls are made).\n\n` +
        `You said: "${last.slice(0, 200)}"\n\n` +
        'Set `BEDROCK_API_KEY` in `.env` to switch my brain to Amazon Ergo.';

      yield { type: 'reasoning' };
      for (const piece of reply.match(/\S+\s*/g) || []) {
        if (signal?.aborted) return;
        if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
        yield { type: 'text', text: piece };
      }
      const input = messages.reduce((n, m) => n + estimateTokens(m.content), 0);
      yield { type: 'usage', usage: { inputTokens: input, outputTokens: estimateTokens(reply), cachedInputTokens: 0 } };
    },
  };
}
