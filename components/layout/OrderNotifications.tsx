'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, BellRing, CheckCheck, ChevronRight, ReceiptText, Trash2, X } from 'lucide-react';
import { useNotifs } from '@/lib/notifications';
import { STATUS_LABEL } from '@/lib/orderStatus';
import { timeAgo } from '@/lib/format';

const bare = (p: string) => p.startsWith('/dashboard') || p.startsWith('/login') || p.startsWith('/staff');

/** Bell in the header with a dropdown of order updates. */
export function NotificationBell() {
  const { items, unread, markAllRead, clear, permission, enable } = useNotifs();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const f = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', f); return () => document.removeEventListener('mousedown', f);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button onClick={() => { setOpen((o) => !o); if (!open) markAllRead(); }} className="relative grid size-10 place-items-center rounded-full text-white hover:bg-white/10" aria-label={`Order updates${unread ? `, ${unread} new` : ''}`} aria-expanded={open}>
        {unread ? <BellRing className="size-5" /> : <Bell className="size-5" />}
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-amber-400 px-1 text-[10px] font-bold leading-4 text-coffee-950">{unread}</span>}
      </button>
      {open && (
        <div className="fixed inset-x-3 top-[4.25rem] z-50 animate-pop overflow-hidden rounded-3xl bg-white text-ink shadow-2xl ring-1 ring-coffee-900/10 sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-96">
          <div className="flex items-center justify-between border-b border-coffee-100 px-4 py-3">
            <h2 className="text-xl">Order updates</h2>
            <div className="flex items-center gap-1">
              {items.length > 0 && <button onClick={clear} className="grid size-8 place-items-center rounded-full bg-red-50 text-red-600 hover:bg-red-100" aria-label="Clear updates"><Trash2 className="size-4" /></button>}
              <button onClick={() => setOpen(false)} className="grid size-8 place-items-center rounded-full text-stone-500 hover:bg-coffee-50" aria-label="Close"><X className="size-4" /></button>
            </div>
          </div>
          {permission === 'default' && (
            <button onClick={enable} className="flex w-full items-center gap-2 bg-amber-50 px-4 py-2.5 text-left text-xs font-medium text-amber-900"><BellRing className="size-4 shrink-0" />Turn on phone notifications to hear the moment your food is ready.<ChevronRight className="ml-auto size-4" /></button>
          )}
          <ul className="max-h-[60dvh] divide-y divide-coffee-50 overflow-y-auto">
            {items.length === 0 ? (
              <li className="grid place-items-center gap-2 px-6 py-10 text-center text-sm text-stone-500"><CheckCheck className="size-8 text-coffee-300" />No updates yet.<br />We’ll tell you here as your order moves along.</li>
            ) : items.map((n) => (
              <li key={n.id}>
                <Link href={`/order/${n.orderId}`} className="flex gap-3 px-4 py-3 transition hover:bg-coffee-50">
                  <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-coffee-100 text-coffee-700"><ReceiptText className="size-4" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2"><b className="text-sm">{n.title}</b><span className="shrink-0 text-[11px] text-stone-400">{timeAgo(n.at)}</span></span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-stone-600">{n.body}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/orders" className="block border-t border-coffee-100 bg-coffee-50 py-3 text-center text-sm font-semibold text-coffee-800 hover:bg-coffee-100">View all my orders</Link>
        </div>
      )}
    </div>
  );
}

/** Pop-up for a fresh update + a slim "track your order" bar while an order is in progress. */
export function OrderBanner() {
  const { toast, dismissToast, active } = useNotifs();
  const path = usePathname();
  if (bare(path)) return null;
  const current = active[0];
  const onOrderPage = current && path === `/order/${current.id}`;
  return (
    <>
      {toast && (
        <div className="no-print fixed inset-x-3 top-[4.25rem] z-[60] mx-auto max-w-md animate-slide-up" role="status">
          <Link href={`/order/${toast.orderId}`} onClick={dismissToast} className="flex gap-3 rounded-2xl border border-coffee-200 bg-white p-3.5 text-ink shadow-2xl">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-coffee-700 text-white"><BellRing className="size-5" /></span>
            <span className="min-w-0 flex-1"><b className="block text-sm">{toast.title}</b><span className="block text-[13px] leading-snug text-stone-600">{toast.body}</span></span>
          </Link>
        </div>
      )}
      {current && !onOrderPage && (
        <Link href={`/order/${current.id}`} className="no-print flex items-center justify-center gap-2 bg-coffee-600 px-4 py-2 text-sm font-medium text-white hover:bg-coffee-500">
          <span className="size-2 animate-pulse rounded-full bg-amber-300" />
          Order <b className="font-mono tracking-wider">{current.code}</b> · {current.due ? 'Payment due' : STATUS_LABEL[current.status]}{active.length > 1 ? ` (+${active.length - 1} more)` : ''}
          <span className="underline underline-offset-2">{current.due ? 'Pay' : 'Track'}</span>
        </Link>
      )}
    </>
  );
}
