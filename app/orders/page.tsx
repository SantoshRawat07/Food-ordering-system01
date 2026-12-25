'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Armchair, BellRing, CalendarClock, ChevronRight, ClipboardList, Clock, RefreshCw, Store, Trash2, UtensilsCrossed } from 'lucide-react';
import { useFeedback } from '@/lib/feedback';
import { api } from '@/lib/api';
import { useCafe } from '@/lib/cafe';
import { fmtTime, fmtWhen } from '@/lib/format';
import { getMyOrders, forgetOrder, ORDERS_EVENT, type MyOrder } from '@/lib/session';
import { isActive, isOpen, STATUS_LABEL, STATUS_TONE } from '@/lib/orderStatus';
import { useNotifs } from '@/lib/notifications';
import type { Order } from '@/lib/types';
import { Spinner } from '@/components/ui';

type Row = { mine: MyOrder; order: Order | null; gone: boolean };
const STEPS = ['pending', 'approved', 'preparing', 'ready', 'completed', 'paid'] as const;

export default function MyOrders() {
  const { confirm, toast } = useFeedback();
  const removeOrder = async (id: string) => { if (await confirm({ message: 'Remove this order from your history on this device?', confirmLabel: 'Yes, remove' })) { forgetOrder(id); toast('Order removed from history'); } };
  const { money } = useCafe();
  const { permission, enable } = useNotifs();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [tab, setTab] = useState<'active' | 'past'>('active');

  const load = useCallback(async () => {
    const mine = getMyOrders();
    const res = await Promise.allSettled(mine.map((m) => api<Order>(`/orders/${m.id}`)));
    setRows(mine.map((m, i) => {
      const r = res[i];
      return r.status === 'fulfilled' ? { mine: m, order: r.value, gone: false } : { mine: m, order: null, gone: /not found|404/i.test(String((r.reason as Error)?.message)) };
    }));
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 10_000);
    window.addEventListener(ORDERS_EVENT, load);
    return () => { clearInterval(t); window.removeEventListener(ORDERS_EVENT, load); };
  }, [load]);

  const { active, past } = useMemo(() => {
    const a: Row[] = []; const p: Row[] = [];
    for (const r of rows ?? []) (r.order && isOpen(r.order) ? a : p).push(r);
    return { active: a, past: p };
  }, [rows]);
  useEffect(() => { if (rows && active.length === 0 && past.length > 0) setTab('past'); }, [rows, active.length, past.length]);

  const list = tab === 'active' ? active : past;

  return (
    <div>
      <section className="relative overflow-hidden rounded-b-[2.5rem] bg-coffee-900 text-white md:rounded-b-[3.5rem]">
        <div className="pointer-events-none absolute -right-20 -top-24 size-96 rounded-full bg-coffee-600/40 blur-3xl" />
        <div className="relative mx-auto max-w-5xl px-5 pb-16 pt-8 md:px-8 md:pb-20 md:pt-12">
          <p className="font-display text-lg text-coffee-300">Your orders</p>
          <h1 className="mt-1 text-3xl leading-tight sm:text-4xl lg:text-6xl">Track every order</h1>
          <p className="mt-3 max-w-xl text-white/80 md:text-base">See what you ordered, where it is right now, and your past orders. Updates arrive here the moment the kitchen moves them along.</p>
        </div>
      </section>

      <div className="relative z-10 mx-auto -mt-8 max-w-5xl px-5 pb-12 md:px-8">
        <div className="card mb-5 flex gap-1 p-1.5 text-sm font-semibold" role="tablist">
          {([['active', `In progress${active.length ? ` · ${active.length}` : ''}`], ['past', `History${past.length ? ` · ${past.length}` : ''}`]] as const).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`flex-1 rounded-full px-4 py-2.5 transition ${tab === id ? 'bg-coffee-900 text-white shadow' : 'text-coffee-800 hover:bg-coffee-50'}`}>{label}</button>
          ))}
        </div>

        {permission === 'default' && (
          <button onClick={enable} className="mb-5 flex w-full items-center gap-3 rounded-3xl bg-amber-50 px-4 py-3 text-left text-sm text-amber-900 ring-1 ring-amber-200">
            <BellRing className="size-5 shrink-0" /><span><b>Get notified.</b> Allow notifications and your phone will tell you when your food is ready.</span><ChevronRight className="ml-auto size-4 shrink-0" />
          </button>
        )}

        {rows === null ? <Spinner label="Loading your orders…" /> : list.length === 0 ? (
          <div className="card grid place-items-center gap-3 px-6 py-14 text-center">
            <ClipboardList className="size-10 text-coffee-300" />
            <p className="text-lg font-semibold">{tab === 'active' ? 'No orders in progress' : 'No past orders yet'}</p>
            <p className="max-w-sm text-sm text-stone-500">Orders you place on this device appear here so you can follow them and see the details.</p>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              <Link href="/menu" className="btn-primary"><UtensilsCrossed className="size-4" />Browse the menu</Link>
              <Link href="/order-ahead" className="btn-outline"><CalendarClock className="size-4" />Reserve a table</Link>
            </div>
          </div>
        ) : (
          <ul className="space-y-4">
            {list.map(({ mine, order: o, gone }) => (
              <li key={mine.id} className="card overflow-hidden">
                {!o ? (
                  <div className="flex items-center gap-3 p-4">
                    <span className="grid size-11 place-items-center rounded-2xl bg-stone-100 font-mono text-xs font-bold text-stone-500">{mine.code}</span>
                    <div className="min-w-0 flex-1 text-sm"><p className="font-semibold">{gone ? 'Order no longer available' : 'Can’t load this order right now'}</p><p className="text-xs text-stone-500">{fmtWhen(mine.at)}</p></div>
                    {gone ? <button onClick={() => removeOrder(mine.id)} className="grid size-9 place-items-center rounded-full bg-red-50 text-red-600 hover:bg-red-100" aria-label="Remove from history"><Trash2 className="size-4" /></button>
                      : <button onClick={load} className="grid size-9 place-items-center rounded-full text-stone-500 hover:bg-coffee-50" aria-label="Retry"><RefreshCw className="size-4" /></button>}
                  </div>
                ) : (
                  <>
                    <div className="flex items-start gap-3 p-4 pb-3">
                      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-coffee-900 font-mono text-sm font-bold tracking-wider text-white">{o.code}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_TONE[o.status]}`}>{STATUS_LABEL[o.status]}</span>
                          <span className="text-xs text-stone-500">{fmtWhen(o.createdAt)}</span>
                        </div>
                        {!isOpen(o) && <p className="mt-1 text-sm font-semibold text-ink">{o.customer.name}</p>}
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-stone-600">
                          <span className="inline-flex items-center gap-1"><Armchair className="size-3.5" />Table {o.table?.label}{o.table?.zone ? ` · ${o.table.zone}` : ''}</span>
                          <span className="inline-flex items-center gap-1"><Store className="size-3.5" />{o.type === 'preorder' ? 'Reservation' : 'Dine-in'}</span>
                          {o.type === 'preorder' && o.arrivalAt && <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />Arriving {fmtTime(o.arrivalAt)}</span>}
                        </p>
                      </div>
                      <p className="shrink-0 text-right"><span className="font-display text-xl text-coffee-700">{money(o.payment.status === 'paid' ? o.payment.amount : o.total)}</span><span className="block text-[11px] text-stone-500">{o.payment.status === 'paid' ? 'Paid' : o.payment.status === 'cash-due' ? 'Pay at counter' : 'Unpaid'}</span></p>
                    </div>

                    {isOpen(o) && (
                      <ol className="mx-4 mb-3 flex gap-1" aria-label="Progress">
                        {STEPS.map((s, i) => {
                          const at = o.status === 'completed' ? (o.payment.status === 'paid' ? 6 : 4) : STEPS.indexOf(o.status as (typeof STEPS)[number]);
                          const reached = at >= i;
                          return <li key={s} className="flex-1"><span className={`block h-1.5 rounded-full ${reached ? 'bg-coffee-600' : 'bg-coffee-100'}`} /><span className={`mt-1 block truncate text-center text-[10px] ${reached ? 'font-semibold text-coffee-800' : 'text-stone-400'}`}>{{ pending: 'Sent', approved: 'Approved', preparing: 'Cooking', ready: 'Ready', completed: 'Picked up', paid: 'Pay' }[s]}</span></li>;
                        })}
                      </ol>
                    )}

                    {isOpen(o) && (
                    <ul className="mx-4 divide-y divide-coffee-50 rounded-2xl bg-coffee-50/60 px-3 text-sm">
                      {o.items.map((l, i) => (
                        <li key={i} className="flex items-center gap-2 py-2">
                          <span className="grid size-6 shrink-0 place-items-center rounded-lg bg-white text-xs font-bold text-coffee-800">{l.qty}×</span>
                          <span className="min-w-0 flex-1 truncate">{l.name}{l.note && <span className="text-xs text-stone-500"> · “{l.note}”</span>}</span>
                          <span className="tabular-nums text-stone-600">{money(l.price * l.qty)}</span>
                        </li>
                      ))}
                    </ul>
                    )}
                    {o.status === 'rejected' && o.rejectReason && <p className="mx-4 mt-3 rounded-2xl bg-red-50 px-3 py-2 text-sm text-red-700">{o.rejectReason}</p>}

                    <div className="flex flex-wrap gap-2 p-4">
                      <Link href={`/order/${o.id}`} className="btn-primary flex-1 sm:flex-none">{isOpen(o) ? (o.status === 'completed' ? 'Pay now' : 'Track order') : 'View details'}<ChevronRight className="size-4" /></Link>
                      {!isOpen(o) && <button onClick={() => removeOrder(o.id)} className="grid size-11 place-items-center rounded-full bg-red-50 text-red-600 hover:bg-red-100" aria-label="Remove from history"><Trash2 className="size-4" /></button>}
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
