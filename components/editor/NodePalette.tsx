'use client';
import { Search, X } from 'lucide-react';
import { useState } from 'react';

interface CatalogEntry {
  kind: string; name: string; description: string; category: 'trigger'|'action'|'transform'|'ai';
  icon: string; defaultConfig: Record<string, any>;
  schema: any[];
}

const CATEGORY_LABEL = { trigger: 'Triggers', action: 'Actions', transform: 'Transform', ai: 'AI' } as const;
const CATEGORY_COLOR = { trigger: '#16a34a', action: '#0284c7', transform: '#d97706', ai: '#9333ea' };

export default function NodePalette({ catalog, onPick, onClose }: {
  catalog: CatalogEntry[]; onPick: (e: CatalogEntry) => void; onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const filtered = catalog.filter((c) => !q.trim() || [c.name, c.description].some((s) => s.toLowerCase().includes(q.toLowerCase())));
  const groups = (['trigger', 'action', 'transform', 'ai'] as const).map((c) => [c, filtered.filter((x) => x.category === c)] as const);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal !p-0 max-w-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
          <Search className="h-4 w-4 text-muted" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)}
            placeholder="Search nodes…" className="flex-1 bg-transparent outline-none text-[13.5px]" />
          <button onClick={onClose} className="btn-ghost btn-xs"><X className="h-3.5 w-3.5" /></button>
        </div>
        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-3">
          {groups.map(([cat, items]) => items.length === 0 ? null : (
            <section key={cat}>
              <div className="px-2 py-1 text-[10.5px] uppercase tracking-wider text-muted">{CATEGORY_LABEL[cat]}</div>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {items.map((e) => (
                  <li key={e.kind}>
                    <button onClick={() => onPick(e)} className="flex w-full items-start gap-3 rounded-lg border border-line bg-white p-2.5 text-left hover:border-indigo-300 hover:bg-paper-100">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded text-white text-[10px] font-semibold shrink-0" style={{ background: CATEGORY_COLOR[cat] }}>
                        {e.name[0].toUpperCase()}
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[12.5px] font-medium text-ink-800">{e.name}</span>
                        <span className="block text-[11px] text-muted line-clamp-2">{e.description}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
