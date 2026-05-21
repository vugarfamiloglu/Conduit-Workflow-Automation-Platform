import type { NodeCategory, NodeKind } from '../types';

/**
 * What every node implementation looks like.
 *
 * The `schema` field is a tiny declarative description of the editable
 * config — the workflow editor uses it to render the right-hand "Configure
 * node" panel without each node hand-writing form HTML.
 */

export interface FieldSpec {
  key: string;
  label: string;
  kind: 'text' | 'textarea' | 'number' | 'select' | 'json' | 'code' | 'cron' | 'switch';
  required?: boolean;
  placeholder?: string;
  helper?: string;
  options?: Array<{ value: string; label: string }>;
}

export interface NodeMeta {
  kind: NodeKind;
  name: string;
  description: string;
  category: NodeCategory;
  icon: string;          // lucide icon name
  defaultConfig: Record<string, any>;
}

export interface ExecCtx {
  /** Input arriving on the incoming edge. Triggers ignore this. */
  input: any;
  /** This node's config from the workflow graph. */
  config: Record<string, any>;
  /** Outputs of previously-executed nodes, keyed by node id.
   *  Used by the variable resolver for {{ steps.X.path }} substitutions. */
  steps: Record<string, any>;
  /** Original trigger payload (e.g. webhook body). */
  trigger: any;
  /** Available for nodes that need to log structured events to the run. */
  log: (level: 'info' | 'warn' | 'error', message: string, data?: any) => void;
}

export interface NodeDef {
  meta: NodeMeta;
  schema: FieldSpec[];
  /** Returns the node's output value. Throw to mark the node failed. */
  run: (ctx: ExecCtx) => Promise<any>;
}
