/**
 * Node catalog.
 *
 * Each node kind is a small object with:
 *   - meta: name, category, icon, description, default config
 *   - schema: declarative description of the editable fields (for the UI form)
 *   - run(ctx): the actual execution
 *
 * The execution engine never imports a node directly — it goes through
 * `getNode(kind)` so adding a new node is one file + one entry here.
 */

import type { ExecCtx, NodeDef } from './kinds';
import { actionHttp, actionLog, actionSendMessage } from './action';
import { aiClassify, aiExtract, aiGenerate, aiSummarize } from './ai';
import { transformJs, transformTemplate } from './transform';
import { triggerManual, triggerSchedule, triggerWebhook } from './trigger';

const CATALOG: Record<string, NodeDef> = Object.fromEntries(
  [
    triggerWebhook, triggerSchedule, triggerManual,
    actionHttp, actionSendMessage, actionLog,
    transformTemplate, transformJs,
    aiGenerate, aiSummarize, aiClassify, aiExtract,
  ].map((d) => [d.meta.kind, d]),
);

export function getNode(kind: string): NodeDef | null {
  return CATALOG[kind] ?? null;
}
export function listNodes(): NodeDef[] {
  return Object.values(CATALOG);
}
export type { ExecCtx, NodeDef };
