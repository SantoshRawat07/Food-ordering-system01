'use client';

import { useFeedback } from '@/lib/feedback';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Eye, Search, Trash2 } from 'lucide-react';
import { api } from '@/lib/api';
import { useCafe } from '@/lib/cafe';
import { fmtWhen } from '@/lib/format';
import type { Order } from '@/lib/types';
import { useDash } from '@/components/dashboard/DashContext';
import { Modal, PageHead } from '@/components/dashboard/ui';
import { payLabel } from '@/lib/orderStatus';
import { StatusBadge } from '@/components/ui';

export default function History() {
  const { confirm, toast } = useFeedback();
  const [view, setView] = useState<Order | null>(null);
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
    if (!(await confirm({ message: `Delete order ${o.code}? This removes it from your sales figures.` }))) return;
    try { await api(`/admin/orders/${o.id}`, { method: 'DELETE', token }); load(); toast(`Order ${o.code} deleted`); } catch (e) { guard(e); toast((e as Error).message, 'error'); }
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
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="bg-coffee-50 text-xs uppercase tracking-wide text-stone-500"><tr>{['Order', 'Name', 'Status', ''].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}</tr></thead>
          <tbody>
            {shown.map((o) => (
              <tr key={o.id} className="border-t border-coffee-50 hover:bg-coffee-50/40">
                <td className="px-4 py-2.5 font-mono text-xs font-bold text-coffee-700">{o.code}{o.demo && <span className="ml-1.5 rounded bg-stone-100 px-1 text-[9px] font-semibold text-stone-500">SAMPLE</span>}</td>
                <td className="px-4 py-2.5 font-medium">{o.customer.name}</td>
                <td className="px-4 py-2.5"><StatusBadge status={o.status} /></td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right">
                  <button onClick={() => setView(o)} className="btn-outline !px-3 !py-1.5 text-xs"><Eye className="size-3.5" />View detail</button>
                  <button disabled={['pending', 'approved', 'preparing', 'ready'].includes(o.status)} onClick={() => remove(o)} className="ml-1 inline-grid size-8 place-items-center rounded-lg align-middle bg-red-50 text-red-600 hover:bg-red-100 disabled:opacity-25" aria-label={`Delete order ${o.code}`}><Trash2 className="size-4" /></button>
                </td>
              </tr>
            ))}
            {rows && shown.length === 0 && <tr><td colSpan={4} className="py-14 text-center text-stone-500">No orders found.</td></tr>}
            {!rows && <tr><td colSpan={4} className="py-14 text-center text-stone-500">Loading…</td></tr>}
          </tbody>
        </table>
      </div>
      {view && (
        <Modal title={`Order ${view.code}`} onClose={() => setView(null)}>
          <div className="space-y-4 p-5 text-sm">
            <div className="flex flex-wrap items-center gap-2"><StatusBadge status={view.status} /><span className="text-stone-500">{fmtWhen(view.createdAt)} · table {view.table?.label} · {view.type === 'preorder' ? 'Reservation' : 'Dine-in'}</span></div>
            <div><p className="label">Customer</p><p className="font-semibold">{view.customer.name}</p><a href={`tel:${view.customer.phone}`} className="text-xs text-stone-600 hover:text-coffee-700">{view.customer.phone}</a></div>
            <div>
              <p className="label">Items</p>
              <ul className="divide-y divide-coffee-50">
                {view.items.map((l, i) => <li key={i} className="flex justify-between gap-2 py-1.5"><span><b>{l.qty}×</b> {l.name}{l.note && <span className="text-xs text-amber-700"> — “{l.note}”</span>}{l.addStatus === 'rejected' && <span className="ml-1 text-xs text-red-600">(declined)</span>}</span><span className="tabular-nums text-stone-600">{money(l.price * l.qty)}</span></li>)}
              </ul>
              <dl className="mt-2 space-y-0.5 border-t border-coffee-100 pt-2 text-xs text-stone-600">
                <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(view.subtotal)}</dd></div>
                <div className="flex justify-between"><dt>Tax</dt><dd>{money(view.tax)}</dd></div>
                <div className="flex justify-between text-sm font-bold text-ink"><dt>Total</dt><dd>{money(view.total)}</dd></div>
              </dl>
            </div>
            <div>
              <p className="label">Payment</p>
              <p className={view.payment.status === 'cash-due' ? 'font-semibold text-red-600' : 'font-semibold'}>{view.payment.status === 'paid' ? `Paid · ${payLabel(view.payment)}` : view.payment.status === 'cash-due' ? 'Cash due at counter' : view.payment.status.replace('-', ' ')}</p>
              <p className="text-xs text-stone-500">{view.payment.verified ? `Verified by ${view.payment.verified.by}` : view.payment.status === 'paid' ? 'Not verified yet' : ''}{view.payment.ref ? ` · Ref ${view.payment.ref}` : ''}</p>
            </div>
            <div>
              <p className="label">Timeline</p>
              <ol className="space-y-1 text-xs">{view.history.map((h, i) => <li key={i}><b className="capitalize">{h.status}</b> <span className="text-stone-500">{fmtWhen(h.at)}</span></li>)}</ol>
            </div>
            {view.feedback && <p className="text-xs">Rating: {view.feedback.rating}/5{view.feedback.comment ? ` — “${view.feedback.comment}”` : ''}</p>}
          </div>
        </Modal>
      )}
    </div>
  );
}
