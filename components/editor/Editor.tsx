'use client';
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Plus, Trash2, X } from 'lucide-react';
import { api } from '@/lib/client-api';
import NodePalette from './NodePalette';
import NodeForm from './NodeForm';

interface GraphNode { id: string; kind: string; name: string; coords: { x: number; y: number }; config: any }
interface GraphEdge { id: string; from: string; to: string }
interface Graph { nodes: GraphNode[]; edges: GraphEdge[] }

interface CatalogEntry {
  kind: string; name: string; description: string; category: 'trigger'|'action'|'transform'|'ai';
  icon: string; defaultConfig: Record<string, any>;
  schema: Array<{ key: string; label: string; kind: string; required?: boolean; placeholder?: string; helper?: string; options?: { value: string; label: string }[] }>;
}

interface Props { graph: Graph; onChange: (g: Graph) => void }

const NODE_W = 240;
const NODE_H_MIN = 88;

/**
 * Visual workflow editor.
 *
 * - Nodes are absolutely-positioned divs over a dot-grid background.
 * - Edges are SVG cubic-bezier curves laid behind the nodes.
 * - Click the bottom port of a node, then click another node, to wire them.
 * - Drag a node by its header to reposition.
 * - Click empty canvas to deselect; click a node to edit it in the right panel.
 *
 * State is fully controlled by the parent (onChange every mutation) so the
 * parent can track dirty + save.
 */
export default function Editor({ graph, onChange }: Props) {
  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [connecting, setConnecting] = useState<string | null>(null); // node-id we're dragging an edge FROM
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; offsetX: number; offsetY: number } | null>(null);

  useEffect(() => { api.get<CatalogEntry[]>('/api/node-catalog').then(setCatalog); }, []);

  const selectedNode = graph.nodes.find((n) => n.id === selected) ?? null;
  const selectedEntry = selectedNode ? catalog.find((c) => c.kind === selectedNode.kind) ?? null : null;

  function addNode(entry: CatalogEntry) {
    const id = `n_${Math.random().toString(36).slice(2, 9)}`;
    // Place near the center of the visible canvas.
    const rect = canvasRef.current!.getBoundingClientRect();
    const cx = rect.width / 2 - NODE_W / 2 + (canvasRef.current!.scrollLeft || 0);
    const cy = 80 + graph.nodes.length * 40 + (canvasRef.current!.scrollTop || 0);
    const node: GraphNode = {
      id, kind: entry.kind, name: entry.name, coords: { x: cx, y: cy },
      config: structuredClone(entry.defaultConfig ?? {}),
    };
    onChange({ ...graph, nodes: [...graph.nodes, node] });
    setSelected(id);
    setPaletteOpen(false);
  }
  function removeNode(id: string) {
    onChange({
      nodes: graph.nodes.filter((n) => n.id !== id),
      edges: graph.edges.filter((e) => e.from !== id && e.to !== id),
    });
    if (selected === id) setSelected(null);
  }
  function updateNode(id: string, mutate: (n: GraphNode) => GraphNode) {
    onChange({ ...graph, nodes: graph.nodes.map((n) => n.id === id ? mutate(n) : n) });
  }
  function tryConnect(from: string, to: string) {
    if (from === to) return;
    // Prevent duplicate edges; prevent simple cycle (just back-edge).
    if (graph.edges.some((e) => e.from === from && e.to === to)) return;
    if (graph.edges.some((e) => e.from === to   && e.to === from)) return;
    const id = `e_${Math.random().toString(36).slice(2, 9)}`;
    onChange({ ...graph, edges: [...graph.edges, { id, from, to }] });
  }
  function removeEdge(id: string) {
    onChange({ ...graph, edges: graph.edges.filter((e) => e.id !== id) });
  }

  // --- drag handlers ---
  function onMouseDown(e: React.MouseEvent, id: string) {
    const n = graph.nodes.find((x) => x.id === id); if (!n) return;
    drag.current = { id, offsetX: e.clientX - n.coords.x, offsetY: e.clientY - n.coords.y };
    setSelected(id);
  }
  useEffect(() => {
    function onMove(e: MouseEvent) {
      if (drag.current) {
        const { id, offsetX, offsetY } = drag.current;
        updateNode(id, (n) => ({ ...n, coords: { x: Math.max(0, e.clientX - offsetX), y: Math.max(0, e.clientY - offsetY) } }));
      } else if (connecting && canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect();
        setCursor({ x: e.clientX - rect.left + canvasRef.current.scrollLeft, y: e.clientY - rect.top + canvasRef.current.scrollTop });
      }
    }
    function onUp() { drag.current = null; }
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graph, connecting]);

  return (
    <div className="flex h-full">
      <div className="relative flex-1 overflow-auto canvas-bg" ref={canvasRef}
        onClick={() => { setSelected(null); setConnecting(null); }}>
        {/* SVG edge layer */}
        <svg className="absolute left-0 top-0" width="3000" height="3000" pointerEvents="none">
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#06b6d4" />
            </marker>
          </defs>
          {graph.edges.map((e) => {
            const from = graph.nodes.find((n) => n.id === e.from);
            const to   = graph.nodes.find((n) => n.id === e.to);
            if (!from || !to) return null;
            const x1 = from.coords.x + NODE_W / 2;
            const y1 = from.coords.y + NODE_H_MIN;
            const x2 = to.coords.x   + NODE_W / 2;
            const y2 = to.coords.y;
            const dy = Math.max(40, (y2 - y1) / 2);
            const d = `M ${x1} ${y1} C ${x1} ${y1 + dy}, ${x2} ${y2 - dy}, ${x2} ${y2}`;
            return (
              <g key={e.id} pointerEvents="visiblePainted">
                <path d={d} stroke="#06b6d4" strokeWidth="2" fill="none" markerEnd="url(#arrow)" />
                {/* Invisible wider hit area for clicking the edge to remove */}
                <path d={d} stroke="transparent" strokeWidth="14" fill="none"
                  style={{ cursor: 'pointer' }}
                  onClick={(ev) => { ev.stopPropagation(); removeEdge(e.id); }}>
                  <title>Click to remove edge</title>
                </path>
              </g>
            );
          })}
          {/* In-progress connection line */}
          {connecting && cursor && (() => {
            const from = graph.nodes.find((n) => n.id === connecting);
            if (!from) return null;
            const x1 = from.coords.x + NODE_W / 2;
            const y1 = from.coords.y + NODE_H_MIN;
            return <path d={`M ${x1} ${y1} L ${cursor.x} ${cursor.y}`} stroke="#06b6d4" strokeWidth="2" strokeDasharray="6 4" fill="none" />;
          })()}
        </svg>

        {/* Nodes */}
        {graph.nodes.map((n) => {
          const entry = catalog.find((c) => c.kind === n.kind);
          const cat = entry?.category ?? 'action';
          const stripe = cat === 'trigger' ? '#16a34a' : cat === 'ai' ? '#9333ea' : cat === 'transform' ? '#d97706' : '#0284c7';
          const isSel = selected === n.id;
          return (
            <div key={n.id}
              onClick={(e) => { e.stopPropagation(); if (connecting && connecting !== n.id) { tryConnect(connecting, n.id); setConnecting(null); } else setSelected(n.id); }}
              className={clsx(
                'absolute rounded-xl border bg-white shadow-soft transition-shadow select-none',
                isSel ? 'border-indigo-500 ring-2 ring-indigo-200' : 'border-line hover:border-indigo-300',
              )}
              style={{ left: n.coords.x, top: n.coords.y, width: NODE_W }}
            >
              <div onMouseDown={(e) => onMouseDown(e, n.id)} className="flex items-center gap-2 cursor-move rounded-t-xl px-3 py-2 border-b border-line"
                style={{ borderTop: `3px solid ${stripe}` }}>
                <div className="flex h-6 w-6 items-center justify-center rounded text-white text-[10px] font-semibold" style={{ background: stripe }}>
                  {(entry?.name ?? n.kind)[0].toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[12.5px] font-semibold">{n.name}</div>
                  <div className="truncate text-[10.5px] text-muted">{entry?.name ?? n.kind}</div>
                </div>
                <button onClick={(e) => { e.stopPropagation(); removeNode(n.id); }} className="btn-ghost btn-xs text-danger"><Trash2 className="h-3 w-3" /></button>
              </div>
              <div className="px-3 py-2 text-[11.5px] text-muted">
                {entry?.description?.slice(0, 80) ?? ''}
              </div>
              {/* bottom port */}
              <button
                onClick={(e) => { e.stopPropagation(); setConnecting(connecting === n.id ? null : n.id); }}
                className={clsx(
                  'absolute -bottom-2 left-1/2 -translate-x-1/2 h-4 w-4 rounded-full border-2 border-white',
                  connecting === n.id ? 'bg-indigo-600 ring-2 ring-indigo-300' : 'bg-cyan-500',
                )}
                title="Drag to connect"
              />
            </div>
          );
        })}

        {graph.nodes.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-muted">
            <div className="rounded-xl border-2 border-dashed border-indigo-300 bg-white/70 p-6">
              <h3 className="font-semibold text-ink-800">Empty workflow</h3>
              <p className="text-[12.5px]">Add a trigger node to begin. Click "Add node".</p>
            </div>
          </div>
        )}

        {/* Floating add button */}
        <button onClick={(e) => { e.stopPropagation(); setPaletteOpen(true); }}
          className="fixed bottom-6 right-6 inline-flex h-12 w-12 items-center justify-center rounded-full bg-indigo-600 text-white shadow-glow hover:bg-indigo-700">
          <Plus className="h-5 w-5" />
        </button>
        {paletteOpen && <NodePalette catalog={catalog} onPick={addNode} onClose={() => setPaletteOpen(false)} />}
      </div>

      {/* Settings panel */}
      <aside className="w-[360px] shrink-0 border-l border-line bg-white">
        {!selectedNode ? (
          <div className="p-6 text-[13px] text-muted">
            Select a node to edit its settings, or click <strong className="text-ink-800">+</strong> to add one.
          </div>
        ) : (
          <NodeForm
            node={selectedNode}
            entry={selectedEntry}
            onChange={(patch) => updateNode(selectedNode.id, (n) => ({ ...n, ...patch }))}
            onClose={() => setSelected(null)}
          />
        )}
      </aside>
    </div>
  );
}
