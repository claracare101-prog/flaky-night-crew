import { agent, chatCompletionsModel, echoModel } from '@future-agi/omega-core';

const apiKey = process.env.CREW_LLM_API_KEY || process.env.MELDPORT_API_KEY;
const baseUrl = process.env.CREW_LLM_BASE_URL || 'https://api.meldport.com/v1';
const model = process.env.CREW_LLM_MODEL || 'gpt-5.6-luna:free';
const hasKey = Boolean(apiKey);
export const mode = hasKey ? 'llm' : 'offline';
export const provider = hasKey
  ? chatCompletionsModel({ id: 'crew-llm', baseUrl, apiKey, model })
  : echoModel('flaky-night-crew-offline');

export const analyst = agent({
  name: 'Analyst',
  instructions: 'Classify each flaky, suspect, or broken test as timing, randomness, order-dependence, or other. Give one line per test with a brief reason. Use plain text only and no markdown table.',
  model: provider.id,
  tools: [],
});
