'use client';

import { useFeedback } from '@/lib/feedback';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BellRing, CalendarDays, CircleDollarSign, ClipboardList, Loader2, Receipt, Sparkles, Star, Trash2, TrendingUp, Armchair } from 'lucide-react';
import { api } from '@/lib/api';
import { useCafe } from '@/lib/cafe';
import { fmtTime, timeAgo } from '@/lib/format';
import { useDash } from '@/components/dashboard/DashContext';
import { BarChart, ChartCard, Donut, HBars, Kpi, SERIES, compact } from '@/components/dashboard/charts';
import { StatusBadge } from '@/components/ui';
import { useSalesReport } from '@/components/dashboard/useSalesReport';

interface Analytics {
  days: number;
  series: { date: string; orders: number; sales: number; paid: number }[];
  totals: { sales: number; orders: number; avgOrder: number; todaySales: number; todayOrders: number; salesChange: number | null; rating: number | null; reviews: number };
  status: Record<string, number>;
  types: Record<string, number>;
  payment: Record<string, number>;
  hours: number[];
  topItems: { name: string; qty: number; revenue: number }[];
  categories: { id: string; name: string; revenue: number }[];
  demoOrders: number;
}

export default function Overview() {
  const { isAdmin } = useDash();
  return isAdmin ? <AdminOverview /> : <StaffOverview />;
}

/* ------------------------------------------------------------------ admin */

function AdminOverview() {
  const { confirm, toast } = useFeedback();
  const { token, guard, orders, stats } = useDash();
  const { money } = useCafe();
  const [days, setDays] = useState(14);
  const [data, setData] = useState<Analytics | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api<Analytics>(`/admin/analytics?days=${days}`, { token }).then(setData).catch(guard), [days, token, guard]);
  useEffect(() => { load(); const t = setInterval(load, 30_000); return () => clearInterval(t); }, [load]);
  useEffect(() => { if (orders.length) load(); }, [orders.length, load]);

  async function demo(method: 'POST' | 'DELETE') {
    if (method === 'DELETE' && !(await confirm({ message: 'Remove all sample orders? Real orders are not touched.' }))) return;
    setBusy(true);
    try { await api('/admin/demo-data', { method, body: method === 'POST' ? {} : undefined, token }); await load(); toast(method === 'DELETE' ? 'Sample orders deleted' : 'Sample orders added'); } catch (e) { guard(e); } finally { setBusy(false); }
  }

  if (!data) return <p className="py-20 text-center text-stone-500"><Loader2 className="mx-auto mb-2 size-6 animate-spin" />Loading analytics…</p>;
  const t = data.totals;
  const every = data.days > 20 ? 5 : data.days > 10 ? 2 : 1;
  const day = (iso: string) => new Date(iso + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const weekday = (iso: string) => new Date(iso + 'T00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const inProgress = ['pending', 'approved', 'preparing', 'ready'].reduce((s, k) => s + (data.status[k] || 0), 0);
  const declined = (data.status.rejected || 0) + (data.status.cancelled || 0);
  const hoursFrom = data.hours.findIndex((n) => n > 0);
  const hoursTo = data.hours.length - 1 - [...data.hours].reverse().findIndex((n) => n > 0);
  const hourSlice = hoursFrom < 0 ? [] : data.hours.map((n, h) => ({ n, h })).slice(Math.min(hoursFrom, 7), Math.max(hoursTo, 20) + 1);
  const empty = t.orders === 0;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm text-stone-600"><CalendarDays className="size-4 text-coffee-600" />Showing the last {data.days} days</p>
        <div className="flex gap-1 rounded-xl bg-white p-1 text-sm font-semibold shadow-soft" role="group" aria-label="Period">
          {[7, 14, 30].map((d) => <button key={d} onClick={() => setDays(d)} aria-pressed={days === d} className={`rounded-lg px-3.5 py-1.5 transition ${days === d ? 'bg-coffee-700 text-white' : 'text-coffee-800/70 hover:bg-coffee-50'}`}>{d} days</button>)}
        </div>
      </div>

      {empty && (
        <div className="card flex flex-wrap items-center gap-4 border-amber-200 bg-amber-50 p-4">
          <Sparkles className="size-6 text-amber-600" />
          <p className="min-w-60 flex-1 text-sm text-amber-900"><b>No sales yet.</b> Charts fill up as guests order. Want to see how the dashboard looks with data? Add sample orders — you can remove them anytime.</p>
          <button className="btn-primary" disabled={busy} onClick={() => demo('POST')}>{busy && <Loader2 className="size-4 animate-spin" />}Add sample data</button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi icon={TrendingUp} label={`Sales · ${data.days} days`} value={money(Math.round(t.sales))} delta={t.salesChange} />
        <Kpi icon={Receipt} label="Orders" value={t.orders} tone="sky" />
        <Kpi icon={CircleDollarSign} label="Avg order value" value={money(Math.round(t.avgOrder))} tone="green" />
        <Kpi icon={BellRing} label={`Today · ${t.todayOrders} order${t.todayOrders === 1 ? '' : 's'}`} value={money(Math.round(t.todaySales))} tone="amber" />
        <Kpi icon={Star} label={`Rating · ${t.reviews} reviews`} value={t.rating ? t.rating.toFixed(1) : '—'} tone="amber" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <ChartCard
          title="Sales per day" subtitle="Paid vs. still to be paid"
          legend={[{ label: 'Paid', color: SERIES.primary }, { label: 'Not paid yet', color: SERIES.soft }]}
          table={{ head: ['Day', 'Paid', 'Unpaid', 'Total'], rows: data.series.map((d) => [day(d.date), money(d.paid), money(Math.max(0, d.sales - d.paid)), money(d.sales)]) }}
        >
          <BarChart
            format={money} labelEvery={every} height={300}
            data={data.series.map((d) => ({ label: weekday(d.date), short: day(d.date), parts: [{ name: 'Paid', value: Math.min(d.paid, d.sales), color: SERIES.primary }, { name: 'Not paid yet', value: Math.max(0, d.sales - d.paid), color: SERIES.soft }] }))}
          />
        </ChartCard>

        <ChartCard title="Orders by status" subtitle={`${data.days}-day total`} table={{ head: ['Status', 'Orders'], rows: [['Completed', data.status.completed || 0], ['In progress', inProgress], ['Declined / cancelled', declined]] }}>
          <Donut centre={String(t.orders + declined)} sub="orders" slices={[
            { label: 'Completed', value: data.status.completed || 0, color: SERIES.primary },
            { label: 'In progress', value: inProgress, color: SERIES.amber },
            { label: 'Declined / cancelled', value: declined, color: SERIES.stone },
          ]} />
          <div className="mt-5 border-t border-coffee-100 pt-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-stone-500">Dine-in vs reservations</p>
            <Donut centre={String((data.types['dine-in'] || 0) + (data.types.preorder || 0))} sub="orders" slices={[
              { label: 'Dine-in', value: data.types['dine-in'] || 0, color: SERIES.primary },
              { label: 'Reservation', value: data.types.preorder || 0, color: SERIES.soft },
            ]} />
          </div>
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Orders per day" subtitle="How busy each day was" table={{ head: ['Day', 'Orders'], rows: data.series.map((d) => [day(d.date), d.orders]) }}>
          <BarChart height={190} format={(n) => `${n} order${n === 1 ? '' : 's'}`} labelEvery={every} data={data.series.map((d) => ({ label: weekday(d.date), short: day(d.date), parts: [{ name: 'Orders', value: d.orders, color: SERIES.primary }] }))} />
        </ChartCard>
        <ChartCard title="Busiest hours" subtitle="Orders by time of day" table={{ head: ['Hour', 'Orders'], rows: hourSlice.map(({ n, h }) => [`${h}:00`, n]) }}>
          {hourSlice.length ? (
            <BarChart height={190} format={(n) => `${n} order${n === 1 ? '' : 's'}`} labelEvery={2} data={hourSlice.map(({ n, h }) => ({ label: `${h}:00 – ${h + 1}:00`, short: `${h}`, parts: [{ name: 'Orders', value: n, color: SERIES.primary }] }))} />
          ) : <p className="py-14 text-center text-sm text-stone-400">No data yet.</p>}
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard title="Best sellers" subtitle="Portions sold" table={{ head: ['Item', 'Sold', 'Revenue'], rows: data.topItems.map((i) => [i.name, i.qty, money(i.revenue)]) }}>
          <HBars rows={data.topItems.map((i) => ({ label: i.name, value: i.qty }))} format={(n) => String(n)} />
        </ChartCard>
        <ChartCard title="Revenue by category" subtitle="Where the money comes from" table={{ head: ['Category', 'Revenue'], rows: data.categories.map((c) => [c.name, money(c.revenue)]) }}>
          <HBars rows={data.categories.map((c) => ({ label: c.name, value: c.revenue }))} format={(n) => `${compact(n)}`} color={SERIES.soft} />
        </ChartCard>
        <section className="card flex flex-col p-4 sm:p-5">
          <header className="mb-3 flex items-center justify-between"><h2 className="font-bold">Live right now</h2><Link href="/dashboard/orders" className="flex items-center gap-1 text-xs font-semibold text-coffee-700 hover:underline">Open board<ArrowRight className="size-3.5" /></Link></header>
          <div className="mb-3 grid grid-cols-3 gap-2 text-center">
            {[['Waiting', orders.filter((o) => o.status === 'pending').length, 'bg-amber-100 text-amber-800'], ['Cooking', orders.filter((o) => ['approved', 'preparing'].includes(o.status)).length, 'bg-orange-100 text-orange-800'], ['Ready', orders.filter((o) => o.status === 'ready').length, 'bg-green-100 text-green-800']].map(([l, n, c]) => (
              <div key={l as string} className={`rounded-xl py-2.5 ${c}`}><p className="text-xl font-extrabold tabular-nums">{n}</p><p className="text-[11px] font-semibold">{l}</p></div>
            ))}
          </div>
          <p className="flex items-center gap-2 text-sm text-stone-600"><Armchair className="size-4 text-coffee-600" />{stats?.activeTables ?? 0} of {stats?.tables ?? 0} tables in use</p>
          {data.demoOrders > 0 && (
            <button className="btn-danger mt-auto !justify-start" disabled={busy} onClick={() => demo('DELETE')}><Trash2 className="size-4" />Remove {data.demoOrders} sample orders</button>
          )}
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ staff */

function TopSellers() {
  const { money } = useCafe();
  const data = useSalesReport(30);
  if (!data) return null;
  const s = data.summary;
  return (
    <section className="card p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">Income &amp; best sellers · last 30 days</h2>
        <Link href="/dashboard/sales" className="text-sm font-semibold text-coffee-700 hover:underline">Full sales &amp; history →</Link>
      </div>
      <div className="grid gap-4 md:grid-cols-[1fr_2fr]">
        <div className="rounded-2xl bg-coffee-50 p-4"><p className="text-xs font-semibold uppercase text-coffee-700/70">Total income</p><p className="font-display text-3xl text-coffee-800">{money(s.income)}</p><p className="text-xs text-stone-500">{s.orders} orders · {s.customers} customers</p>{s.awaitingVerification > 0 && <p className="mt-2 text-xs font-semibold text-amber-700">{s.awaitingVerification} payment(s) not verified</p>}</div>
        <ol className="space-y-1.5 text-sm">
          {data.topFoods.slice(0, 5).map((f, i) => <li key={f.itemId} className="flex items-center gap-3"><span className="grid size-6 place-items-center rounded-full bg-coffee-700 text-xs font-bold text-white">{i + 1}</span><span className="flex-1 truncate font-semibold">{f.name}</span><span className="text-stone-500">{f.qty} sold</span><span className="w-20 text-right tabular-nums">{money(f.revenue)}</span></li>)}
          {data.topFoods.length === 0 && <li className="py-4 text-center text-stone-400">No sales yet.</li>}
        </ol>
      </div>
    </section>
  );
}

function StaffOverview() {
  const { orders, stats } = useDash();
  const { money } = useCafe();
  const waiting = orders.filter((o) => o.status === 'pending');
  const ready = orders.filter((o) => o.status === 'ready');
  const cooking = orders.filter((o) => ['approved', 'preparing'].includes(o.status));
  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi icon={ClipboardList} label="Orders today" value={stats?.ordersToday ?? '—'} tone="sky" />
        <Kpi icon={CircleDollarSign} label="Paid today" value={money(stats?.revenueToday ?? 0)} tone="green" />
        <Kpi icon={BellRing} label="Awaiting approval" value={waiting.length} tone="amber" />
        <Kpi icon={Armchair} label="Tables in use" value={`${stats?.activeTables ?? 0}/${stats?.tables ?? 0}`} />
        <Kpi icon={Star} label="Avg rating" value={stats?.rating ? stats.rating.toFixed(1) : '—'} tone="amber" />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {[
          { title: 'Needs approval', list: waiting, tone: 'bg-amber-100 text-amber-800' },
          { title: 'In the kitchen', list: cooking, tone: 'bg-orange-100 text-orange-800' },
          { title: 'Ready for pickup', list: ready, tone: 'bg-green-100 text-green-800' },
        ].map((c) => (
          <section key={c.title} className="card p-4">
            <h2 className="mb-3 flex items-center justify-between font-bold">{c.title}<span className={`rounded-full px-2.5 py-0.5 text-xs ${c.tone}`}>{c.list.length}</span></h2>
            <ul className="space-y-2">
              {c.list.slice(0, 5).map((o) => (
                <li key={o.id} className="flex items-center gap-3 rounded-xl bg-coffee-50/70 p-2.5 text-sm">
                  <span className="grid size-9 place-items-center rounded-lg bg-coffee-700 text-xs font-extrabold text-white">{o.table?.label}</span>
                  <span className="min-w-0 flex-1 truncate"><b>{o.customer.name}</b><span className="block text-xs text-stone-500">{o.items.reduce((s, l) => s + l.qty, 0)} items · {timeAgo(o.createdAt)}</span></span>
                  <span className="font-mono text-xs font-bold text-coffee-700">{o.code}</span>
                </li>
              ))}
              {c.list.length === 0 && <li className="py-6 text-center text-sm text-stone-400">Nothing here</li>}
            </ul>
          </section>
        ))}
      </div>
      <Link href="/dashboard/orders" className="btn-primary btn-lg w-full sm:w-auto">Open the live order board<ArrowRight className="size-5" /></Link>
      <TopSellers />
      <section className="card p-4">
        <h2 className="mb-3 font-bold">Latest orders</h2>
        <ul className="divide-y divide-coffee-50">
          {orders.slice(0, 8).map((o) => (
            <li key={o.id} className="flex items-center gap-3 py-2.5 text-sm">
              <span className="font-mono text-xs font-bold text-coffee-700">{o.code}</span>
              <span className="min-w-0 flex-1 truncate">{o.customer.name} · table {o.table?.label}</span>
              <span className="hidden text-xs text-stone-500 sm:block">{fmtTime(o.createdAt)}</span>
              <span className="tabular-nums font-semibold">{money(o.total)}</span>
              <StatusBadge status={o.status} />
            </li>
          ))}
          {orders.length === 0 && <li className="py-8 text-center text-sm text-stone-400">No orders yet today.</li>}
        </ul>
      </section>
    </div>
  );
}
