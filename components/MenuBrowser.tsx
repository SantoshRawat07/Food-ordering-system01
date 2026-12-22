'use client';

import { useMemo, useState } from 'react';
import { Clock, LayoutGrid, Leaf, List, Minus, Plus, Search, Sparkles, X } from 'lucide-react';
import { imageSrc } from '@/lib/api';
import { useCafe } from '@/lib/cafe';
import { FoodIcon } from '@/lib/icons';
import type { MenuItem } from '@/lib/types';

const TILE: Record<string, string> = {
  coffee: 'bg-amber-100 text-amber-900', tea: 'bg-lime-100 text-lime-800', cold: 'bg-sky-100 text-sky-800',
  breakfast: 'bg-yellow-100 text-yellow-800', mains: 'bg-orange-100 text-orange-800', snacks: 'bg-red-100 text-red-800',
  dessert: 'bg-rose-100 text-rose-700',
};

/** Real photo when we have one, a coloured icon tile otherwise (or if the file is missing). */
function Thumb({ item, className = '' }: { item: MenuItem; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (!item.image || broken) {
    return (
      <div className={`grid place-items-center ${TILE[item.category] ?? 'bg-coffee-100 text-coffee-800'} ${className}`}>
        <FoodIcon name={item.icon} className="size-8" />
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={imageSrc(item.image)} alt={item.name} loading="lazy" decoding="async" onError={() => setBroken(true)} className={`object-cover ${className}`} />;
}

function VegMark({ veg }: { veg: boolean }) {
  return (
    <span title={veg ? 'Vegetarian' : 'Non-vegetarian'} className={`grid size-5 place-items-center rounded-[5px] border-2 bg-white ${veg ? 'border-green-600' : 'border-red-600'}`}>
      <span className={`size-2 rounded-full ${veg ? 'bg-green-600' : 'bg-red-600'}`} />
    </span>
  );
}

function Qty({ item, overlay = false }: { item: MenuItem; overlay?: boolean }) {
  const { qtyOf, add, dec } = useCafe();
  const qty = qtyOf(item.id);
  if (qty === 0) {
    return (
      <button onClick={() => add(item.id)} className={`inline-flex items-center gap-1 rounded-full bg-coffee-900 px-3.5 py-2 text-sm font-semibold text-white shadow-md transition hover:bg-coffee-700 active:scale-95 ${overlay ? '' : ''}`} aria-label={`Add ${item.name}`}>
        <Plus className="size-4" />Add
      </button>
    );
  }
  return (
    <div className="inline-flex items-center gap-1 rounded-full bg-coffee-600 p-0.5 text-white shadow-md">
      <button onClick={() => dec(item.id)} className="grid size-9 place-items-center rounded-full hover:bg-coffee-700 sm:size-8" aria-label={`Remove one ${item.name}`}><Minus className="size-4" /></button>
      <span className="min-w-5 text-center text-sm font-bold tabular-nums">{qty}</span>
      <button onClick={() => add(item.id)} className="grid size-9 place-items-center rounded-full hover:bg-coffee-700 sm:size-8" aria-label={`Add one more ${item.name}`}><Plus className="size-4" /></button>
    </div>
  );
}

function ItemCard({ item, list }: { item: MenuItem; list: boolean }) {
  const { money, qtyOf } = useCafe();
  const qty = qtyOf(item.id);
  if (list) {
    return (
      <article className={`card flex items-center gap-3 p-2.5 transition ${qty ? 'ring-2 ring-coffee-500/60' : ''}`}>
        <Thumb item={item} className="size-20 shrink-0 rounded-2xl" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2"><VegMark veg={item.veg} /><h3 className="truncate font-semibold leading-tight">{item.name}</h3></div>
          <p className="mt-0.5 line-clamp-1 text-xs text-stone-500">{item.desc}</p>
          <p className="mt-1 text-sm font-bold text-coffee-700">{money(item.price)} <span className="ml-1 text-[11px] font-medium text-stone-400">· {item.prep} min</span></p>
        </div>
        <Qty item={item} />
      </article>
    );
  }
  return (
    <article className={`card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg ${qty ? 'ring-2 ring-coffee-500/60' : ''}`}>
      <div className="relative aspect-[5/4] overflow-hidden bg-coffee-50">
        <Thumb item={item} className="size-full transition duration-500 group-hover:scale-105" />
        <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5"><VegMark veg={item.veg} />{item.popular && <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-bold text-coffee-800 shadow"><Sparkles className="size-3 text-amber-500" />Popular</span>}</div>
        <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur"><Clock className="size-3" />{item.prep} min</span>
      </div>
      <div className="flex flex-1 flex-col p-3 sm:p-3.5">
        <h3 className="text-base leading-tight sm:text-lg">{item.name}</h3>
        <p className="mt-1 line-clamp-2 text-xs leading-snug text-stone-500 sm:text-[13px]">{item.desc}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          <span className="font-display text-base text-coffee-700 sm:text-lg">{money(item.price)}</span>
          <Qty item={item} />
        </div>
      </div>
    </article>
  );
}

export function MenuBrowser({ cols = 'lg:grid-cols-3 xl:grid-cols-4' }: { cols?: string }) {
  const { menu, categories } = useCafe();
  const [cat, setCat] = useState<string>('all');
  const [q, setQ] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [list, setList] = useState(false);

  const items = useMemo(() => {
    const s = q.trim().toLowerCase();
    return menu.filter((m) => (cat === 'all' || m.category === cat) && (!vegOnly || m.veg) && (!s || (m.name + ' ' + m.desc).toLowerCase().includes(s)));
  }, [menu, cat, q, vegOnly]);

  const groups = useMemo(
    () => categories.map((c) => ({ c, list: items.filter((i) => i.category === c.id) })).filter((g) => g.list.length),
    [categories, items],
  );
  const countIn = (id: string) => menu.filter((m) => (!vegOnly || m.veg) && m.category === id).length;

  return (
    <section aria-label="Menu">
      <div className="sticky top-16 z-30 -mx-5 border-b border-coffee-100 bg-white/90 px-5 pb-3 pt-3 backdrop-blur md:top-20 md:-mx-8 md:px-8">
        <div className="mb-2.5 flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-coffee-700/60" />
            <input className="input !rounded-full !pl-10 !pr-9" placeholder="Search coffee, momo, cake…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the menu" />
            {q && <button onClick={() => setQ('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700" aria-label="Clear search"><X className="size-4" /></button>}
          </div>
          <button className={`chip shrink-0 ${vegOnly ? '!border-green-600 !bg-green-600 !text-white' : ''}`} aria-pressed={vegOnly} onClick={() => setVegOnly((v) => !v)}>
            <Leaf className="size-4" /><span className="hidden sm:inline">Veg only</span>
          </button>
          <div className="hidden overflow-hidden rounded-full border border-coffee-200 bg-white sm:flex" role="group" aria-label="Layout">
            <button aria-pressed={!list} onClick={() => setList(false)} className={`grid size-10 place-items-center ${!list ? 'bg-coffee-900 text-white' : 'text-coffee-800 hover:bg-coffee-50'}`} aria-label="Grid view"><LayoutGrid className="size-4" /></button>
            <button aria-pressed={list} onClick={() => setList(true)} className={`grid size-10 place-items-center ${list ? 'bg-coffee-900 text-white' : 'text-coffee-800 hover:bg-coffee-50'}`} aria-label="List view"><List className="size-4" /></button>
          </div>
        </div>
        <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5 md:-mx-8 md:px-8">
          <button className={`chip shrink-0 ${cat === 'all' ? 'chip-active' : ''}`} onClick={() => setCat('all')}>All<span className="text-xs opacity-70">{menu.filter((m) => !vegOnly || m.veg).length}</span></button>
          {categories.map((c) => (
            <button key={c.id} className={`chip shrink-0 ${cat === c.id ? 'chip-active' : ''}`} onClick={() => setCat(c.id)}>
              <FoodIcon name={c.icon} className="size-4" />{c.name}<span className="text-xs opacity-70">{countIn(c.id)}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6 space-y-10">
        {groups.map(({ c, list: gl }) => (
          <div key={c.id}>
            {cat === 'all' && (
              <h2 className="mb-4 flex items-center gap-3 text-2xl text-coffee-900 lg:text-3xl">
                {c.name}<span className="font-sans text-sm font-medium text-stone-400">{gl.length} items</span>
                <span className="h-0 flex-1 border-t-[3px] border-dotted border-coffee-200" />
              </h2>
            )}
            <div className={`grid gap-3 sm:gap-4 ${list ? 'md:grid-cols-2' : `grid-cols-2 sm:grid-cols-3 md:grid-cols-4 ${cols}`}`}>{gl.map((i) => <ItemCard key={i.id} item={i} list={list} />)}</div>
          </div>
        ))}
      </div>
      {items.length === 0 && (
        <div className="grid place-items-center gap-3 py-20 text-center text-stone-500">
          <Search className="size-10 text-coffee-300" />
          <p>Nothing matches your search.</p>
          <button className="btn-soft" onClick={() => { setQ(''); setCat('all'); setVegOnly(false); }}>Clear filters</button>
        </div>
      )}
    </section>
  );
}
