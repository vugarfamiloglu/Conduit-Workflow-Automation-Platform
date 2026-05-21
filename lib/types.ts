/// Visual position of a node on the canvas.
export interface NodeCoords { x: number; y: number }

export type NodeKind =
  // triggers
  | 'trigger_webhook'
  | 'trigger_schedule'
  | 'trigger_manual'
  // actions
  | 'action_http'
  | 'action_send_message'
  | 'action_log'
  // transforms
  | 'transform_template'
  | 'transform_js'
  // AI
  | 'ai_generate'
  | 'ai_summarize'
  | 'ai_classify'
  | 'ai_extract';

export type NodeCategory = 'trigger' | 'action' | 'transform' | 'ai';

export interface GraphNode {
  id: string;                       // stable within a workflow
  kind: NodeKind;
  name: string;                     // user-editable label
  coords: NodeCoords;
  config: Record<string, any>;      // shape varies per node kind — see lib/nodes/*
}

export interface GraphEdge {
  id: string;
  from: string;                     // GraphNode.id
  to: string;
}

export interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  enabled: 0 | 1;
  graph: Graph;
  created_at: string;
  updated_at: string;
}

export interface Run {
  id: string;
  workflow_id: string;
  workflow_name?: string;
  status: 'queued' | 'running' | 'succeeded' | 'failed';
  trigger_kind: 'manual' | 'webhook' | 'schedule';
  trigger_payload: any;
  started_at: string;
  finished_at: string | null;
  error: string | null;
}

export interface RunNode {
  id: string;
  run_id: string;
  node_id: string;
  node_kind: NodeKind;
  status: 'pending' | 'running' | 'succeeded' | 'failed' | 'skipped';
  input: any;
  output: any;
  error: string | null;
  started_at: string | null;
  finished_at: string | null;
}

export interface WebhookEvent {
  id: string;
  workflow_id: string;
  token: string;
  headers: Record<string, string>;
  body: any;
  created_at: string;
}
