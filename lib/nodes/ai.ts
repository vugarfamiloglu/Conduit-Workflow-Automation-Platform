import OpenAI from 'openai';
import type { NodeDef } from './kinds';

/**
 * Lazy OpenAI client. We don't construct on module load because that would
 * crash workflows that don't use AI nodes when the user hasn't supplied a key.
 */
let _client: OpenAI | null = null;
function client(): OpenAI {
  if (_client) return _client;
  const key = process.env.OPENAI_API_KEY;
  if (!key) throw new Error('OPENAI_API_KEY is not set');
  _client = new OpenAI({ apiKey: key });
  return _client;
}

function model(): string {
  return process.env.OPENAI_MODEL || 'gpt-4o-mini';
}

/** Plain text completion via chat.completions. */
async function complete(systemPrompt: string, userPrompt: string, json = false): Promise<string> {
  const resp = await client().chat.completions.create({
    model: model(),
    temperature: 0.2,
    response_format: json ? { type: 'json_object' } : undefined,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user',   content: userPrompt },
    ],
  });
  return (resp.choices[0]?.message?.content ?? '').trim();
}

export const aiGenerate: NodeDef = {
  meta: {
    kind: 'ai_generate',
    name: 'AI Generate',
    description: 'Run a free-form prompt through OpenAI. Output is the generated text.',
    category: 'ai',
    icon: 'Sparkles',
    defaultConfig: {
      system: 'You are a helpful assistant.',
      prompt: 'Write a one-sentence summary of the following:\n\n{{ steps.trigger.body.text }}',
    },
  },
  schema: [
    { key: 'system', label: 'System prompt', kind: 'textarea' },
    { key: 'prompt', label: 'User prompt',   kind: 'textarea', required: true },
  ],
  async run(ctx) {
    const text = await complete(String(ctx.config.system || ''), String(ctx.config.prompt || ''));
    return { text };
  },
};

export const aiSummarize: NodeDef = {
  meta: {
    kind: 'ai_summarize',
    name: 'AI Summarize',
    description: 'Produce a concise summary of a long input text.',
    category: 'ai',
    icon: 'Sparkles',
    defaultConfig: {
      text: '{{ steps.trigger.body.text }}',
      max_words: 60,
      style: 'neutral',
    },
  },
  schema: [
    { key: 'text',      label: 'Text to summarize', kind: 'textarea', required: true },
    { key: 'max_words', label: 'Max words',         kind: 'number' },
    { key: 'style',     label: 'Style',             kind: 'select',
      options: [
        { value: 'neutral',   label: 'Neutral'      },
        { value: 'bullets',   label: 'Bullet points'},
        { value: 'executive', label: 'Executive'    },
      ]},
  ],
  async run(ctx) {
    const text  = String(ctx.config.text || '');
    const max   = Math.max(10, Math.min(500, Number(ctx.config.max_words || 60)));
    const style = String(ctx.config.style || 'neutral');
    if (!text) throw new Error('text is empty');
    const sys = `You write concise summaries in a ${style} style. Use at most ${max} words. Output ONLY the summary, no preamble.`;
    const out = await complete(sys, text);
    return { summary: out };
  },
};

export const aiClassify: NodeDef = {
  meta: {
    kind: 'ai_classify',
    name: 'AI Classify',
    description: 'Assign the input to one of your declared categories with a confidence score.',
    category: 'ai',
    icon: 'Sparkles',
    defaultConfig: {
      text: '{{ steps.trigger.body.text }}',
      categories: 'urgent, normal, spam',
    },
  },
  schema: [
    { key: 'text',       label: 'Text to classify', kind: 'textarea', required: true },
    { key: 'categories', label: 'Categories (comma-separated)', kind: 'text', required: true },
  ],
  async run(ctx) {
    const text = String(ctx.config.text || '');
    const cats = String(ctx.config.categories || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!text || cats.length < 2) throw new Error('text and at least 2 categories required');
    const sys = `You classify the user's text into exactly ONE of: ${cats.join(', ')}.
Respond as JSON: {"category": "...", "confidence": 0..1, "reason": "..."}.
No prose.`;
    const out = await complete(sys, text, true);
    let parsed: any;
    try { parsed = JSON.parse(out); }
    catch { throw new Error('classifier did not return JSON: ' + out.slice(0, 120)); }
    return parsed;
  },
};

export const aiExtract: NodeDef = {
  meta: {
    kind: 'ai_extract',
    name: 'AI Extract',
    description: 'Pull structured data out of free-form text per a JSON schema you describe.',
    category: 'ai',
    icon: 'Sparkles',
    defaultConfig: {
      text: '{{ steps.trigger.body.text }}',
      fields: '{"name":"string","email":"string","amount":"number"}',
    },
  },
  schema: [
    { key: 'text',   label: 'Source text', kind: 'textarea', required: true },
    { key: 'fields', label: 'Fields (JSON: key→type)', kind: 'json', required: true,
      helper: 'Example: {"name":"string","email":"string","total":"number","items":"string[]"}' },
  ],
  async run(ctx) {
    const text = String(ctx.config.text || '');
    const fieldsRaw = ctx.config.fields;
    if (!text) throw new Error('text is empty');
    let fields: Record<string, string> = {};
    try { fields = typeof fieldsRaw === 'string' ? JSON.parse(fieldsRaw) : fieldsRaw; }
    catch { throw new Error('fields is not valid JSON'); }
    const sys = `Extract fields from the user's text. Return ONLY a JSON object matching this shape:
${JSON.stringify(fields)}
If a field is missing in the text, use null. No prose.`;
    const out = await complete(sys, text, true);
    try { return JSON.parse(out); }
    catch { throw new Error('extractor did not return JSON: ' + out.slice(0, 120)); }
  },
};
