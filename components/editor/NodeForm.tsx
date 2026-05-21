'use client';
import { X } from 'lucide-react';

interface FieldSpec {
  key: string; label: string; kind: string; required?: boolean;
  placeholder?: string; helper?: string; options?: { value: string; label: string }[];
}
interface GraphNode { id: string; kind: string; name: string; coords: any; config: any }
interface Entry { kind: string; name: string; description: string; schema: FieldSpec[] }

interface Props { node: GraphNode; entry: Entry | null; onChange: (patch: Partial<GraphNode>) => void; onClose: () => void }

/**
 * Right-rail node config form. Renders one input per FieldSpec from the
 * node's schema. The actual config shape is opaque to this component —
 * it's whatever the node implementation declares.
 */
export default function NodeForm({ node, entry, onChange, onClose }: Props) {
  if (!entry) return <div className="p-4 text-muted">Unknown node kind.</div>;

  function setConfig(key: string, value: any) {
    onChange({ config: { ...node.config, [key]: value } });
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b border-line px-4 py-3">
        <div>
          <div className="text-[10.5px] uppercase tracking-wider text-muted">{entry.name}</div>
          <input value={node.name} onChange={(e) => onChange({ name: e.target.value })}
            className="font-semibold text-base bg-transparent border-0 focus:outline-none focus:ring-0 px-0 py-0 hover:bg-paper-100 rounded" />
        </div>
        <button onClick={onClose} className="btn-ghost btn-xs"><X className="h-3.5 w-3.5" /></button>
      </header>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        <p className="text-[11.5px] text-muted">{entry.description}</p>

        {entry.schema.map((f) => (
          <div key={f.key}>
            <label className="label">{f.label}{f.required && <span className="text-rose-500"> *</span>}</label>
            <FieldInput field={f} value={node.config?.[f.key]} onChange={(v) => setConfig(f.key, v)} />
            {f.helper && <p className="mt-1 text-[11px] text-muted">{f.helper}</p>}
          </div>
        ))}

        {entry.schema.length === 0 && (
          <p className="text-[12.5px] text-muted">This node has no configurable fields.</p>
        )}

        <details className="mt-4">
          <summary className="cursor-pointer text-[11.5px] text-muted">Variable hints</summary>
          <ul className="mt-2 space-y-1 text-[11px] text-muted">
            <li><code className="text-ink-700">{'{{ trigger.body.fieldName }}'}</code> — current trigger payload</li>
            <li><code className="text-ink-700">{'{{ steps.<node-id>.field }}'}</code> — output of an upstream node</li>
            <li>Click the cyan dot at the bottom of a node, then click another node, to wire them.</li>
          </ul>
        </details>
      </div>
    </div>
  );
}

function FieldInput({ field, value, onChange }: { field: FieldSpec; value: any; onChange: (v: any) => void }) {
  const v = value == null ? '' : value;
  switch (field.kind) {
    case 'textarea':
    case 'code':
    case 'json':
      return <textarea rows={field.kind === 'code' ? 6 : 4} value={typeof v === 'string' ? v : JSON.stringify(v, null, 2)}
        onChange={(e) => onChange(e.target.value)} placeholder={field.placeholder}
        className={`input font-mono text-[12px] ${field.kind === 'code' ? 'leading-relaxed' : ''}`} />;
    case 'number':
      return <input type="number" value={v} placeholder={field.placeholder}
        onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} className="input num" />;
    case 'select':
      return <select value={v} onChange={(e) => onChange(e.target.value)} className="input">
        {field.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>;
    case 'switch':
      return <input type="checkbox" checked={!!v} onChange={(e) => onChange(e.target.checked)} />;
    case 'cron':
      return <input value={v} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} className="input font-mono" />;
    default:
      return <input value={v} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} className="input" />;
  }
}
