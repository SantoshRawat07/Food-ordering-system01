'use client';

import { useMemo, useState } from 'react';
import { Clock, Flame, LayoutGrid, Leaf, List, Minus, Plus, Search, Sparkles, X } from 'lucide-react';
import { useCafe } from '@/lib/cafe';
import { FoodIcon } from '@/lib/icons';
import type { MenuItem } from '@/lib/types';
import { Thumb, VegMark } from '@/components/ui/FoodBits';
import { useCartUI } from '@/components/cart/CartUI';
import { useFeedback } from '@/lib/feedback';

function Qty({ item, overlay = false }: { item: MenuItem; overlay?: boolean }) {
  const { qtyOf, add, dec } = useCafe();
  const { toast } = useFeedback();
  const qty = qtyOf(item.id);
  if (qty === 0) {
    return (
      <button onClick={() => { add(item.id); toast(`${item.name} added to cart`); }} className={`inline-flex items-center gap-1 rounded-full bg-coffee-900 px-3.5 py-2 text-sm font-semibold text-white shadow-md transition hover:bg-coffee-700 active:scale-95 ${overlay ? '' : ''}`} aria-label={`Add ${item.name}`}>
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
  const { money, qtyOf, menu } = useCafe();
  const { openItem } = useCartUI();
  // top seller of its category (only once something has actually sold)
  const isBest = (item.sold ?? 0) > 0 && menu.filter((m) => m.category === item.category).sort(bySales)[0]?.id === item.id;
  const qty = qtyOf(item.id);
  if (list) {
    return (
      <article className={`card flex items-center gap-3 p-2.5 transition ${qty ? 'ring-2 ring-coffee-500/60' : ''}`}>
        <button onClick={() => openItem(item)} className="shrink-0" aria-label={`Details of ${item.name}`}><Thumb item={item} className="size-20 rounded-2xl" /></button>
        <div className="min-w-0 flex-1 cursor-pointer" onClick={() => openItem(item)}>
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
      <div className="relative aspect-[5/4] cursor-pointer overflow-hidden bg-coffee-50" onClick={() => openItem(item)} role="button" tabIndex={0} aria-label={`Details of ${item.name}`} onKeyDown={(e) => e.key === 'Enter' && openItem(item)}>
        <Thumb item={item} className="size-full transition duration-500 group-hover:scale-105" />
        <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5"><VegMark veg={item.veg} />{(item.popular || isBest) && <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-bold text-coffee-800 shadow"><Sparkles className="size-3 text-amber-500" />{isBest ? 'Best seller' : 'Popular'}</span>}</div>
        <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white backdrop-blur"><Clock className="size-3" />{item.prep} min</span>
      </div>
      <div className="flex flex-1 flex-col p-3 sm:p-3.5">
        <h3 className="cursor-pointer text-base leading-tight sm:text-lg" onClick={() => openItem(item)}>{item.name}</h3>
        <p className="mt-1 line-clamp-2 text-xs leading-snug text-stone-500 sm:text-[13px]">{item.desc}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          <span className="font-display text-base text-coffee-700 sm:text-lg">{money(item.price)}</span>
          <Qty item={item} />
        </div>
      </div>
    </article>
  );
}

/** Most sold first; the café's own "popular" flag breaks ties (and ranks items before anything has sold). */
const bySales = (a: MenuItem, b: MenuItem) => (b.sold ?? 0) - (a.sold ?? 0) || Number(b.popular) - Number(a.popular);

export function MenuBrowser({ cols = 'lg:grid-cols-3 xl:grid-cols-4' }: { cols?: string }) {
  const { menu, categories, money } = useCafe();
  const { openItem } = useCartUI();
  const [cat, setCat] = useState<string>('all');
  const [q, setQ] = useState('');
  const [vegOnly, setVegOnly] = useState(false);
  const [list, setList] = useState(false);

  const items = useMemo(() => {
    const s = q.trim().toLowerCase();
    return menu.filter((m) => (cat === 'all' || m.category === cat) && (!vegOnly || m.veg) && (!s || (m.name + ' ' + m.desc).toLowerCase().includes(s)));
  }, [menu, cat, q, vegOnly]);

  const groups = useMemo(
    () => categories.map((c) => ({ c, list: items.filter((i) => i.category === c.id).sort(bySales) })).filter((g) => g.list.length),
    [categories, items],
  );
  const best = useMemo(
    () => categories.map((c) => ({ c, top: menu.filter((m) => m.category === c.id && (!vegOnly || m.veg)).sort(bySales)[0] })).filter((x) => x.top),
    [categories, menu, vegOnly],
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

      {cat === 'all' && !q.trim() && best.length > 0 && (
        <div className="mt-6">
          <h2 className="mb-3 flex items-center gap-2 text-2xl text-coffee-900 lg:text-3xl"><Flame className="size-6 text-amber-500" />Best sellers<span className="font-sans text-sm font-medium text-stone-400">top picks in each category</span></h2>
          <div className="no-scrollbar -mx-5 flex gap-3 overflow-x-auto px-5 pb-2 md:-mx-8 md:px-8">
            {best.map(({ c, top }) => (
              <article key={c.id} className="card w-44 shrink-0 overflow-hidden sm:w-52">
                <button onClick={() => openItem(top)} className="relative block aspect-[5/4] w-full overflow-hidden bg-coffee-50" aria-label={`Details of ${top.name}`}>
                  <Thumb item={top} className="size-full" />
                  <span className="absolute left-2 top-2 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-coffee-950 shadow">#1 {c.name}</span>
                </button>
                <div className="p-3">
                  <h3 className="truncate text-base leading-tight">{top.name}</h3>
                  <p className="text-xs text-stone-500">{(top.sold ?? 0) > 0 ? `${top.sold} sold` : 'Café favourite'}</p>
                  <div className="mt-2 flex items-center justify-between gap-2"><span className="font-display text-coffee-700">{money(top.price)}</span><Qty item={top} /></div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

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
