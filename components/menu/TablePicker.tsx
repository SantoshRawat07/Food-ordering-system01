'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Armchair, Eye, EyeOff, Hand, MousePointerClick, Move3d, Sparkles, Users, X } from 'lucide-react';
import { api, assetUrl, listen, type GalleryItem } from '@/lib/api';
import { useCafe } from '@/lib/cafe';
import type { CafeTable, TableStatus } from '@/lib/types';
import type { BoardRow } from '@/components/cafe3d/textures';
import type { GalleryPhoto } from '@/components/cafe3d/CafeScene';
import { Spinner } from '@/components/ui';

const CafeScene = dynamic(() => import('@/components/cafe3d/CafeScene'), { ssr: false, loading: () => <Spinner label="Building the café…" /> });

const STATUS: Record<TableStatus, { label: string; dot: string; chip: string }> = {
  available: { label: 'Available', dot: 'bg-green-500', chip: 'bg-green-100 text-green-800' },
  occupied: { label: 'Occupied now', dot: 'bg-red-500', chip: 'bg-red-100 text-red-700' },
  reserved: { label: 'Reserved', dot: 'bg-amber-500', chip: 'bg-amber-100 text-amber-800' },
};

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

export function TablePicker({ at, selectedId, onSelect, action, heightClass = 'h-[52dvh] min-h-[340px] lg:h-[620px]' }: {
  at?: string | null;
  selectedId: number | null;
  onSelect: (id: number | null) => void;
  action?: (t: CafeTable) => ReactNode;
  heightClass?: string;
}) {
  const [tables, setTables] = useState<CafeTable[]>([]);
  const [seatId, setSeatId] = useState<number | null>(null);
  const [gl, setGl] = useState<boolean | null>(null);
  const [wide, setWide] = useState(false); // the 3D café is hidden on phones
  useEffect(() => { const q = window.matchMedia('(min-width: 768px)'); const f = () => setWide(q.matches); f(); q.addEventListener('change', f); return () => q.removeEventListener('change', f); }, []);
  const [minSeats, setMinSeats] = useState(0);
  const [hintGone, setHintGone] = useState(false);
  const [gallery, setGallery] = useState<GalleryItem[]>([]);
  const { menu, money } = useCafe();
  const panelRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selectedId != null && window.matchMedia('(max-width: 1023px)').matches) panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [selectedId]);

  // photos the café uploaded hang on the walls of the 3D café
  useEffect(() => { api<{ items: GalleryItem[] }>('/gallery').then((r) => setGallery(r.items)).catch(() => {}); }, []);
  const photos = useMemo<GalleryPhoto[]>(
    () => [...gallery].sort((a, b) => Number(a.kind === 'panorama') - Number(b.kind === 'panorama')).map((g) => ({ id: g.id, url: assetUrl(g.url), title: g.title })),
    [gallery],
  );
  const board = useMemo<BoardRow[]>(
    () => menu.filter((m) => m.popular).slice(0, 8).map((m) => ({ name: m.name, price: money(m.price) })),
    [menu, money],
  );

  useEffect(() => setGl(hasWebGL()), []);

  useEffect(() => {
    let alive = true;
    const load = () => api<{ tables: CafeTable[] }>(`/tables${at ? `?at=${encodeURIComponent(at)}` : ''}`).then((r) => alive && setTables(r.tables)).catch(() => {});
    load();
    const stop = listen('/tables/stream', { changed: load });
    const poll = setInterval(load, 30_000);
    return () => { alive = false; stop(); clearInterval(poll); };
  }, [at]);

  const selected = tables.find((t) => t.id === selectedId) ?? null;
  const seat = tables.find((t) => t.id === seatId) ?? null;
  const list = useMemo(() => tables.filter((t) => t.seats >= minSeats), [tables, minSeats]);

  const hop = (dir: 1 | -1) => {
    if (!seat) return;
    const i = tables.findIndex((t) => t.id === seat.id);
    const next = tables[(i + dir + tables.length) % tables.length];
    setSeatId(next.id); onSelect(next.id);
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className={`relative hidden overflow-hidden rounded-3xl border border-coffee-100 bg-coffee-50 shadow-soft md:block ${heightClass}`}>
        {gl === false ? (
          <div className="grid h-full place-items-center p-8 text-center text-sm text-stone-600">
            <div><Armchair className="mx-auto mb-3 size-10 text-coffee-600" />3D view isn’t supported on this device.<br />Pick a table from the list instead.</div>
          </div>
        ) : gl && wide ? (
          <CafeScene tables={tables} selectedId={selectedId} seatId={seatId} onSelect={onSelect} photos={photos} board={board} />
        ) : null}

        {/* top-left: mode */}
        {gl && (
          <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
            <div className="pointer-events-auto flex rounded-xl bg-white/95 p-1 text-xs font-semibold shadow-lg backdrop-blur">
              <button className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${!seat ? 'bg-coffee-600 text-white' : 'text-coffee-900 hover:bg-coffee-50'}`} onClick={() => setSeatId(null)}><Move3d className="size-4" />Overview</button>
              <button
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 ${seat ? 'bg-coffee-600 text-white' : 'text-coffee-900 hover:bg-coffee-50'} disabled:opacity-40`}
                disabled={!selected} onClick={() => selected && setSeatId(selected.id)}
                title={selected ? 'See the café from this table' : 'Select a table first'}
              ><Eye className="size-4" />From seat</button>
            </div>
            {seat && (
              <button className="pointer-events-auto flex items-center gap-1.5 rounded-xl bg-white/95 px-3 py-2 text-xs font-semibold text-coffee-900 shadow-lg" onClick={() => setSeatId(null)}><EyeOff className="size-4" />Exit seat view</button>
            )}
          </div>
        )}

        {/* seat hopper */}
        {gl && seat && (
          <div className="absolute inset-x-0 bottom-4 flex justify-center">
            <div className="flex items-center gap-1 rounded-full bg-white/95 p-1 shadow-xl backdrop-blur">
              <button onClick={() => hop(-1)} className="grid size-9 place-items-center rounded-full hover:bg-coffee-50" aria-label="Previous table"><ArrowLeft className="size-4" /></button>
              <div className="px-3 text-center text-xs leading-tight">
                <p className="font-bold text-coffee-900">Sitting at {seat.label}</p>
                <p className="text-stone-500">{seat.zone} · {STATUS[seat.status].label}</p>
              </div>
              <button onClick={() => hop(1)} className="grid size-9 place-items-center rounded-full hover:bg-coffee-50" aria-label="Next table"><ArrowRight className="size-4" /></button>
            </div>
          </div>
        )}

        {/* hint + legend */}
        {gl && !seat && (
          <>
            {!hintGone && (
              <button onClick={() => setHintGone(true)} className="absolute bottom-12 left-3 flex items-center gap-2 rounded-xl bg-coffee-900/85 px-3 py-2 text-left text-xs text-white shadow-lg backdrop-blur sm:bottom-14">
                <Hand className="size-4 shrink-0" /><span>Drag to rotate · pinch/scroll to zoom<br />Tap a table, then “From seat”</span><X className="size-3.5 shrink-0 opacity-70" />
              </button>
            )}
            <div className="absolute bottom-3 left-3 flex flex-wrap gap-x-3 gap-y-1 rounded-xl bg-white/90 px-3 py-1.5 text-[11px] font-semibold text-stone-700 shadow backdrop-blur">
              {(Object.keys(STATUS) as TableStatus[]).map((s) => <span key={s} className="flex items-center gap-1.5"><span className={`size-2.5 rounded-full ${STATUS[s].dot}`} />{STATUS[s].label}</span>)}
            </div>
          </>
        )}
        {gl && seat && <p className="pointer-events-none absolute left-3 top-14 flex items-center gap-1.5 rounded-lg bg-coffee-900/80 px-2.5 py-1.5 text-[11px] font-medium text-white backdrop-blur"><Hand className="size-3.5" />Drag to look around</p>}
      </div>

      {/* side panel */}
      <div ref={panelRef} className="scroll-mb-24 space-y-3">
        {selected ? (
          <div className="card animate-pop p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="grid size-12 place-items-center rounded-2xl bg-coffee-600 text-lg font-extrabold text-white">{selected.label}</span>
                <div>
                  <h3 className="font-bold leading-tight">{selected.zone} table</h3>
                  <p className="flex items-center gap-1 text-xs text-stone-500"><Users className="size-3.5" />Seats {selected.seats}</p>
                </div>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS[selected.status].chip}`}>{STATUS[selected.status].label}</span>
            </div>
            <p className="mt-3 text-sm text-stone-600">{selected.blurb}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {selected.features.map((f) => <span key={f} className="inline-flex items-center gap-1 rounded-full bg-coffee-50 px-2.5 py-1 text-xs font-medium text-coffee-800"><Sparkles className="size-3" />{f}</span>)}
            </div>
            <div className="mt-4 space-y-2">
              {gl && (
                <button className={seat?.id === selected.id ? 'btn-outline w-full' : 'btn-soft w-full'} onClick={() => setSeatId(seat?.id === selected.id ? null : selected.id)}>
                  {seat?.id === selected.id ? <><EyeOff className="size-4" />Back to overview</> : <><Eye className="size-4" />See the view from this seat</>}
                </button>
              )}
              {action?.(selected)}
            </div>
          </div>
        ) : (
          <div className="card flex items-center gap-3 p-4 text-sm text-stone-600">
            <MousePointerClick className="size-6 shrink-0 text-coffee-600" />
            <p><b className="text-coffee-900">Choose a table.</b> Tap one in the 3D café, or pick from the list. Then look around from the seat to check the view.</p>
          </div>
        )}

        <div className="card p-3">
          <div className="mb-2 flex items-center justify-between px-1">
            <h3 className="text-sm font-bold">All tables</h3>
            <div className="flex gap-1">
              {[0, 2, 4, 6].map((n) => (
                <button key={n} className={`rounded-full px-2.5 py-1 text-xs font-semibold ${minSeats === n ? 'bg-coffee-600 text-white' : 'bg-coffee-50 text-coffee-800 hover:bg-coffee-100'}`} onClick={() => setMinSeats(n)}>{n === 0 ? 'Any' : `${n}+`}</button>
              ))}
            </div>
          </div>
          <ul className="grid max-h-72 grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
            {list.map((t) => (
              <li key={t.id}>
                <button
                  onClick={() => onSelect(t.id)}
                  className={`flex w-full items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${t.id === selectedId ? 'border-coffee-600 bg-coffee-50' : 'border-coffee-100 hover:bg-coffee-50/60'}`}
                  aria-pressed={t.id === selectedId}
                >
                  <span className={`size-2.5 shrink-0 rounded-full ${STATUS[t.status].dot}`} />
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block text-sm font-bold">{t.label}</span>
                    <span className="block truncate text-[11px] text-stone-500">{t.zone} · {t.seats} seats</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
