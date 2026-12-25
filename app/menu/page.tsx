'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CalendarClock, Loader2, Plus, ScanLine, ShoppingBag } from 'lucide-react';
import { api } from '@/lib/api';
import { useFeedback } from '@/lib/feedback';
import type { Order } from '@/lib/types';
import { useCafe } from '@/lib/cafe';
import { MenuBrowser } from '@/components/menu/MenuBrowser';
import { Spinner } from '@/components/ui';

function MenuPage() {
  const { ready, error, count, subtotal, money, menu, categories, lines, clear } = useCafe();
  const addTo = useSearchParams().get('add');
  const router = useRouter();
  const { toast } = useFeedback();
  const [busy, setBusy] = useState(false);
  async function addToOrder() {
    setBusy(true);
    try {
      const o = await api<Order>(`/orders/${addTo}/add-items`, { body: { items: lines.map((l) => ({ itemId: l.item.id, qty: l.qty, note: l.note })) } });
      clear(); toast('Added to your order — pay once at the end'); router.push(`/order/${o.id}`);
    } catch (e) { toast((e as Error).message, 'error'); setBusy(false); }
  }
  return (
    <div>
      <section className="relative overflow-hidden rounded-b-[2.5rem] bg-coffee-900 text-white md:rounded-b-[3.5rem]">
        <div className="pointer-events-none absolute -right-20 -top-24 size-96 rounded-full bg-coffee-600/40 blur-3xl" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/foodzero/leaf1.svg" alt="" aria-hidden className="pointer-events-none absolute -right-6 bottom-0 hidden w-56 opacity-40 md:block" />
        <div className="relative mx-auto max-w-7xl px-5 py-9 md:px-8 md:py-10 lg:py-16">
          <p className="font-display text-lg text-coffee-300">Fresh · made to order</p>
          <h1 className="mt-1 text-4xl sm:text-5xl lg:text-7xl">Our Menu</h1>
          <p className="mt-3 max-w-xl text-lg text-white/80 md:text-base lg:text-lg">{menu.length ? `${menu.length} freshly made items across ${categories.length} categories. ` : ''}Prices in Nepali rupees (NRs).</p>
          {addTo && <p className="mt-6 flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-semibold backdrop-blur"><Plus className="size-4 shrink-0" />Adding to your current order — same table, pay once at the end. <Link href={`/order/${addTo}`} className="ml-auto underline">Back to order</Link></p>}
          <p className={`mt-6 ${addTo ? 'hidden' : 'inline-flex'} items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm backdrop-blur`}>
            <ScanLine className="size-4 shrink-0" />At the café? Scan the QR on your table to order straight to it.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-5 pb-28 md:px-8">
        {error ? <p className="py-10 text-center text-red-700">{error}</p> : !ready ? <Spinner label="Loading the menu…" /> : <MenuBrowser />}
      </div>

      {count > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 p-3 md:bottom-4">
          {addTo ? (
            <button onClick={addToOrder} disabled={busy} className="btn-primary btn-lg mx-auto flex w-full max-w-xl animate-slide-up justify-between !bg-coffee-900 shadow-2xl hover:!bg-coffee-800">
              <span className="flex items-center gap-2"><ShoppingBag className="size-5" />{count} item{count > 1 ? 's' : ''} · {money(subtotal)}</span>
              <span className="flex items-center gap-2">{busy ? <Loader2 className="size-5 animate-spin" /> : <Plus className="size-5" />}Add to my order</span>
            </button>
          ) : (
            <Link href="/order-ahead" className="btn-primary btn-lg mx-auto flex w-full max-w-xl animate-slide-up justify-between !bg-coffee-900 shadow-2xl hover:!bg-coffee-800">
              <span className="flex items-center gap-2"><ShoppingBag className="size-5" />{count} item{count > 1 ? 's' : ''} · {money(subtotal)}</span>
              <span className="flex items-center gap-2"><CalendarClock className="size-5" />Select table</span>
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<Spinner />}><MenuPage /></Suspense>;
}
