import type { NodeDef } from './kinds';

export const actionHttp: NodeDef = {
  meta: {
    kind: 'action_http',
    name: 'HTTP Request',
    description: 'Send an HTTP request. The body, URL, and headers all support {{ steps.X.path }} templates.',
    category: 'action',
    icon: 'Globe',
    defaultConfig: {
      method: 'GET',
      url: '',
      headers: '{"Content-Type":"application/json"}',
      body: '',
    },
  },
  schema: [
    { key: 'method', label: 'Method', kind: 'select', required: true,
      options: ['GET','POST','PUT','PATCH','DELETE','HEAD'].map((m) => ({ value: m, label: m })) },
    { key: 'url',     label: 'URL', kind: 'text', required: true,
      placeholder: 'https://api.example.com/v1/items', helper: 'Supports {{ trigger.body.id }} templates.' },
    { key: 'headers', label: 'Headers (JSON)', kind: 'json' },
    { key: 'body',    label: 'Body', kind: 'textarea',
      helper: 'Raw string. For JSON, write valid JSON. Templates are substituted before sending.' },
  ],
  async run(ctx) {
    const method = String(ctx.config.method || 'GET').toUpperCase();
    const url    = String(ctx.config.url    || '');
    if (!url) throw new Error('url is required');
    let headers: Record<string, string> = {};
    if (ctx.config.headers) {
      try { headers = typeof ctx.config.headers === 'string' ? JSON.parse(ctx.config.headers) : ctx.config.headers; }
      catch { throw new Error('headers is not valid JSON'); }
    }
    const init: RequestInit = { method, headers };
    if (method !== 'GET' && method !== 'HEAD' && ctx.config.body) {
      init.body = typeof ctx.config.body === 'string' ? ctx.config.body : JSON.stringify(ctx.config.body);
    }
    const r = await fetch(url, init);
    const text = await r.text();
    let body: any = text;
    try { body = JSON.parse(text); } catch {}
    return { status: r.status, ok: r.ok, headers: Object.fromEntries(r.headers.entries()), body };
  },
};

export const actionSendMessage: NodeDef = {
  meta: {
    kind: 'action_send_message',
    name: 'Send Message',
    description: 'Send a notification to a Slack-compatible webhook or any URL that accepts POST + JSON.',
    category: 'action',
    icon: 'Send',
    defaultConfig: { webhook_url: '', text: '' },
  },
  schema: [
    { key: 'webhook_url', label: 'Webhook URL', kind: 'text', required: true,
      placeholder: 'https://hooks.slack.com/services/...',
      helper: 'Slack incoming webhooks work out of the box.' },
    { key: 'text',        label: 'Message', kind: 'textarea', required: true,
      placeholder: 'New order from {{ steps.trigger.body.email }}' },
  ],
  async run(ctx) {
    const url  = String(ctx.config.webhook_url || '');
    const text = String(ctx.config.text        || '');
    if (!url || !text) throw new Error('webhook_url and text are required');
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    return { status: r.status, ok: r.ok };
  },
};

export const actionLog: NodeDef = {
  meta: {
    kind: 'action_log',
    name: 'Log',
    description: 'Write a structured log line. Visible in the Run detail trace.',
    category: 'action',
    icon: 'FileText',
    defaultConfig: { level: 'info', message: '' },
  },
  schema: [
    { key: 'level',   label: 'Level', kind: 'select',
      options: ['info','warn','error'].map((l) => ({ value: l, label: l })) },
    { key: 'message', label: 'Message', kind: 'textarea', required: true,
      placeholder: 'Hello {{ steps.trigger.body.name }}' },
  ],
  async run(ctx) {
    const level = (ctx.config.level || 'info') as 'info'|'warn'|'error';
    ctx.log(level, String(ctx.config.message || ''));
    return { logged: true };
  },
};
