'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, CircleDollarSign, Crown, Loader2, Phone, Receipt, Search, ShieldCheck, ShoppingBag, Star, TriangleAlert, Users } from 'lucide-react';
import { api } from '@/lib/api';
import { useCafe } from '@/lib/cafe';
import { fmtTime, fmtWhen } from '@/lib/format';
import type { Order } from '@/lib/types';
import { useSalesReport } from '@/components/dashboard/useSalesReport';
import { ChartCard, HBars, Kpi, SERIES } from '@/components/dashboard/charts';
import { PageHead } from '@/components/dashboard/ui';
import { StatusBadge } from '@/components/ui';
import { payLabel } from '@/lib/orderStatus';

const RANGES = [[1, 'Today'], [7, '7 days'], [30, '30 days'], [0, 'All time']] as const;
const METHOD: Record<string, string> = { cash: 'Cash', counter: 'Cash', card: 'Card', wallet: 'Digital wallet', qr: 'Digital wallet' };

export default function Sales() {
  const { money } = useCafe();
  const [days, setDays] = useState(7);
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  const [view, setView] = useState<'orders' | 'digital' | 'customers'>('orders');
  const [open, setOpen] = useState<string | null>(null);
  const [limit, setLimit] = useState(25);
  useEffect(() => { setLimit(25); }, [days, dq, view]);
  useEffect(() => { const t = setTimeout(() => setDq(q), 300); return () => clearTimeout(t); }, [q]);
  const data = useSalesReport(days, dq);

  const methods = useMemo(() => Object.entries(data?.byMethod ?? {}).sort((a, b) => b[1] - a[1]), [data]);
  if (!data) return <p className="py-20 text-center text-stone-500"><Loader2 className="mx-auto mb-2 size-6 animate-spin" />Loading sales…</p>;
  const s = data.summary;
  const byId = new Map(data.orders.map((o) => [o.id, o]));
  const isDigital = (o: Order) => o.payment.status === 'paid' && ['wallet', 'qr'].includes(o.payment.receivedAs ?? o.payment.method ?? '');
  const digital = data.orders.filter(isDigital);
  const digitalTotal = digital.reduce((t, o) => t + o.payment.amount, 0);


  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <PageHead title="Sales & order history" subtitle="Income, best sellers and every customer order in detail">
        <div className="flex gap-1 rounded-xl bg-white p-1 text-sm font-semibold shadow-soft" role="group" aria-label="Period">
          {RANGES.map(([d, label]) => <button key={d} onClick={() => setDays(d)} aria-pressed={days === d} className={`rounded-lg px-3.5 py-1.5 transition ${days === d ? 'bg-coffee-700 text-white' : 'text-coffee-800/70 hover:bg-coffee-50'}`}>{label}</button>)}
        </div>
      </PageHead>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi icon={CircleDollarSign} label="Total income (paid)" value={money(s.income)} tone="green" />
        <Kpi icon={Receipt} label="Orders" value={s.orders} tone="sky" />
        <Kpi icon={ShoppingBag} label="Average order" value={money(Math.round(s.avgOrder))} />
        <Kpi icon={Users} label="Customers" value={s.customers} tone="amber" />
      </div>

      {(s.awaitingVerification > 0 || s.unpaidCount > 0) && (
        <div className="flex flex-wrap gap-3">
          {s.awaitingVerification > 0 && <p className="flex items-center gap-2 rounded-2xl bg-amber-50 px-4 py-2.5 text-sm text-amber-900"><TriangleAlert className="size-4" /><b>{s.awaitingVerification}</b> paid order{s.awaitingVerification > 1 ? 's' : ''} not verified yet</p>}
          {s.unpaidCount > 0 && <p className="flex items-center gap-2 rounded-2xl bg-sky-50 px-4 py-2.5 text-sm text-sky-900"><CircleDollarSign className="size-4" /><b>{money(s.unpaidAmount)}</b> still to collect from {s.unpaidCount} order{s.unpaidCount > 1 ? 's' : ''}</p>}
          {s.verifiedCount > 0 && <p className="flex items-center gap-2 rounded-2xl bg-green-50 px-4 py-2.5 text-sm text-green-900"><ShieldCheck className="size-4" /><b>{s.verifiedCount}</b> verified by staff</p>}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <ChartCard title="Most selling foods" subtitle="Portions sold in this period" table={{ head: ['Food', 'Sold', 'Revenue'], rows: data.topFoods.map((f) => [f.name, f.qty, money(f.revenue)]) }}>
          {data.topFoods.length ? <HBars rows={data.topFoods.map((f, i) => ({ label: `${i === 0 ? '👑 ' : ''}${f.name}`, value: f.qty, sub: money(f.revenue) }))} format={(n) => `${n} sold`} /> : <p className="py-10 text-center text-sm text-stone-400">No orders in this period.</p>}
        </ChartCard>
        <ChartCard title="How customers paid" subtitle="Income by method" table={{ head: ['Method', 'Income'], rows: methods.map(([m, v]) => [METHOD[m] ?? m, money(v)]) }}>
          {methods.length ? <HBars rows={methods.map(([m, v]) => ({ label: METHOD[m] ?? m, value: v }))} format={(n) => money(Math.round(n))} color={SERIES.soft} /> : <p className="py-10 text-center text-sm text-stone-400">No payments yet.</p>}
          {s.refunded > 0 && <p className="mt-3 text-xs text-stone-500">Refunded: {money(s.refunded)}</p>}
        </ChartCard>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-xl bg-white p-1 text-sm font-semibold shadow-soft" role="tablist">
          {([['orders', `Order history · ${data.totalMatching}`], ['digital', `Digital payments · ${digital.length}`], ['customers', `Customers · ${data.customers.length}`]] as const).map(([id, label]) => (
            <button key={id} role="tab" aria-selected={view === id} onClick={() => setView(id)} className={`rounded-lg px-3.5 py-1.5 transition ${view === id ? 'bg-coffee-700 text-white' : 'text-coffee-800/70 hover:bg-coffee-50'}`}>{label}</button>
          ))}
        </div>
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-coffee-700/60" />
          <input className="input !pl-9" placeholder="Search code, customer, phone, table, food…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search orders" />
        </div>
      </div>

      {view === 'digital' ? (
        <section className="space-y-3">
          <div className="card flex flex-wrap items-center gap-x-6 gap-y-2 p-4 text-sm">
            <span><b className="font-display text-2xl text-coffee-700">{money(digitalTotal)}</b> <span className="text-stone-500">received digitally</span></span>
            <span className="text-xs text-stone-500">Check each payment arrived in your wallet, then verify it on the order board.</span>
          </div>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-coffee-100 text-xs uppercase tracking-wide text-stone-500"><tr><th className="px-3 py-2.5">Paid</th><th className="px-3 py-2.5">Order</th><th className="px-3 py-2.5">Customer</th><th className="px-3 py-2.5">Reference</th><th className="px-3 py-2.5 text-right">Amount</th><th className="px-3 py-2.5">Verified</th></tr></thead>
              <tbody className="divide-y divide-coffee-50">
                {digital.map((o) => (
                  <tr key={o.id}>
                    <td className="px-3 py-2.5 text-xs text-stone-500">{o.payment.paidAt ? fmtWhen(o.payment.paidAt) : '—'}</td>
                    <td className="px-3 py-2.5 font-mono font-bold text-coffee-700">{o.code}</td>
                    <td className="px-3 py-2.5">{o.customer.name}<span className="block text-xs text-stone-500">{o.customer.phone}</span></td>
                    <td className="px-3 py-2.5 font-mono text-xs">{o.payment.ref || '—'}</td>
                    <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{money(o.payment.amount)}</td>
                    <td className="px-3 py-2.5">{o.payment.verified ? <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800"><ShieldCheck className="size-3" />{o.payment.verified.by}</span> : <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">Needs check</span>}</td>
                  </tr>
                ))}
                {digital.length === 0 && <tr><td colSpan={6} className="py-12 text-center text-stone-500">No digital wallet payments in this period.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      ) : view === 'orders' ? (
        <ul className="space-y-3">
          {data.orders.slice(0, limit).map((o) => <OrderRow key={o.id} o={o} open={open === o.id} toggle={() => setOpen(open === o.id ? null : o.id)} />)}
          {data.orders.length > limit && <li className="text-center"><button className="btn-outline" onClick={() => setLimit((n) => n + 25)}>Show more ({data.orders.length - limit} left)</button></li>}
          {data.orders.length === 0 && <li className="card py-14 text-center text-stone-500">No orders found.</li>}
        </ul>
      ) : (
        <ul className="space-y-3">
          {data.customers.map((c, i) => (
            <li key={c.phone + c.name} className="card overflow-hidden">
              <button className="flex w-full items-center gap-3 p-4 text-left" onClick={() => setOpen(open === 'c' + c.phone ? null : 'c' + c.phone)} aria-expanded={open === 'c' + c.phone}>
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-coffee-700 text-lg font-bold uppercase text-white">{c.name.slice(0, 1)}</span>
                <span className="min-w-0 flex-1">
                  <b className="flex items-center gap-1.5 truncate">{c.name}{c.spent === Math.max(...data.customers.map((x) => x.spent)) && c.spent > 0 && <Crown className="size-4 text-amber-500" aria-label="Top customer" />}</b>
                  <span className="flex flex-wrap items-center gap-x-3 text-xs text-stone-500"><a href={`tel:${c.phone}`} className="inline-flex items-center gap-1 hover:text-coffee-700" onClick={(e) => e.stopPropagation()}><Phone className="size-3" />{c.phone}</a><span>Last order {fmtWhen(c.lastAt)}</span></span>
                  {c.favourites.length > 0 && <span className="mt-0.5 block truncate text-xs text-stone-600">Favourites: {c.favourites.map((f) => `${f.name} ×${f.qty}`).join(', ')}</span>}
                </span>
                <span className="shrink-0 text-right"><span className="font-display text-xl text-coffee-700">{money(c.spent)}</span><span className="block text-[11px] text-stone-500">{c.orders} order{c.orders > 1 ? 's' : ''}</span></span>
                <ChevronDown className={`size-4 shrink-0 text-stone-400 transition ${open === 'c' + c.phone ? 'rotate-180' : ''}`} />
                <span className="sr-only">{i + 1}</span>
              </button>
              {open === 'c' + c.phone && (
                <ul className="space-y-3 border-t border-coffee-100 bg-coffee-50/40 p-3">
                  {c.orderIds.map((id) => byId.get(id)).filter((o): o is Order => Boolean(o)).map((o) => <OrderRow key={o.id} o={o} open toggle={() => {}} flat />)}
                </ul>
              )}
            </li>
          ))}
          {data.customers.length === 0 && <li className="card py-14 text-center text-stone-500">No customers in this period.</li>}
        </ul>
      )}
    </div>
  );
}

function OrderRow({ o, open, toggle, flat }: { o: Order; open: boolean; toggle: () => void; flat?: boolean }) {
  const { money } = useCafe();
  const v = o.payment.verified;
  return (
    <li className={flat ? 'rounded-2xl bg-white p-0 shadow-soft' : 'card overflow-hidden'}>
      <button className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 p-3.5 text-left sm:flex-nowrap" onClick={toggle} aria-expanded={open}>
        <span className="font-mono text-sm font-bold text-coffee-700">{o.code}</span>
        <span className="min-w-0 flex-1"><b className="block truncate text-sm">{o.customer.name}</b><span className="text-xs text-stone-500">{fmtWhen(o.createdAt)} · table {o.table?.label}</span></span>
        <StatusBadge status={o.status} />
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${v ? 'bg-green-100 text-green-800' : o.payment.status === 'paid' ? 'bg-amber-100 text-amber-800' : 'bg-stone-100 text-stone-600'}`}>
          {v ? <ShieldCheck className="size-3" /> : null}{v ? 'Verified' : o.payment.status === 'paid' ? 'Unverified' : o.payment.status === 'refunded' ? 'Refunded' : 'Unpaid'}
        </span>
        <span className="w-24 text-right font-semibold tabular-nums">{money(o.payment.status === 'paid' ? o.payment.amount : o.total)}</span>
        {!flat && <ChevronDown className={`size-4 shrink-0 text-stone-400 transition ${open ? 'rotate-180' : ''}`} />}
      </button>
      {open && (
        <div className="grid gap-4 border-t border-coffee-100 p-4 text-sm md:grid-cols-3">
          <div>
            <p className="label">Items ordered</p>
            <ul className="space-y-1">{o.items.map((l, i) => <li key={i} className="flex justify-between gap-2"><span><b>{l.qty}×</b> {l.name}{l.note && <span className="text-xs text-amber-700"> — “{l.note}”</span>}</span><span className="tabular-nums text-stone-600">{money(l.price * l.qty)}</span></li>)}</ul>
            <dl className="mt-2 space-y-0.5 border-t border-coffee-100 pt-2 text-xs text-stone-600">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(o.subtotal)}</dd></div>
              <div className="flex justify-between"><dt>Tax</dt><dd>{money(o.tax)}</dd></div>
              {o.payment.tip > 0 && <div className="flex justify-between"><dt>Tip</dt><dd>{money(o.payment.tip)}</dd></div>}
              <div className="flex justify-between text-sm font-bold text-ink"><dt>Total</dt><dd>{money(o.total + (o.payment.tip || 0))}</dd></div>
            </dl>
            {o.note && <p className="mt-2 rounded-lg bg-amber-50 px-2 py-1.5 text-xs text-amber-800">Note: {o.note}</p>}
          </div>
          <div>
            <p className="label">Customer & payment</p>
            <p className="font-semibold">{o.customer.name}</p>
            <a href={`tel:${o.customer.phone}`} className="inline-flex items-center gap-1 text-xs text-stone-600 hover:text-coffee-700"><Phone className="size-3" />{o.customer.phone}</a>
            <p className="mt-2 text-xs text-stone-500">{o.type === 'preorder' ? `Reservation · arrival ${o.arrivalAt ? fmtWhen(o.arrivalAt) : '—'}` : 'Dine-in'} · {o.table?.zone}</p>
            <dl className="mt-2 space-y-0.5 text-xs">
              <div className="flex justify-between"><dt className="text-stone-500">Payment</dt><dd className="font-semibold capitalize">{o.payment.status.replace('-', ' ')}</dd></div>
              {o.payment.status === 'paid' && <>
                <div className="flex justify-between"><dt className="text-stone-500">Method</dt><dd className="capitalize">{payLabel(o.payment)}</dd></div>
                <div className="flex justify-between"><dt className="text-stone-500">Reference</dt><dd className="font-mono">{o.payment.ref}</dd></div>
                <div className="flex justify-between"><dt className="text-stone-500">Paid at</dt><dd>{fmtTime(o.payment.paidAt)}</dd></div>
              </>}
              <div className="flex justify-between"><dt className="text-stone-500">Verified by</dt><dd className="font-semibold">{v ? `${v.by} · ${fmtTime(v.at)}` : '—'}</dd></div>
              {v?.note && <div className="flex justify-between gap-2"><dt className="text-stone-500">Note</dt><dd className="text-right">{v.note}</dd></div>}
            </dl>
            {o.feedback && <p className="mt-2 flex items-center gap-1 text-xs"><Star className="size-3.5 fill-amber-400 text-amber-400" />{o.feedback.rating}/5{o.feedback.comment && <span className="truncate text-stone-600"> — “{o.feedback.comment}”</span>}</p>}
          </div>
          <div>
            <p className="label">Timeline</p>
            <ol className="relative space-y-2 border-l-2 border-coffee-100 pl-4 text-xs">
              {o.history.map((h, i) => <li key={i} className="relative"><span className="absolute -left-[22px] top-1 size-2.5 rounded-full bg-coffee-600" /><b className="capitalize">{h.status}</b><span className="ml-2 text-stone-500">{fmtTime(h.at)}</span></li>)}
              {(o.paymentLog ?? []).map((p, i) => <li key={'p' + i} className="relative"><span className="absolute -left-[22px] top-1 size-2.5 rounded-full bg-amber-500" /><b>{p.event}</b><span className="block text-stone-500">{p.by} · {fmtTime(p.at)}</span></li>)}
            </ol>
          </div>
        </div>
      )}
    </li>
  );
}
