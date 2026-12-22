'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useCafe } from '@/lib/cafe';
import { fmtWhen } from '@/lib/format';
import type { Order } from '@/lib/types';
import { useDash } from '@/components/dashboard/DashContext';
import { PageHead } from '@/components/dashboard/ui';
import { StatusBadge } from '@/components/ui';

export default function History() {
  const { token, guard, orders: live } = useDash();
  const { money } = useCafe();
  const [rows, setRows] = useState<Order[] | null>(null);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');

  const load = useCallback(() => api<{ orders: Order[]; total: number }>('/admin/orders', { token }).then((r) => { setRows(r.orders); setTotal(r.total); }).catch(guard), [token, guard]);
  useEffect(() => { load(); }, [load, live.length]);

  const shown = useMemo(() => (rows ?? []).filter((o) => (status === 'all' || o.status === status) && (!q || `${o.code} ${o.customer.name} ${o.customer.phone} ${o.table?.label}`.toLowerCase().includes(q.toLowerCase()))), [rows, q, status]);

  async function remove(o: Order) {
    if (!confirm(`Delete order ${o.code}? This removes it from your sales figures.`)) return;
    try { await api(`/admin/orders/${o.id}`, { method: 'DELETE', token }); load(); } catch (e) { guard(e); alert((e as Error).message); }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHead title="Order history" subtitle={rows ? `Latest ${rows.length} of ${total} orders` : undefined} />
      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-coffee-700/60" />
          <input className="input !pl-9" placeholder="Search code, name, phone, table…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search orders" />
        </div>
        <select className="input !w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="all">All statuses</option>
          {['pending', 'approved', 'preparing', 'ready', 'completed', 'rejected', 'cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-coffee-50 text-xs uppercase tracking-wide text-stone-500"><tr>{['Code', 'Guest', 'Table', 'Items', 'Total', 'Payment', 'Status', 'When', ''].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
          <tbody>
            {shown.map((o) => (
              <tr key={o.id} className="border-t border-coffee-50 hover:bg-coffee-50/40">
                <td className="px-4 py-2.5 font-mono text-xs font-bold text-coffee-700">{o.code}{o.demo && <span className="ml-1.5 rounded bg-stone-100 px-1 text-[9px] font-semibold text-stone-500">SAMPLE</span>}</td>
                <td className="px-4 py-2.5"><span className="font-medium">{o.customer.name}</span><span className="block text-xs text-stone-500">{o.customer.phone}</span></td>
                <td className="px-4 py-2.5">{o.table?.label}</td>
                <td className="px-4 py-2.5 tabular-nums">{o.items.reduce((s, l) => s + l.qty, 0)}</td>
                <td className="px-4 py-2.5 font-semibold tabular-nums">{money(o.total)}</td>
                <td className="px-4 py-2.5 text-xs capitalize">{o.payment.status === 'paid' ? `Paid · ${o.payment.method}` : o.payment.status.replace('-', ' ')}</td>
                <td className="px-4 py-2.5"><StatusBadge status={o.status} /></td>
                <td className="whitespace-nowrap px-4 py-2.5 text-xs text-stone-500">{fmtWhen(o.createdAt)}</td>
                <td className="px-2 py-2.5"><button disabled={['pending', 'approved', 'preparing', 'ready'].includes(o.status)} onClick={() => remove(o)} className="grid size-8 place-items-center rounded-lg text-red-600 hover:bg-red-50 disabled:opacity-25" aria-label={`Delete order ${o.code}`}><Trash2 className="size-4" /></button></td>
              </tr>
            ))}
            {rows && shown.length === 0 && <tr><td colSpan={9} className="py-14 text-center text-stone-500">No orders found.</td></tr>}
            {!rows && <tr><td colSpan={9} className="py-14 text-center text-stone-500">Loading…</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
