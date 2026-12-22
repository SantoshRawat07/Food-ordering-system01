'use client';

import { useId, useState, type ReactNode } from 'react';
import { Table2, BarChart3 } from 'lucide-react';

/* Lightweight HTML/CSS charts: responsive without measuring, thin marks (<= 24 px), 4 px rounded data ends,
   hairline grid, hover tooltips, a legend whenever there are 2+ series and a table view for every chart. */

/** Axis top = four round steps (1, 2, 2.5, 3, 4, 5, 6, 8 × 10ⁿ) so every tick label is a clean number. */
const niceStep = (raw: number) => {
  if (raw <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(raw));
  const f = raw / p;
  return ([1, 2, 2.5, 3, 4, 5, 6, 8, 10].find((x) => f <= x) ?? 10) * p;
};
const nice = (max: number) => niceStep(max / 4) * 4;
export const compact = (n: number) => (n >= 1_000_000 ? `${+(n / 1_000_000).toFixed(1)}M` : n >= 10_000 ? `${Math.round(n / 1000)}K` : n >= 1000 ? `${+(n / 1000).toFixed(1)}K` : String(Math.round(n)));

export const SERIES = { primary: '#7b4e2d', soft: '#d0b08a', amber: '#f2a600', stone: '#a8a29e', green: '#16a34a', red: '#dc2626', sky: '#0ea5e9' };

export function ChartCard({ title, subtitle, legend, table, children, className = '' }: {
  title: string; subtitle?: string; className?: string;
  legend?: { label: string; color: string }[];
  table?: { head: string[]; rows: (string | number)[][] };
  children: ReactNode;
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart');
  return (
    <section className={`card flex flex-col p-4 sm:p-5 ${className}`}>
      <header className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-bold leading-tight">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-stone-500">{subtitle}</p>}
        </div>
        {table && (
          <div className="flex shrink-0 rounded-lg bg-coffee-50 p-0.5">
            <button onClick={() => setView('chart')} aria-pressed={view === 'chart'} aria-label="Chart view" className={`grid size-7 place-items-center rounded-md ${view === 'chart' ? 'bg-white text-coffee-800 shadow-sm' : 'text-stone-500'}`}><BarChart3 className="size-3.5" /></button>
            <button onClick={() => setView('table')} aria-pressed={view === 'table'} aria-label="Table view" className={`grid size-7 place-items-center rounded-md ${view === 'table' ? 'bg-white text-coffee-800 shadow-sm' : 'text-stone-500'}`}><Table2 className="size-3.5" /></button>
          </div>
        )}
      </header>
      {legend && legend.length > 1 && (
        <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-600">
          {legend.map((l) => <li key={l.label} className="flex items-center gap-1.5"><span className="size-2.5 rounded-[3px]" style={{ background: l.color }} />{l.label}</li>)}
        </ul>
      )}
      {view === 'table' && table ? (
        <div className="max-h-72 overflow-auto rounded-lg border border-coffee-100">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-coffee-50 text-stone-600"><tr>{table.head.map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
            <tbody>{table.rows.map((r, i) => <tr key={i} className="border-t border-coffee-50">{r.map((c, j) => <td key={j} className="px-3 py-1.5 tabular-nums">{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : children}
    </section>
  );
}

/* ------------------------------------------------------------------ vertical bars (optionally stacked) */

export interface BarDatum { label: string; short?: string; parts: { name: string; value: number; color: string }[] }

export function BarChart({ data, format, height = 220, labelEvery = 1 }: { data: BarDatum[]; format: (n: number) => string; height?: number; labelEvery?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const id = useId();
  const totals = data.map((d) => d.parts.reduce((s, p) => s + p.value, 0));
  const top = nice(Math.max(...totals, 0));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => top * f);
  return (
    <div role="img" aria-label="Bar chart" aria-describedby={id}>
      <div className="flex gap-2">
        <div className="relative w-9 shrink-0 text-right text-[10px] tabular-nums text-stone-400" style={{ height }}>
          {ticks.map((t) => <span key={t} className="absolute right-0" style={{ bottom: `${(t / top) * 100}%`, transform: 'translateY(50%)' }}>{compact(t)}</span>)}
        </div>
        <div className="relative flex-1" style={{ height }}>
          {ticks.map((t) => <div key={t} className="absolute inset-x-0 border-t border-coffee-100" style={{ bottom: `${(t / top) * 100}%` }} />)}
          <div className="absolute inset-0 flex items-end gap-[3px]" onMouseLeave={() => setHover(null)}>
            {data.map((d, i) => {
              const total = totals[i];
              return (
                <div key={i} className="relative flex h-full flex-1 items-end justify-center" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0} aria-label={`${d.label}: ${format(total)}`}>
                  <div className={`flex w-full max-w-6 flex-col-reverse gap-[2px] transition-opacity ${hover !== null && hover !== i ? 'opacity-45' : ''}`} style={{ height: `${(total / top) * 100}%` }}>
                    {d.parts.map((p, k) => p.value > 0 && (
                      <div key={p.name} style={{ flexGrow: p.value, background: p.color, minHeight: 2 }} className={k === d.parts.length - 1 || d.parts.slice(k + 1).every((q) => q.value <= 0) ? 'rounded-t-[4px]' : ''} />
                    ))}
                  </div>
                  {hover === i && (
                    <div className={`pointer-events-none absolute bottom-full z-10 mb-2 w-max min-w-28 rounded-xl bg-coffee-950 px-3 py-2 text-xs text-white shadow-xl ${i > data.length * 0.65 ? 'right-0' : i < data.length * 0.35 ? 'left-0' : 'left-1/2 -translate-x-1/2'}`}>
                      <p className="font-semibold">{d.label}</p>
                      {d.parts.length > 1 && d.parts.map((p) => <p key={p.name} className="flex items-center gap-1.5 text-coffee-100"><span className="size-2 rounded-sm" style={{ background: p.color }} />{p.name}: <b className="ml-auto pl-3 tabular-nums text-white">{format(p.value)}</b></p>)}
                      <p className="mt-0.5 border-t border-white/15 pt-0.5 text-coffee-100">Total <b className="float-right pl-3 tabular-nums text-white">{format(total)}</b></p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div className="mt-1.5 flex gap-2 pl-[2.75rem]">
        <div className="flex flex-1 gap-[3px]">
          {data.map((d, i) => <span key={i} className="flex-1 text-center text-[10px] text-stone-500">{i % labelEvery === 0 ? (d.short ?? d.label) : ''}</span>)}
        </div>
      </div>
      <p id={id} className="sr-only">{data.map((d, i) => `${d.label}: ${format(totals[i])}`).join('; ')}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ horizontal bars (rank lists) */

export function HBars({ rows, format, color = SERIES.primary }: { rows: { label: string; value: number; sub?: string }[]; format: (n: number) => string; color?: string }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  if (!rows.length) return <p className="py-8 text-center text-sm text-stone-400">No data yet.</p>;
  return (
    <ul className="space-y-2.5">
      {rows.map((r, i) => (
        <li key={i} className="text-sm">
          <div className="mb-1 flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate font-medium">{r.label}{r.sub && <span className="ml-2 text-xs font-normal text-stone-400">{r.sub}</span>}</span>
            <span className="shrink-0 text-xs font-bold tabular-nums text-coffee-800">{format(r.value)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-coffee-50"><div className="h-full rounded-full" style={{ width: `${(r.value / max) * 100}%`, background: color }} /></div>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ donut */

export function Donut({ slices, centre, sub }: { slices: { label: string; value: number; color: string }[]; centre: string; sub: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const total = slices.reduce((s, x) => s + x.value, 0);
  const R = 42, C = 2 * Math.PI * R, GAP = total ? 1.2 : 0;
  let acc = 0;
  return (
    <div className="flex flex-wrap items-center gap-5">
      <div className="relative size-40 shrink-0">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="img" aria-label={`${sub}: ${slices.map((s) => `${s.label} ${s.value}`).join(', ')}`}>
          <circle cx="50" cy="50" r={R} fill="none" stroke="#f2e6d6" strokeWidth="13" />
          {total > 0 && slices.map((s, i) => {
            const len = (s.value / total) * C;
            const el = (
              <circle key={s.label} cx="50" cy="50" r={R} fill="none" stroke={s.color} strokeWidth={hover === i ? 15 : 13}
                strokeDasharray={`${Math.max(0, len - GAP)} ${C}`} strokeDashoffset={-acc} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} className="transition-all" />
            );
            acc += len;
            return el;
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div><p className="text-xl font-extrabold tabular-nums leading-none">{hover !== null ? slices[hover].value : centre}</p><p className="mt-1 text-[11px] text-stone-500">{hover !== null ? slices[hover].label : sub}</p></div>
        </div>
      </div>
      <ul className="min-w-36 flex-1 space-y-1.5 text-sm">
        {slices.map((s, i) => (
          <li key={s.label} className="flex items-center gap-2" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <span className="size-2.5 rounded-[3px]" style={{ background: s.color }} />
            <span className="flex-1">{s.label}</span>
            <b className="tabular-nums">{s.value}</b>
            <span className="w-10 text-right text-xs text-stone-400">{total ? Math.round((s.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ KPI tile */

export function Kpi({ icon: Icon, label, value, delta, tone = 'coffee' }: { icon: typeof BarChart3; label: string; value: ReactNode; delta?: number | null; tone?: 'coffee' | 'amber' | 'green' | 'sky' }) {
  const tones = { coffee: 'bg-coffee-100 text-coffee-700', amber: 'bg-amber-100 text-amber-700', green: 'bg-green-100 text-green-700', sky: 'bg-sky-100 text-sky-700' };
  return (
    <div className="card flex items-center gap-3.5 p-4">
      <span className={`grid size-11 shrink-0 place-items-center rounded-2xl ${tones[tone]}`}><Icon className="size-5" /></span>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-stone-500">{label}</p>
        <p className="mt-0.5 flex items-baseline gap-2 whitespace-nowrap text-[22px] font-extrabold leading-none tracking-tight tabular-nums">{value}
          {delta !== undefined && delta !== null && <span className={`text-xs font-bold ${delta >= 0 ? 'text-green-700' : 'text-red-600'}`}>{delta >= 0 ? '▲' : '▼'} {Math.abs(delta)}%</span>}
        </p>
      </div>
    </div>
  );
}
