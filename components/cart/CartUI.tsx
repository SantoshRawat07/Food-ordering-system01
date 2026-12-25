'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { CalendarClock, Clock, Loader2, Minus, NotebookPen, Plus, ShoppingBag, Sparkles, Trash2, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useCafe } from '@/lib/cafe';
import { useFeedback } from '@/lib/feedback';
import type { MenuItem, Order } from '@/lib/types';
import { Thumb, VegMark } from '@/components/ui/FoodBits';

interface Ctx { openCart: () => void; openItem: (item: MenuItem) => void }
const CartUICtx = createContext<Ctx | null>(null);
export const useCartUI = () => {
  const c = useContext(CartUICtx);
  if (!c) throw new Error('useCartUI outside CartUIProvider');
  return c;
};

/** Pages without the public navbars (dashboard, login) have no cart. */
const bare = (path: string) => path.startsWith('/dashboard') || path.startsWith('/login') || path.startsWith('/staff');

export function CartUIProvider({ children }: { children: ReactNode }) {
  const [cartOpen, setCartOpen] = useState(false);
  const [item, setItem] = useState<MenuItem | null>(null);
  const path = usePathname();
  useEffect(() => { setCartOpen(false); setItem(null); }, [path]);
  const openCart = useCallback(() => { setItem(null); setCartOpen(true); }, []);
  const openItem = useCallback((i: MenuItem) => setItem(i), []);
  const value = useMemo(() => ({ openCart, openItem }), [openCart, openItem]);
  return (
    <CartUICtx.Provider value={value}>
      {children}
      {!bare(path) && cartOpen && <CartDrawer onClose={() => setCartOpen(false)} />}
      {!bare(path) && item && <ItemDetail item={item} onClose={() => setItem(null)} />}
    </CartUICtx.Provider>
  );
}

function useEscape(onClose: () => void) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [onClose]);
}

/* ------------------------------------------------------------------ cart drawer */

function CartDrawer({ onClose }: { onClose: () => void }) {
  const { lines, count, subtotal, cfg, money, add, dec, remove, setNote, clear } = useCafe();
  const { confirm, toast } = useFeedback();
  const router = useRouter();
  const path = usePathname();
  const [busy, setBusy] = useState(false);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  useEscape(onClose);

  // "Add more food" mode: the menu was opened from an existing order (?add=<order id>)
  const addTo = path === '/menu' && typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('add') : null;
  const tax = Math.round(subtotal * (cfg?.taxRate ?? 0) * 100) / 100;
  const total = Math.round((subtotal + tax) * 100) / 100;

  async function addToOrder() {
    setBusy(true);
    try {
      const o = await api<Order>(`/orders/${addTo}/add-items`, { body: { items: lines.map((l) => ({ itemId: l.item.id, qty: l.qty, note: l.note })) } });
      clear(); onClose(); toast('Sent to staff — they will approve your extra food'); router.push(`/order/${o.id}`);
    } catch (e) { toast((e as Error).message, 'error'); setBusy(false); }
  }

  return (
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label="Your cart">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      {/* phones: compact bottom sheet that leaves the page visible; tablets/desktop: slim side panel */}
      <aside className="absolute inset-x-0 bottom-0 flex max-h-[75dvh] animate-slide-up flex-col rounded-t-3xl bg-white shadow-2xl sm:inset-x-auto sm:inset-y-0 sm:right-0 sm:max-h-none sm:w-[22rem] sm:rounded-l-3xl sm:rounded-tr-none">
        <header className="flex items-center justify-between border-b border-coffee-100 px-4 py-3 sm:px-5 sm:py-4">
          <h2 className="flex items-center gap-2 text-xl"><ShoppingBag className="size-5 text-coffee-600" />Your cart{count > 0 && <span className="rounded-full bg-coffee-100 px-2 py-0.5 text-sm font-bold text-coffee-800">{count}</span>}</h2>
          <button onClick={onClose} className="grid size-9 place-items-center rounded-full text-stone-500 hover:bg-coffee-50" aria-label="Close cart"><X className="size-5" /></button>
        </header>

        {lines.length === 0 ? (
          <div className="grid flex-1 place-items-center p-8 text-center">
            <div>
              <span className="mx-auto mb-3 grid size-16 place-items-center rounded-full bg-coffee-50 text-coffee-500"><ShoppingBag className="size-8" /></span>
              <p className="text-lg font-semibold">Your cart is empty</p>
              <p className="mt-1 text-sm text-stone-500">Add something tasty from the menu.</p>
              <Link href="/menu" onClick={onClose} className="btn-primary mt-4">Browse the menu</Link>
            </div>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-coffee-50 overflow-y-auto px-4 sm:px-5">
              {lines.map(({ item, qty, note }) => (
                <li key={item.id} className="py-3.5">
                  <div className="flex gap-3">
                    <Thumb item={item} className="size-16 shrink-0 rounded-2xl" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0"><p className="flex items-center gap-1.5 font-semibold leading-tight"><VegMark veg={item.veg} /><span className="truncate">{item.name}</span></p><p className="text-xs text-stone-500">{money(item.price)} each</p></div>
                        <button onClick={() => { remove(item.id); toast(`${item.name} removed from cart`, 'info'); }} className="grid size-8 shrink-0 place-items-center rounded-full bg-red-50 text-red-600 hover:bg-red-100" aria-label={`Remove ${item.name}`}><Trash2 className="size-4" /></button>
                      </div>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="inline-flex items-center gap-1 rounded-full bg-coffee-50 p-0.5">
                          <button onClick={() => dec(item.id)} className="grid size-8 place-items-center rounded-full hover:bg-coffee-100" aria-label={`One less ${item.name}`}><Minus className="size-4" /></button>
                          <span className="min-w-6 text-center text-sm font-bold tabular-nums">{qty}</span>
                          <button onClick={() => add(item.id)} disabled={qty >= 20} className="grid size-8 place-items-center rounded-full hover:bg-coffee-100 disabled:opacity-40" aria-label={`One more ${item.name}`}><Plus className="size-4" /></button>
                        </div>
                        <span className="font-semibold tabular-nums">{money(item.price * qty)}</span>
                      </div>
                      {noteFor === item.id || note ? (
                        <input className="input mt-2 !py-2 text-sm" placeholder="Note for the kitchen (e.g. less spicy)" maxLength={140} value={note} autoFocus={noteFor === item.id} onChange={(e) => setNote(item.id, e.target.value)} onBlur={() => setNoteFor(null)} aria-label={`Note for ${item.name}`} />
                      ) : (
                        <button onClick={() => setNoteFor(item.id)} className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-coffee-700 hover:underline"><NotebookPen className="size-3.5" />Add a note</button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <footer className="space-y-2.5 border-t border-coffee-100 bg-coffee-50/50 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:space-y-3 sm:p-5">
              <dl className="space-y-1 text-sm">
                <div className="hidden justify-between text-stone-600 sm:flex"><dt>Subtotal</dt><dd className="tabular-nums">{money(subtotal)}</dd></div>
                <div className="hidden justify-between text-stone-600 sm:flex"><dt>Tax ({Math.round((cfg?.taxRate ?? 0) * 1000) / 10}%)</dt><dd className="tabular-nums">{money(tax)}</dd></div>
                <div className="flex justify-between pt-1 text-lg font-bold"><dt>Total <span className="text-xs font-normal text-stone-500 sm:hidden">(incl. tax)</span></dt><dd className="font-display tabular-nums text-coffee-700">{money(total)}</dd></div>
              </dl>
              <p className="hidden text-[11px] text-stone-500 sm:block">You pay at the end, after your meal — nothing is charged now.</p>
              {addTo ? (
                <button onClick={addToOrder} disabled={busy} className="btn-primary btn-lg w-full">{busy ? <Loader2 className="size-5 animate-spin" /> : <Plus className="size-5" />}Add to my order</button>
              ) : (
                <Link href="/order-ahead" onClick={onClose} className="btn-primary w-full !py-3 sm:btn-lg"><CalendarClock className="size-5" />Select table</Link>
              )}
              <button onClick={async () => { if (await confirm({ title: 'Empty your cart?', message: 'All items will be removed.', confirmLabel: 'Yes, empty it', cancelLabel: 'Keep items' })) { clear(); toast('Cart emptied', 'info'); } }} className="w-full text-center text-xs font-semibold text-stone-500 hover:text-red-600">Empty cart</button>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}

/* ------------------------------------------------------------------ food item details */

function ItemDetail({ item, onClose }: { item: MenuItem; onClose: () => void }) {
  const { money, lines, setLine } = useCafe();
  const { toast } = useFeedback();
  const inCart = lines.find((l) => l.item.id === item.id);
  const [qty, setQty] = useState(inCart?.qty ?? 1);
  const [note, setNote] = useState(inCart?.note ?? '');
  useEscape(onClose);

  const save = () => {
    setLine(item.id, qty, note.trim());
    toast(inCart ? `${item.name} updated in your cart` : `${item.name} added to your cart`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[90] grid place-items-end sm:place-items-center sm:p-6" role="dialog" aria-modal="true" aria-label={item.name}>
      <div className="absolute inset-0 bg-black/55 backdrop-blur-[2px]" onClick={onClose} />
      <div className="relative flex max-h-[92dvh] w-full max-w-lg animate-slide-up flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className="relative aspect-[16/10] shrink-0 bg-coffee-50">
          <Thumb item={item} className="size-full" />
          <button onClick={onClose} className="absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-white/95 text-coffee-900 shadow" aria-label="Close"><X className="size-5" /></button>
          <div className="absolute left-3 top-3 flex items-center gap-1.5"><VegMark veg={item.veg} />{item.popular && <span className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-bold text-coffee-800 shadow"><Sparkles className="size-3 text-amber-500" />Popular</span>}</div>
        </div>
        <div className="flex-1 overflow-y-auto p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-2xl leading-tight">{item.name}</h2>
            <span className="font-display text-2xl text-coffee-700">{money(item.price)}</span>
          </div>
          <p className="mt-1 flex items-center gap-3 text-xs text-stone-500"><span className="inline-flex items-center gap-1"><Clock className="size-3.5" />About {item.prep} min</span><span>{item.veg ? 'Vegetarian' : 'Non-vegetarian'}</span></p>
          {item.desc && <p className="mt-3 text-sm leading-relaxed text-stone-700">{item.desc}</p>}
          <label className="mt-4 block">
            <span className="label flex items-center gap-1"><NotebookPen className="size-3.5" />Special request (optional)</span>
            <input className="input" maxLength={140} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. no onions, extra hot" />
          </label>
        </div>
        <div className="flex items-center gap-3 border-t border-coffee-100 bg-white p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="inline-flex items-center gap-1 rounded-full bg-coffee-50 p-1">
            <button onClick={() => setQty((q) => Math.max(inCart ? 0 : 1, q - 1))} className="grid size-9 place-items-center rounded-full hover:bg-coffee-100" aria-label="Less"><Minus className="size-4" /></button>
            <span className="min-w-7 text-center font-bold tabular-nums">{qty}</span>
            <button onClick={() => setQty((q) => Math.min(20, q + 1))} className="grid size-9 place-items-center rounded-full hover:bg-coffee-100" aria-label="More"><Plus className="size-4" /></button>
          </div>
          <button onClick={save} className={`btn-lg flex-1 ${qty === 0 ? 'btn-danger' : 'btn-primary'}`}>
            {qty === 0 ? 'Remove from cart' : inCart ? `Update cart · ${money(item.price * qty)}` : `Add to cart · ${money(item.price * qty)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
