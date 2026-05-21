import type { NodeDef } from './kinds';

export const transformTemplate: NodeDef = {
  meta: {
    kind: 'transform_template',
    name: 'Template',
    description: 'Render a string template with {{ steps.X.path }} substitutions. Output is the rendered string.',
    category: 'transform',
    icon: 'Sparkles',
    defaultConfig: { template: '' },
  },
  schema: [
    { key: 'template', label: 'Template', kind: 'textarea', required: true,
      placeholder: 'New order from {{ steps.trigger.body.email }} totalling ${{ steps.trigger.body.total }}.' },
  ],
  async run(ctx) {
    // The engine already substituted templates inside config before calling
    // run(), so config.template is the *rendered* output.
    return String(ctx.config.template ?? '');
  },
};

export const transformJs: NodeDef = {
  meta: {
    kind: 'transform_js',
    name: 'Transform (JS)',
    description: 'Run a tiny JS expression. `input`, `steps`, `trigger` are in scope.',
    category: 'transform',
    icon: 'Code',
    defaultConfig: { code: 'return input;' },
  },
  schema: [
    { key: 'code', label: 'JavaScript', kind: 'code', required: true,
      placeholder: 'return { upper: String(input).toUpperCase() };',
      helper: 'Body of a function. Available: input, steps, trigger. Sandboxed in a Function constructor.' },
  ],
  async run(ctx) {
    // Eval a user-supplied JS body in a *minimally* sandboxed Function. We
    // can't fully sandbox in-process (no isolates) — this is a self-hosted
    // single-user tool so the threat model is "the operator might write a
    // bad expression", not "untrusted users supplying code".
    try {
      const fn = new Function('input', 'steps', 'trigger', String(ctx.config.code ?? 'return input;'));
      const out = fn(ctx.input, ctx.steps, ctx.trigger);
      // Allow returning a Promise.
      return await Promise.resolve(out);
    } catch (e: any) {
      throw new Error(`JS transform threw: ${e.message}`);
    }
  },
};
