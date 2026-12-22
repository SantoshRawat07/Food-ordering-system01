'use client';

import Link from 'next/link';
import { CalendarClock, ScanLine, ShoppingBag } from 'lucide-react';
import { useCafe } from '@/lib/cafe';
import { MenuBrowser } from '@/components/MenuBrowser';
import { Spinner } from '@/components/ui';

export default function MenuPage() {
  const { ready, error, count, subtotal, money, menu, categories } = useCafe();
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
          <p className="mt-6 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm backdrop-blur">
            <ScanLine className="size-4 shrink-0" />At the café? Scan the QR on your table to order straight to it.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-5 pb-28 md:px-8">
        {error ? <p className="py-10 text-center text-red-700">{error}</p> : !ready ? <Spinner label="Loading the menu…" /> : <MenuBrowser />}
      </div>

      {count > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 p-3 md:bottom-4">
          <Link href="/order-ahead" className="btn-primary btn-lg mx-auto flex w-full max-w-xl animate-slide-up justify-between !bg-coffee-900 shadow-2xl hover:!bg-coffee-800">
            <span className="flex items-center gap-2"><ShoppingBag className="size-5" />{count} item{count > 1 ? 's' : ''} · {money(subtotal)}</span>
            <span className="flex items-center gap-2"><CalendarClock className="size-5" />Order ahead</span>
          </Link>
        </div>
      )}
    </div>
  );
}
