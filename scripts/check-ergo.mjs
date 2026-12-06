// One-off check that your Bedrock key can reach Ergo: `npm run check`.
// Sends one short message (costs a small fraction of a rupee) and prints the reply, tokens and cost.

import { configFromEnv, costUsd } from '../src/config.js';
import { createBedrockBackend } from '../src/backends/bedrock.js';

const config = configFromEnv({ ...process.env, ATOM_BACKEND: 'bedrock' });
const backend = createBedrockBackend(config);
console.log(`Calling ${config.modelId} from ${config.region}…`);

const started = Date.now();
let text = '';
let usage = null;
try {
  for await (const ev of backend.chat({
    messages: [
      { role: 'system', content: 'You are Atom. Reply in one short sentence.' },
      { role: 'user', content: 'Say hello to Aju in English and Malayalam.' },
    ],
  })) {
    if (ev.type === 'text') text += ev.text;
    if (ev.type === 'usage') usage = ev.usage;
  }
} catch (err) {
  console.error(`\nFailed: ${err.message}`);
  process.exit(1);
}

console.log(`\nErgo says: ${text.trim()}`);
if (usage) {
  console.log(`Tokens: ${usage.inputTokens} in, ${usage.outputTokens} out. Cost: $${costUsd(usage, config.pricing).toFixed(5)}`);
}
console.log(`Took ${((Date.now() - started) / 1000).toFixed(1)} s. Your key works.`);
