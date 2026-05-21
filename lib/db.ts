import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

let _db: Database.Database | null = null;

export function db(): Database.Database {
  if (_db) return _db;
  const file = path.resolve(process.env.DATABASE_PATH || './conduit.db');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  _db = new Database(file);
  _db.pragma('journal_mode = WAL');
  _db.pragma('foreign_keys = ON');
  migrate(_db);
  return _db;
}

export function uuid() { return crypto.randomUUID(); }

function migrate(d: Database.Database) {
  d.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS workflows (
      id          TEXT PRIMARY KEY,
      name        TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      enabled     INTEGER NOT NULL DEFAULT 0,
      -- Graph stored as JSON on the workflow row: { nodes: [...], edges: [...] }.
      -- The execution engine reads it whole; UI mutates it whole. A few KB
      -- per workflow — no need to normalise into per-node rows.
      graph_json  TEXT NOT NULL DEFAULT '{"nodes":[],"edges":[]}',
      created_at  TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- A webhook trigger has a stable token used as the URL path. We store
    -- the latest payloads for "Webhook tester" UX. Old rows pruned to last 50
    -- per token by the receiver.
    CREATE TABLE IF NOT EXISTS webhook_log (
      id           TEXT PRIMARY KEY,
      workflow_id  TEXT NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
      token        TEXT NOT NULL,
      headers_json TEXT NOT NULL DEFAULT '{}',
      body         TEXT NOT NULL DEFAULT '',
      created_at   TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_webhook_log_token ON webhook_log(token, created_at DESC);

    CREATE TABLE IF NOT EXISTS runs (
      id           TEXT PRIMARY KEY,
      workflow_id  TEXT NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
      status       TEXT NOT NULL,           -- queued|running|succeeded|failed
      trigger_kind TEXT NOT NULL,           -- manual|webhook|schedule
      trigger_payload TEXT NOT NULL DEFAULT 'null',
      started_at   TEXT NOT NULL DEFAULT (datetime('now')),
      finished_at  TEXT,
      error        TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_runs_wf      ON runs(workflow_id, started_at DESC);
    CREATE INDEX IF NOT EXISTS idx_runs_status  ON runs(status);

    CREATE TABLE IF NOT EXISTS run_nodes (
      id           TEXT PRIMARY KEY,
      run_id       TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
      node_id      TEXT NOT NULL,           -- node id within the workflow graph
      node_kind    TEXT NOT NULL,
      status       TEXT NOT NULL,           -- pending|running|succeeded|failed|skipped
      input_json   TEXT NOT NULL DEFAULT 'null',
      output_json  TEXT NOT NULL DEFAULT 'null',
      error        TEXT,
      started_at   TEXT,
      finished_at  TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_run_nodes_run ON run_nodes(run_id);
  `);
}

export function setSetting(key: string, value: string) {
  db().prepare(`INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`).run(key, value);
}
export function getSetting(key: string): string | null {
  const r = db().prepare(`SELECT value FROM settings WHERE key = ?`).get(key) as { value: string } | undefined;
  return r?.value ?? null;
}
