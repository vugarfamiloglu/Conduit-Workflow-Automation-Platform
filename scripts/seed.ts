/**
 * Demo seed. Inserts two ready-to-go workflows that showcase every node
 * category, then sets the passcode to "0000".
 *
 *   1. "Incoming support email → AI triage → Slack alert"
 *        webhook trigger
 *      → ai_classify (urgency)
 *      → action_send_message (Slack-compatible URL — placeholder you can edit)
 *
 *   2. "Daily summary"
 *        schedule trigger (9am weekdays)
 *      → transform_template (build a message)
 *      → action_log (so the run shows the rendered output)
 */
import fs from 'fs';
import path from 'path';
loadEnv();
import { db, uuid } from '../lib/db';
import { setPasscode } from '../lib/auth';

function loadEnv() {
  const file = path.join(process.cwd(), '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf-8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/i);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const d = db();
d.exec(`DELETE FROM run_nodes; DELETE FROM runs; DELETE FROM webhook_log; DELETE FROM workflows;`);

// Workflow 1 — webhook → AI classify → Slack notify
{
  const wfId = uuid();
  const trigger  = { id: 'n_trigger',  kind: 'trigger_webhook', name: 'Webhook',  coords: { x: 80,  y: 100 }, config: { token: 'support-intake' } };
  const classify = { id: 'n_classify', kind: 'ai_classify',     name: 'Triage',   coords: { x: 80,  y: 280 }, config: { text: '{{ trigger.body.text }}', categories: 'urgent, normal, spam' } };
  const notify   = { id: 'n_notify',   kind: 'action_send_message', name: 'Slack', coords: { x: 80, y: 460 }, config: { webhook_url: 'https://hooks.slack.com/services/REPLACE/ME', text: 'Support ticket — {{ steps.n_classify.category }} (conf {{ steps.n_classify.confidence }})\\n\\n{{ trigger.body.text }}' } };
  d.prepare(`INSERT INTO workflows(id, name, description, enabled, graph_json) VALUES(?, ?, ?, 1, ?)`)
    .run(wfId, 'Support email triage',
      'Receives an email payload at /api/webhooks/support-intake, classifies urgency with AI, and posts to Slack.',
      JSON.stringify({
        nodes: [trigger, classify, notify],
        edges: [
          { id: 'e1', from: trigger.id, to: classify.id },
          { id: 'e2', from: classify.id, to: notify.id   },
        ],
      }));
}

// Workflow 2 — daily schedule → template → log
{
  const wfId = uuid();
  const trigger   = { id: 'n_sched', kind: 'trigger_schedule', name: 'Every minute', coords: { x: 80, y: 100 }, config: { cron: '*/1 * * * *' } };
  const template  = { id: 'n_tmpl',  kind: 'transform_template', name: 'Build message', coords: { x: 80, y: 280 }, config: { template: 'Fired at {{ steps.n_sched.fired_at }}.' } };
  const log       = { id: 'n_log',   kind: 'action_log',         name: 'Log result',    coords: { x: 80, y: 460 }, config: { level: 'info', message: '{{ steps.n_tmpl }}' } };
  d.prepare(`INSERT INTO workflows(id, name, description, enabled, graph_json) VALUES(?, ?, ?, 0, ?)`)
    .run(wfId, 'Minute-by-minute heartbeat',
      'Fires every minute (disabled by default — enable to see it run). Useful as a "is everything alive?" smoke test.',
      JSON.stringify({
        nodes: [trigger, template, log],
        edges: [
          { id: 'e1', from: trigger.id, to: template.id },
          { id: 'e2', from: template.id, to: log.id     },
        ],
      }));
}

// Passcode (idempotent).
try { setPasscode('0000'); console.log('Passcode set to 0000.'); } catch {}

console.log(`
Seeded:
  2 workflows ("Support email triage" enabled by default, "Minute heartbeat" disabled)
  passcode:  0000
  url:       http://localhost:4848
`);
