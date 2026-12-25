'use client';

import { useFeedback } from '@/lib/feedback';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, MousePointerClick, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { api } from '@/lib/api';
import type { CafeTable } from '@/lib/types';
import { useDash } from '@/components/dashboard/DashContext';
import { Field, PageHead } from '@/components/dashboard/ui';
import { ErrorBox } from '@/components/ui';

type Row = Omit<CafeTable, 'status'>;
interface Draft { label: string; zone: string; seats: string; shape: Row['shape']; x: number; z: number; facing: string; features: string; blurb: string }
const blank = (): Draft => ({ label: '', zone: 'Centre', seats: '2', shape: 'round', x: 0, z: 1, facing: '0', features: '', blurb: '' });
const FACING = [['0', 'Towards the counter'], ['90', 'Towards the garden'], ['180', 'Towards the entrance'], ['-90', 'Towards the window']];

function size(t: { shape: Row['shape']; seats: number }) {
  if (t.shape === 'long') return { w: 2.6, d: 0.95 };
  if (t.shape === 'square') { const s = t.seats > 2 ? 1.15 : 0.9; return { w: s, d: s }; }
  const r = t.seats > 2 ? 0.68 : 0.5;
  return { w: r * 2, d: r * 2 };
}

export default function FloorAdmin() {
  const { confirm, toast } = useFeedback();
  const { token, guard } = useDash();
  const [tables, setTables] = useState<Row[] | null>(null);
  const [sel, setSel] = useState<number | 'new' | null>(null);
  const [d, setD] = useState<Draft>(blank());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => api<{ tables: Row[] }>('/admin/tables', { token }).then((r) => setTables(r.tables)).catch(guard), [token, guard]);
  useEffect(() => { load(); }, [load]);

  const choose = (t: Row | 'new') => {
    setError(null);
    if (t === 'new') { setSel('new'); setD(blank()); return; }
    setSel(t.id);
    setD({ label: t.label, zone: t.zone, seats: String(t.seats), shape: t.shape, x: t.x, z: t.z, facing: String(t.facing), features: t.features.join(', '), blurb: t.blurb });
  };

  const preview = useMemo(() => {
    if (!tables) return [];
    const list = tables.map((t) => ({ ...t, ghost: false }));
    if (sel === 'new') list.push({ id: -1, label: d.label || '?', zone: d.zone, seats: Number(d.seats) || 2, shape: d.shape, x: d.x, z: d.z, facing: 0, features: [], blurb: '', ghost: true });
    else if (sel !== null) return list.map((t) => (t.id === sel ? { ...t, label: d.label || t.label, seats: Number(d.seats) || t.seats, shape: d.shape, x: d.x, z: d.z } : t));
    return list;
  }, [tables, sel, d]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const round = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(n * 10) / 10));

  function clickMap(e: React.MouseEvent<SVGSVGElement>) {
    if (sel === null) return;
    const svg = e.currentTarget;
    const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
    setD((x) => ({ ...x, x: round(p.x, -6.4, 6.4), z: round(p.y, -3.6, 4.8) }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(null);
    try {
      const body = { ...d, seats: Number(d.seats), facing: Number(d.facing), features: d.features.split(',').map((s) => s.trim()).filter(Boolean) };
      if (sel === 'new') await api('/admin/tables', { body, token });
      else await api(`/admin/tables/${sel}`, { method: 'PUT', body, token });
      await load(); setSel(null);
    } catch (err) { guard(err); setError((err as Error).message); } finally { setBusy(false); }
  }

  async function remove() {
    if (typeof sel !== 'number') return;
    if (!(await confirm({ message: `Delete table ${d.label}? Its printed QR code will stop working.` }))) return;
    setBusy(true); setError(null);
    try { await api(`/admin/tables/${sel}`, { method: 'DELETE', token }); await load(); setSel(null); toast(`Table ${d.label} deleted`); } catch (err) { guard(err); setError((err as Error).message); toast((err as Error).message, 'error'); } finally { setBusy(false); }
  }

  return (
    <div className="mx-auto max-w-7xl">
      <PageHead title="Floor plan" subtitle="Add, move and remove tables — the 3D café and booking update straight away.">
        <button className="btn-primary" onClick={() => choose('new')}><Plus className="size-4" />Add table</button>
      </PageHead>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="card p-3 sm:p-4">
          <svg viewBox="-7.6 -6.1 15.2 12.2" className={`w-full rounded-2xl bg-[#e9d7bb] ${sel !== null ? 'cursor-crosshair' : ''}`} onClick={clickMap} role="img" aria-label="Top-down floor plan of the café">
            <rect x="-7" y="-5.5" width="14" height="11" fill="#d6b88c" stroke="#7b4e2d" strokeWidth="0.15" rx="0.1" />
            <rect x="-6.4" y="-3.6" width="12.8" height="8.4" fill="none" stroke="#7b4e2d" strokeOpacity="0.35" strokeWidth="0.05" strokeDasharray="0.25 0.2" />
            <rect x="-3.2" y="-5.0" width="6.4" height="0.9" fill="#5a3822" rx="0.08" /><text x="0" y="-4.35" fontSize="0.42" textAnchor="middle" fill="#f4ead7" fontWeight="600">Counter</text>
            <text x="-6.85" y="0" fontSize="0.4" fill="#7b4e2d" opacity="0.6" transform="rotate(-90 -6.85 0)" textAnchor="middle">Window</text>
            <text x="6.85" y="0" fontSize="0.4" fill="#7b4e2d" opacity="0.6" transform="rotate(90 6.85 0)" textAnchor="middle">Garden</text>
            <text x="0" y="5.2" fontSize="0.4" fill="#7b4e2d" opacity="0.6" textAnchor="middle">Entrance</text>
            {preview.map((t) => {
              const s = size(t); const active = t.id === sel || t.ghost;
              return (
                <g key={t.id} onClick={(e) => { if (!t.ghost) { e.stopPropagation(); choose(tables!.find((x) => x.id === t.id)!); } }} className="cursor-pointer">
                  {t.shape === 'round'
                    ? <circle cx={t.x} cy={t.z} r={s.w / 2} fill={active ? '#7b4e2d' : '#b98a5a'} stroke="#3a2314" strokeWidth="0.06" />
                    : <rect x={t.x - s.w / 2} y={t.z - s.d / 2} width={s.w} height={s.d} rx="0.1" fill={active ? '#7b4e2d' : '#b98a5a'} stroke="#3a2314" strokeWidth="0.06" />}
                  <text x={t.x} y={t.z + 0.15} fontSize="0.42" textAnchor="middle" fill="#fff" fontWeight="700" pointerEvents="none">{t.label}</text>
                </g>
              );
            })}
          </svg>
          <p className="mt-2 flex items-center gap-2 text-xs text-stone-500"><MousePointerClick className="size-3.5" />{sel === null ? 'Click a table to edit it, or press “Add table”.' : 'Click anywhere inside the dashed area to move the table there.'}</p>
        </section>

        <section className="space-y-3">
          {sel !== null ? (
            <form onSubmit={save} className="card grid animate-pop grid-cols-2 gap-3 p-4">
              <h3 className="col-span-2 font-bold">{sel === 'new' ? 'New table' : `Edit table ${d.label}`}</h3>
              <Field label="Label"><input className="input" required maxLength={6} value={d.label} onChange={(e) => set('label', e.target.value)} placeholder="W4" /></Field>
              <Field label="Seats"><input className="input" type="number" min={1} max={12} required value={d.seats} onChange={(e) => set('seats', e.target.value)} /></Field>
              <Field label="Zone"><input className="input" maxLength={30} value={d.zone} onChange={(e) => set('zone', e.target.value)} /></Field>
              <Field label="Shape"><select className="input" value={d.shape} onChange={(e) => set('shape', e.target.value as Row['shape'])}><option value="round">Round</option><option value="square">Square</option><option value="long">Long</option></select></Field>
              <Field label="Guests look" className="col-span-2"><select className="input" value={d.facing} onChange={(e) => set('facing', e.target.value)}>{FACING.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
              <Field label="X (left–right)"><input className="input" type="number" step="0.1" min={-6.4} max={6.4} value={d.x} onChange={(e) => set('x', Number(e.target.value))} /></Field>
              <Field label="Z (back–front)"><input className="input" type="number" step="0.1" min={-3.6} max={4.8} value={d.z} onChange={(e) => set('z', Number(e.target.value))} /></Field>
              <Field label="Features" hint="Comma separated, e.g. Window view, Quiet" className="col-span-2"><input className="input" value={d.features} onChange={(e) => set('features', e.target.value)} /></Field>
              <Field label="Short description" className="col-span-2"><input className="input" maxLength={140} value={d.blurb} onChange={(e) => set('blurb', e.target.value)} /></Field>
              {error && <div className="col-span-2"><ErrorBox>{error}</ErrorBox></div>}
              <div className="col-span-2 flex gap-2">
                {typeof sel === 'number' && <button type="button" className="btn-danger" onClick={remove} disabled={busy} aria-label="Delete table"><Trash2 className="size-4" /></button>}
                <button type="button" className="btn-outline flex-1" onClick={() => setSel(null)}>Cancel</button>
                <button className="btn-primary flex-1" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />}Save</button>
              </div>
            </form>
          ) : null}

          <div className="card p-3">
            <h3 className="mb-2 px-1 text-sm font-bold">All tables {tables && <span className="font-normal text-stone-400">· {tables.length}</span>}</h3>
            <ul className="grid max-h-[420px] grid-cols-2 gap-1.5 overflow-y-auto">
              {(tables ?? []).map((t) => (
                <li key={t.id}>
                  <button onClick={() => choose(t)} className={`flex w-full items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${t.id === sel ? 'border-coffee-600 bg-coffee-50' : 'border-coffee-100 hover:bg-coffee-50/60'}`}>
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-coffee-700 text-xs font-extrabold text-white">{t.label}</span>
                    <span className="min-w-0 flex-1 leading-tight"><span className="block truncate text-xs font-semibold">{t.zone}</span><span className="flex items-center gap-1 text-[11px] text-stone-500"><Users className="size-3" />{t.seats}</span></span>
                    <Pencil className="size-3.5 text-stone-400" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}
