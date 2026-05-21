import type { NodeDef } from './kinds';

/**
 * Trigger nodes don't "execute" against an incoming input — they're the
 * start of a workflow. The engine still calls their `run` so they can
 * normalise the trigger payload into a useful shape downstream.
 */

export const triggerWebhook: NodeDef = {
  meta: {
    kind: 'trigger_webhook',
    name: 'Webhook',
    description: 'Run this workflow whenever a POST hits the workflow\'s webhook URL.',
    category: 'trigger',
    icon: 'Webhook',
    defaultConfig: { token: '' },
  },
  schema: [
    { key: 'token', label: 'Token (URL path segment)', kind: 'text',
      placeholder: 'leave blank to auto-generate',
      helper: 'Anyone with the URL can trigger. Treat as a secret.' },
  ],
  async run(ctx) {
    // The webhook receiver passed body + headers as the trigger payload.
    // Forward it as this node's output.
    return ctx.trigger ?? {};
  },
};

export const triggerSchedule: NodeDef = {
  meta: {
    kind: 'trigger_schedule',
    name: 'Schedule',
    description: 'Run on a recurring cron schedule.',
    category: 'trigger',
    icon: 'Clock',
    defaultConfig: { cron: '*/15 * * * *' },
  },
  schema: [
    { key: 'cron', label: 'Cron expression', kind: 'cron', required: true,
      placeholder: '*/15 * * * *',
      helper: 'Five-field UNIX cron. Examples: "0 9 * * 1-5" = 9am weekdays; "*/15 * * * *" = every 15 min.' },
  ],
  async run(ctx) {
    // Just emit when it fired so downstream nodes have a clock anchor.
    return { fired_at: new Date().toISOString() };
  },
};

export const triggerManual: NodeDef = {
  meta: {
    kind: 'trigger_manual',
    name: 'Manual run',
    description: 'Triggered by clicking "Run" in the editor. Use for testing.',
    category: 'trigger',
    icon: 'Play',
    defaultConfig: {},
  },
  schema: [],
  async run(ctx) { return ctx.trigger ?? { manual: true }; },
};
