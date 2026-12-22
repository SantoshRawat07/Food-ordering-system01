'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CalendarClock, Camera, Expand, Images, ImagePlus, Loader2, Minus, Move3d, Pause, Play, Plus, Rotate3d, Shrink, UtensilsCrossed, X } from 'lucide-react';
import { api, assetUrl, VIEW_SLOTS, type GalleryItem } from '@/lib/api';
import { resizeImage } from '@/lib/image';
import { TablePicker } from '@/components/TablePicker';
import { ErrorBox, Spinner } from '@/components/ui';

const PanoViewer = dynamic(() => import('@/components/cafe3d/PanoViewer'), { ssr: false, loading: () => <Spinner label="Opening the viewer…" /> });

type Tab = 'tour' | 'cafe';

export default function Explore() {
  const [tab, setTab] = useState<Tab>('tour');
  const [sel, setSel] = useState<number | null>(null);
  return (
    <div>
      <section className="relative overflow-hidden rounded-b-[2.5rem] bg-coffee-900 text-white md:rounded-b-[3.5rem]">
        <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-coffee-600/40 blur-3xl" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/foodzero/leaf1.svg" alt="" aria-hidden className="pointer-events-none absolute -right-6 bottom-0 hidden w-52 opacity-40 md:block" />
        <div className="relative mx-auto max-w-7xl px-5 pb-16 pt-8 md:px-8 md:pb-16 md:pt-9 lg:pb-24 lg:pt-14">
          <p className="font-display text-lg text-coffee-300">Virtual visit</p>
          <h1 className="mt-1 max-w-3xl text-3xl leading-tight sm:text-4xl lg:text-6xl">Step inside before you arrive</h1>
          <p className="mt-3 max-w-2xl text-white/80">Walk from the street to the counter, the seating areas and the top floor — then order your food and come hungry.</p>
        </div>
      </section>

      <div className="relative z-10 mx-auto -mt-9 max-w-7xl px-5 pb-12 md:px-8">
        <div className="card mb-5 flex w-full gap-1 p-1.5 text-sm font-semibold sm:inline-flex sm:w-auto" role="tablist">
          <button role="tab" aria-selected={tab === 'tour'} className={`flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-2.5 transition sm:flex-none sm:px-5 ${tab === 'tour' ? 'bg-coffee-900 text-white shadow' : 'text-coffee-800 hover:bg-coffee-50'}`} onClick={() => setTab('tour')}><Rotate3d className="size-4" />Guided 360° tour</button>
          <button role="tab" aria-selected={tab === 'cafe'} className={`flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-2.5 transition sm:flex-none sm:px-5 ${tab === 'cafe' ? 'bg-coffee-900 text-white shadow' : 'text-coffee-800 hover:bg-coffee-50'}`} onClick={() => setTab('cafe')}><Move3d className="size-4" />3D café &amp; tables</button>
        </div>

        {tab === 'tour' ? <VirtualTour /> : (
          <TablePicker
            selectedId={sel}
            onSelect={setSel}
            action={(t) => (
              <Link href={`/order-ahead?table=${t.id}`} className="btn-primary w-full"><CalendarClock className="size-4" />Pre-order &amp; book table {t.label}</Link>
            )}
          />
        )}
      </div>
    </div>
  );
}

/** Every uploaded image is a stop, in tour order (place order, then upload order). Up to 3 per place. */
function buildStops(items: GalleryItem[]) {
  const label = (g: GalleryItem) => VIEW_SLOTS.find((v) => v.key === g.view)?.label ?? 'Café photo';
  return items.map((g) => ({ id: g.id, alt: label(g), url: assetUrl(g.url) }));
}

function VirtualTour() {
  const [items, setItems] = useState<GalleryItem[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [fov, setFov] = useState(75);
  const [auto, setAuto] = useState(false);
  const [full, setFull] = useState(false);
  const [mine, setMine] = useState<{ url: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => { api<{ items: GalleryItem[] }>('/gallery').then((r) => setItems(r.items)).catch(() => setItems([])); }, []);
  useEffect(() => () => { if (mine) URL.revokeObjectURL(mine.url); }, [mine]);
  useEffect(() => { const f = () => setFull(Boolean(document.fullscreenElement)); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);

  const stops = items ? buildStops(items) : [];
  const n = stops.length;
  const go = useCallback((i: number) => { setMine(null); setIdx(((i % n) + n) % n); }, [n]);
  useEffect(() => {
    if (!auto || n < 2 || mine) return;
    const t = setTimeout(() => setIdx((i) => (i + 1) % n), 9000);
    return () => clearTimeout(t);
  }, [auto, idx, n, mine]);

  const stop = stops[idx] ?? null;
  const url = mine ? mine.url : stop?.url ?? null;
  const last = n > 0 && idx === n - 1;

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null); setBusy(true);
    try {
      if (!file.type.startsWith('image/')) throw new Error('Please choose an image file.');
      const blob = await resizeImage(file, 4096);   // stays on this device — nothing is uploaded
      setMine({ url: URL.createObjectURL(blob), name: file.name }); setAuto(false);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  }
  const toggleFull = () => { if (document.fullscreenElement) document.exitFullscreen(); else frameRef.current?.requestFullscreen?.(); };

  if (items === null) return <Spinner label="Loading the tour…" />;

  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_330px]">
        <div ref={frameRef} className="relative h-[62dvh] min-h-[380px] overflow-hidden rounded-[2rem] bg-coffee-950 shadow-2xl ring-1 ring-coffee-900/10 lg:h-[640px]">
          {url ? (
            <>
              <div key={url} className="size-full animate-pop"><PanoViewer url={url} fov={fov} /></div>
              <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/50 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/75 to-transparent" />

              <div className="absolute left-4 top-4 flex items-center gap-2">
                <span className="rounded-full bg-white/95 px-3.5 py-1.5 text-xs font-bold text-coffee-900 shadow-lg">{mine ? 'My photo' : `${idx + 1} / ${n}`}</span>
                <span className="hidden rounded-full bg-black/45 px-3 py-1.5 text-xs font-medium text-white backdrop-blur sm:inline">Drag to look around</span>
              </div>
              <div className="absolute right-4 top-4 flex items-center gap-2">
                {n > 1 && !mine && (
                  <button onClick={() => setAuto((a) => !a)} aria-pressed={auto} className="flex h-10 items-center gap-1.5 rounded-full bg-white/95 px-3.5 text-xs font-bold text-coffee-900 shadow-lg hover:bg-white">
                    {auto ? <Pause className="size-4" /> : <Play className="size-4" />}<span className="hidden sm:inline">{auto ? 'Pause tour' : 'Auto tour'}</span>
                  </button>
                )}
                <div className="flex overflow-hidden rounded-full bg-white/95 shadow-lg">
                  <button className="grid size-10 place-items-center hover:bg-coffee-50" aria-label="Zoom in" onClick={() => setFov((f) => Math.max(35, f - 10))}><Plus className="size-4" /></button>
                  <button className="grid size-10 place-items-center border-l border-coffee-100 hover:bg-coffee-50" aria-label="Zoom out" onClick={() => setFov((f) => Math.min(100, f + 10))}><Minus className="size-4" /></button>
                </div>
                <button onClick={toggleFull} className="grid size-10 place-items-center rounded-full bg-white/95 shadow-lg hover:bg-white" aria-label={full ? 'Exit full screen' : 'Full screen'}>{full ? <Shrink className="size-4" /> : <Expand className="size-4" />}</button>
              </div>

              <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-3 text-white sm:inset-x-4 sm:bottom-4">
                <div>
                  {mine && <button className="flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-2 text-xs font-semibold text-coffee-900 shadow-lg" onClick={() => setMine(null)}><X className="size-4" />Close my photo</button>}
                </div>
                <div className="flex items-center gap-2">
                  {n > 1 && !mine && (
                    <>
                      <button onClick={() => go(idx - 1)} className="grid size-11 place-items-center rounded-full bg-white/95 text-coffee-900 shadow-lg hover:bg-white" aria-label="Previous place"><ArrowLeft className="size-5" /></button>
                      {last
                        ? <Link href="/order-ahead" className="btn btn-lg !py-2.5 bg-coffee-500 text-white shadow-lg hover:bg-coffee-400"><UtensilsCrossed className="size-4" />Order food</Link>
                        : <button onClick={() => go(idx + 1)} className="btn !py-2.5 bg-white text-coffee-900 shadow-lg hover:bg-coffee-100">Next<ArrowRight className="size-4" /></button>}
                    </>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="grid h-full place-items-center p-8 text-center text-coffee-100">
              <div className="max-w-sm">
                <Images className="mx-auto mb-4 size-12 text-coffee-300" />
                <h2 className="text-2xl text-white">The tour is being prepared</h2>
                <p className="mt-2 text-sm text-white/75">The café hasn’t added its photos yet. Meanwhile, look around the 3D café, or try the viewer with a photo of your own.</p>
              </div>
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <div className="card p-4">
            <h2 className="text-2xl">The tour</h2>
            <p className="mt-0.5 text-sm text-stone-500">{n ? `${n} photo${n > 1 ? 's' : ''} to explore` : 'Photos coming soon'}</p>
            {n > 0 && (
              <ol className="mt-4 grid grid-cols-3 gap-2">
                {stops.map((s, i) => {
                  const active = !mine && i === idx;
                  return (
                    <li key={s.id}>
                      <button onClick={() => go(i)} aria-current={active ? 'step' : undefined} aria-label={`${s.alt} ${i + 1}`}
                        className={`relative block aspect-square w-full overflow-hidden rounded-2xl ring-2 transition ${active ? 'ring-coffee-700' : 'ring-transparent hover:ring-coffee-300'}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={s.url} alt="" loading="lazy" className="size-full object-cover" />
                        <span className={`absolute left-1.5 top-1.5 grid size-5 place-items-center rounded-full text-[10px] font-bold ${active ? 'bg-coffee-900 text-white' : 'bg-white/90 text-coffee-800'}`}>{i + 1}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          <div className="rounded-3xl bg-coffee-900 p-5 text-white">
            <h2 className="text-2xl">Like what you see?</h2>
            <p className="mt-1 text-sm text-white/75">Choose your food, pick the table you just saw, and we’ll have it ready when you arrive.</p>
            <Link href="/order-ahead" className="btn btn-lg mt-4 w-full bg-white text-coffee-900 hover:bg-coffee-100"><CalendarClock className="size-5" />Order &amp; book a table</Link>
            <Link href="/menu" className="mt-2 block text-center text-sm text-white/80 underline-offset-4 hover:underline">Or browse the menu</Link>
          </div>

          <details className="card p-4">
            <summary className="flex cursor-pointer items-center gap-2 text-sm font-bold"><Camera className="size-4 text-coffee-600" />Try your own photo</summary>
            <p className="mt-2 text-xs text-stone-600">A 360° panorama (2:1) opens as a full sphere; any other photo is wrapped around you. It never leaves your device.</p>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
            <button className="btn-outline mt-3 w-full" disabled={busy} onClick={() => fileRef.current?.click()}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <ImagePlus className="size-4" />}Choose a photo
            </button>
            {error && <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>}
          </details>
        </aside>
      </div>
    </div>
  );
}
