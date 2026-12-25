'use client';

import { useFeedback } from '@/lib/feedback';
import { payLabel } from '@/lib/orderStatus';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing, Camera, Check, CircleDollarSign, Flame, Footprints, HandPlatter, ImagePlus, Loader2, MessageSquareText, Phone,
  PartyPopper, ShieldCheck, Timer, Trash2, X,
} from 'lucide-react';
import { api, assetUrl, uploadGalleryImage, MAX_PER_VIEW, VIEW_SLOTS, type GalleryItem, type ViewKey } from '@/lib/api';
import { useCafe } from '@/lib/cafe';
import { fmtTime, fmtWhen, minutesUntil, timeAgo } from '@/lib/format';
import { resizeImage } from '@/lib/image';
import type { CafeTable, FeedbackRow, Order, Sms } from '@/lib/types';
import { ErrorBox, Stars, StatusBadge } from '@/components/ui';
import { Modal } from './ui';

const REASONS = ['Item sold out', 'Kitchen is closing soon', 'Table not available', 'Too busy right now'];

export function OrdersBoard({ orders, token, guard }: { orders: Order[]; token: string; guard: (e: unknown) => void }) {
  const { toast } = useFeedback();
  const [declining, setDeclining] = useState<Order | null>(null);
  const [verifying, setVerifying] = useState<Order | null>(null);
  const [showDone, setShowDone] = useState(false);
  const cols = useMemo(() => {
    const by = (s: Order['status']) => orders.filter((o) => o.status === s).sort((a, b) => (a.createdAt > b.createdAt ? 1 : -1));
    return [
      { key: 'pending', title: 'New — approve', icon: BellRing, tone: 'amber', list: by('pending') },
      { key: 'approved', title: 'Kitchen queue', icon: Timer, tone: 'sky', list: by('approved') },
      { key: 'preparing', title: 'Cooking', icon: Flame, tone: 'orange', list: by('preparing') },
      { key: 'ready', title: 'Ready — pickup', icon: HandPlatter, tone: 'green', list: by('ready') },
      { key: 'pay', title: 'Eating — payment', icon: CircleDollarSign, tone: 'violet', list: by('completed').filter((o) => !o.payment.verified) },
    ];
  }, [orders]);
  const done = orders.filter((o) => ['rejected', 'cancelled'].includes(o.status) || (o.status === 'completed' && o.payment.verified));

  const act = useCallback(async (o: Order, path: string, body: unknown) => {
    try { await api(`/staff/orders/${o.id}/${path}`, { body, token }); if (path === 'review-additions') toast((body as { decision: string }).decision === 'approve' ? 'Extra food approved — customer notified' : 'Extra food declined — customer notified'); } catch (e) { guard(e); toast((e as Error).message, 'error'); }
  }, [token, guard, toast]);

  const TONE: Record<string, string> = { amber: 'bg-amber-100 text-amber-800', sky: 'bg-sky-100 text-sky-800', orange: 'bg-orange-100 text-orange-800', green: 'bg-green-100 text-green-800', violet: 'bg-violet-100 text-violet-800' };

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 xl:flex xl:items-start xl:overflow-x-auto xl:pb-3">
        {cols.map((c) => (
          <section key={c.key} className="rounded-2xl bg-coffee-100/40 p-2.5 xl:w-[300px] xl:min-w-[290px] xl:flex-1 xl:shrink-0">
            <h2 className={`mb-2.5 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold ${TONE[c.tone]}`}>
              <c.icon className="size-4" />{c.title}<span className="ml-auto rounded-full bg-white/70 px-2 text-xs">{c.list.length}</span>
            </h2>
            <div className="space-y-2.5">
              {c.list.map((o) => <OrderCard key={o.id} o={o} act={act} onDecline={() => setDeclining(o)} onVerify={() => setVerifying(o)} />)}
              {c.list.length === 0 && <p className="px-2 py-6 text-center text-xs text-stone-400">Nothing here</p>}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-5">
        <button className="btn-outline" onClick={() => setShowDone((s) => !s)}>{showDone ? 'Hide' : 'Show'} finished orders ({done.length})</button>
        {showDone && (
          <div className="mt-3 grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {done.map((o) => (
              <div key={o.id} className="card flex items-center gap-3 p-3 text-sm">
                <span className="grid size-10 place-items-center rounded-xl bg-coffee-50 font-mono text-xs font-bold text-coffee-800">{o.code}</span>
                <div className="min-w-0 flex-1"><p className="truncate font-semibold">{o.customer.name} · {o.table?.label}</p><p className="text-xs text-stone-500">{fmtTime(o.createdAt)} · {o.payment.verified ? `verified by ${o.payment.verified.by}` : o.payment.status === 'paid' ? 'paid' : 'unpaid'}</p></div>
                <StatusBadge status={o.status} />
              </div>
            ))}
          </div>
        )}
      </div>

      {verifying && (
        <VerifyPaymentDialog
          order={orders.find((x) => x.id === verifying.id) ?? verifying} onClose={() => setVerifying(null)}
          onConfirm={async (body) => { await api(`/staff/orders/${verifying.id}/verify-payment`, { body, token }); setVerifying(null); }}
          guard={guard}
        />
      )}

      {declining && (
        <DeclineDialog
          order={declining} onClose={() => setDeclining(null)}
          onConfirm={async (reason) => { await act(declining, 'status', { status: 'rejected', reason }); setDeclining(null); }}
        />
      )}
    </>
  );
}

function OrderCard({ o, act, onDecline, onVerify }: { o: Order; act: (o: Order, p: string, b: unknown) => Promise<void>; onDecline: () => void; onVerify: () => void }) {
  const { money } = useCafe();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => { setBusy(true); await fn(); setBusy(false); };
  const isPre = o.type === 'preorder';
  const startIn = minutesUntil(o.startCookingAt);
  const unpaid = o.payment.status !== 'paid';
  const verified = Boolean(o.payment.verified);

  return (
    <article className={`card p-3.5 ${o.status === 'pending' ? 'border-amber-300 ring-2 ring-amber-200' : ''}`}>
      <div className="flex items-start gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-coffee-600 text-lg font-extrabold text-white">{o.table?.label}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate font-bold">{o.customer.name}</p>
            <span className="font-mono text-sm font-bold text-coffee-700">{o.code}</span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500">
            <a href={`tel:${o.customer.phone}`} className="inline-flex items-center gap-1 hover:text-coffee-700"><Phone className="size-3" />{o.customer.phone}</a>
            <span>{timeAgo(o.createdAt)}</span>
          </div>
        </div>
      </div>

      {isPre && (
        <div className="mt-2.5 flex flex-wrap gap-1.5 text-xs font-semibold">
          <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-1 text-violet-800"><Footprints className="size-3" />{o.atCafe ? 'Already in the café' : `Arrives ${fmtWhen(o.arrivalAt!)}`}</span>
          {o.startCookingAt && o.status === 'approved' && <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2 py-1 text-sky-800"><Timer className="size-3" />Auto-cook {startIn !== null && startIn > 0 ? `in ${startIn} min (${fmtTime(o.startCookingAt)})` : 'now'}</span>}
          {o.arrived && !o.atCafe && <span className="inline-flex items-center gap-1 rounded-full bg-coffee-600 px-2 py-1 text-white"><Check className="size-3" />Arrived</span>}
        </div>
      )}

      <ul className="mt-2.5 space-y-0.5 border-t border-coffee-50 pt-2 text-sm">
        {o.items.map((l, i) => (
          <li key={i}><b>{l.qty}×</b> {l.name}{l.added && <span className={`ml-1 rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-white ${l.addStatus === 'rejected' ? 'bg-stone-500' : l.addStatus === 'approved' ? 'bg-coffee-600' : 'bg-red-600'}`}>{l.addStatus === 'rejected' ? 'Declined' : l.addStatus === 'approved' ? 'Approved' : 'New'}</span>}{l.note && <span className="text-xs text-amber-700"> — “{l.note}”</span>}</li>
        ))}
      </ul>
      {o.note && <p className="mt-1.5 rounded-lg bg-amber-50 px-2 py-1.5 text-xs text-amber-800">Note: {o.note}</p>}
      {(o.additionsPending ?? 0) > 0 && (
        <div className="mt-2 rounded-xl border-2 border-red-300 bg-red-50 p-2.5 text-xs text-red-900">
          <p className="flex items-center gap-1.5 font-bold"><BellRing className="size-4" />Customer added new food — approve it?</p>
          <div className="mt-2 flex gap-2">
            <button className="btn-primary flex-1 !py-1.5" disabled={busy} onClick={() => run(() => act(o, 'review-additions', { decision: 'approve' }))}><Check className="size-4" />Approve → kitchen</button>
            <button className="btn-danger flex-1 !py-1.5" disabled={busy} onClick={() => run(() => act(o, 'review-additions', { decision: 'reject', reason: 'Not available on the menu today' }))}><X className="size-4" />Not on menu today</button>
          </div>
        </div>
      )}
      {o.additionLog && o.additionLog.length > 0 && <p className="mt-1.5 text-[11px] text-stone-500">{o.additionLog[o.additionLog.length - 1].text}</p>}

      <div className="mt-2.5 flex items-center justify-between text-sm">
        <span className="font-bold tabular-nums">{money(o.total)}</span>
        <span className={`inline-flex items-center gap-1 text-xs font-semibold ${o.payment.status === 'cash-due' ? 'text-red-600' : unpaid ? 'text-stone-500' : 'text-coffee-700'}`}>
          <CircleDollarSign className="size-3.5" />{o.payment.status === 'paid' ? `Paid · ${payLabel(o.payment)}` : o.payment.status === 'cash-due' ? 'Cash due at counter' : 'Unpaid'}
        </span>
      </div>
      {o.status !== 'pending' && (
        <div className={`mt-2 flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs ${verified ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-900'}`}>
          {verified ? <ShieldCheck className="size-4 shrink-0" /> : <CircleDollarSign className="size-4 shrink-0" />}
          <span className="min-w-0 flex-1">
            {verified ? <><b>Payment verified</b> by {o.payment.verified!.by} · {fmtTime(o.payment.verified!.at)}</> : <b>Payment not verified</b>}
          </span>
          {!verified && <button className="shrink-0 rounded-full bg-amber-600 px-3 py-1 font-semibold text-white hover:bg-amber-700" disabled={busy} onClick={onVerify}>Verify</button>}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2 [&_.btn-primary]:rounded-xl [&_.btn-danger]:rounded-xl [&_.btn-primary]:text-center">
        {o.status === 'pending' && (<>
          <button className="btn-primary flex-1" disabled={busy} onClick={() => run(() => act(o, 'status', { status: 'approved' }))}><Check className="size-4" />Approve → kitchen</button>
          <button className="btn-danger" disabled={busy} onClick={onDecline} aria-label="Decline order"><X className="size-4" /></button>
        </>)}
        {o.status === 'approved' && (<>
          <button className="btn-primary flex-1" disabled={busy} onClick={() => run(() => act(o, 'status', { status: 'preparing' }))}><Flame className="size-4" />{isPre ? 'Start cooking now' : 'Start cooking'}</button>
          <button className="btn-danger" disabled={busy} onClick={onDecline} aria-label="Cancel order"><X className="size-4" /></button>
        </>)}
        {o.status === 'preparing' && (
          <button className="btn-primary flex-1" disabled={busy} onClick={() => run(() => act(o, 'status', { status: 'ready' }))}><MessageSquareText className="size-4" />Ready · text customer</button>
        )}
        {o.status === 'ready' && (
          <button className="btn-primary flex-1" disabled={busy} onClick={() => run(() => act(o, 'status', { status: 'completed' }))}><PartyPopper className="size-4" />Picked up</button>
        )}
        {o.status === 'completed' && !verified && (
          <button className="btn-primary flex-1" disabled={busy} onClick={onVerify}><ShieldCheck className="size-4" />Take &amp; verify payment</button>
        )}
      </div>
    </article>
  );
}

const RECEIVED = [['cash', 'Cash'], ['wallet', 'Digital wallet']] as const;

function VerifyPaymentDialog({ order: o, onClose, onConfirm, guard }: { order: Order; onClose: () => void; onConfirm: (b: { receivedAs?: string; note: string }) => Promise<void>; guard: (e: unknown) => void }) {
  const { money } = useCafe();
  const paid = o.payment.status === 'paid';
  const due = Math.round((o.total + (o.payment.tip || 0)) * 100) / 100;
  const [as, setAs] = useState<string>('cash');
  const [note, setNote] = useState('');
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function go() {
    setBusy(true); setError(null);
    try { await onConfirm({ receivedAs: paid ? undefined : as, note }); } catch (e) { guard(e); setError((e as Error).message); setBusy(false); }
  }
  return (
    <Modal title={`Verify payment · ${o.code}`} onClose={onClose}>
      <div className="space-y-4">
        <div className="rounded-2xl bg-coffee-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Amount to confirm</p>
          <p className="font-display text-4xl text-coffee-800">{money(paid ? o.payment.amount : due)}</p>
          <p className="mt-1 text-sm text-stone-600">{o.customer.name} · table {o.table?.label} · {o.items.reduce((s, l) => s + l.qty, 0)} items</p>
        </div>
        {paid ? (
          <dl className="space-y-1.5 rounded-2xl border border-coffee-100 p-4 text-sm">
            <div className="flex justify-between"><dt className="text-stone-500">Status</dt><dd className="font-semibold text-green-700">Paid by customer</dd></div>
            <div className="flex justify-between"><dt className="text-stone-500">Method</dt><dd className="font-semibold">{payLabel(o.payment)}</dd></div>
            <div className="flex justify-between"><dt className="text-stone-500">{o.payment.method === 'wallet' ? 'Reference' : 'Reference'}</dt><dd className="font-mono font-semibold">{o.payment.ref}</dd></div>
            <div className="flex justify-between"><dt className="text-stone-500">Paid at</dt><dd>{o.payment.paidAt ? fmtTime(o.payment.paidAt) : '—'}</dd></div>
            {o.payment.tip > 0 && <div className="flex justify-between"><dt className="text-stone-500">Tip included</dt><dd>{money(o.payment.tip)}</dd></div>}
          </dl>
        ) : (
          <div>
            <p className="label">How did the customer pay?</p>
            <div className="grid grid-cols-2 gap-2">
              {RECEIVED.map(([id, label]) => <button key={id} type="button" aria-pressed={as === id} onClick={() => setAs(id)} className={`rounded-2xl border-2 px-3 py-3 text-sm font-semibold transition ${as === id ? 'border-coffee-600 bg-coffee-50 text-coffee-900' : 'border-coffee-100 text-stone-600 hover:border-coffee-300'}`}>{label}</button>)}
            </div>
          </div>
        )}
        <label className="block"><span className="label">Note (optional)</span><input className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="e.g. change given, receipt no. 1042" /></label>
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
          <input type="checkbox" className="mt-0.5 size-5 accent-[#5e6600]" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          <span>{paid ? <>I checked the amount and reference above against the customer’s payment confirmation.</> : <>I received <b>{money(due)}</b> from the customer.</>}</span>
        </label>
        {error && <ErrorBox>{error}</ErrorBox>}
        <div className="flex gap-2">
          <button className="btn-outline flex-1" onClick={onClose}>Not yet</button>
          <button className="btn-primary flex-1" disabled={!checked || busy} onClick={go}>{busy ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}Verify payment</button>
        </div>
      </div>
    </Modal>
  );
}

function DeclineDialog({ order, onClose, onConfirm }: { order: Order; onClose: () => void; onConfirm: (reason: string) => Promise<void> }) {
  const [reason, setReason] = useState(REASONS[0]);
  const [busy, setBusy] = useState(false);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="Decline order">
      <div className="absolute inset-0 bg-coffee-950/40" onClick={onClose} />
      <div className="card relative w-full max-w-sm animate-pop p-5">
        <h2 className="text-lg font-bold">Decline order {order.code}?</h2>
        <p className="mt-1 text-sm text-stone-500">{order.customer.name} gets a text with the reason.</p>
        <div className="mt-3 flex flex-wrap gap-2 [&_.btn-primary]:rounded-xl [&_.btn-danger]:rounded-xl [&_.btn-primary]:text-center">
          {REASONS.map((r) => <button key={r} className={`chip text-xs ${reason === r ? 'chip-active' : ''}`} onClick={() => setReason(r)}>{r}</button>)}
        </div>
        <input className="input mt-3" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} aria-label="Reason" />
        <div className="mt-4 flex gap-2">
          <button className="btn-outline flex-1" onClick={onClose}>Keep order</button>
          <button className="btn bg-red-600 text-white hover:bg-red-700 flex-1" disabled={busy || !reason.trim()} onClick={async () => { setBusy(true); await onConfirm(reason.trim()); }}>{busy && <Loader2 className="size-4 animate-spin" />}Decline</button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ tables */

export function TablesPanel({ token, orders, guard }: { token: string; orders: Order[]; guard: (e: unknown) => void }) {
  const [tables, setTables] = useState<CafeTable[]>([]);
  const load = useCallback(() => api<{ tables: CafeTable[] }>('/staff/tables', { token }).then((r) => setTables(r.tables)).catch(guard), [token, guard]);
  useEffect(() => { load(); const t = setInterval(load, 10_000); return () => clearInterval(t); }, [load, orders]);
  const DOT = { available: 'bg-green-500', occupied: 'bg-red-500', reserved: 'bg-amber-500' } as const;

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {tables.map((t) => {
        const live = orders.filter((o) => o.tableId === t.id && ['pending', 'approved', 'preparing', 'ready'].includes(o.status));
        return (
          <div key={t.id} className="card p-4">
            <div className="flex items-center justify-between">
              <span className="grid size-11 place-items-center rounded-xl bg-coffee-600 text-lg font-extrabold text-white">{t.label}</span>
              <span className="flex items-center gap-1.5 text-xs font-semibold capitalize text-stone-600"><span className={`size-2.5 rounded-full ${DOT[t.status]}`} />{t.status}</span>
            </div>
            <p className="mt-2 text-sm font-semibold">{t.zone}</p>
            <p className="text-xs text-stone-500">Seats {t.seats}</p>
            <p className="mt-2 min-h-8 text-xs text-stone-600">{live.length ? `${live.length} active order${live.length > 1 ? 's' : ''}: ${live.map((o) => o.code).join(', ')}` : 'No active orders'}</p>
            <button
              className="btn-outline mt-2 w-full !py-2" disabled={t.status === 'available'}
              onClick={async () => { await api(`/staff/tables/${t.id}/free`, { body: {}, token }).catch(guard); load(); }}
            ><Check className="size-4" />Free table</button>
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ feedback + messages */

export function FeedbackPanel({ token }: { token: string }) {
  const [data, setData] = useState<{ rows: FeedbackRow[]; average: number | null; count: number; breakdown: number[] } | null>(null);
  useEffect(() => { api<typeof data>('/staff/feedback', { token }).then(setData).catch(() => {}); }, [token]);
  if (!data) return <p className="py-10 text-center text-stone-500">Loading…</p>;
  if (!data.count) return <p className="card py-14 text-center text-stone-500">No feedback yet. It appears here once guests rate their visit.</p>;
  const max = Math.max(...data.breakdown, 1);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[300px_1fr]">
      <div className="card h-fit p-5 text-center">
        <p className="text-5xl font-extrabold">{data.average?.toFixed(1)}</p>
        <div className="mt-2 flex justify-center"><Stars value={Math.round(data.average ?? 0)} size="size-6" /></div>
        <p className="mt-1 text-sm text-stone-500">{data.count} review{data.count > 1 ? 's' : ''}</p>
        <div className="mt-4 space-y-1.5">
          {[5, 4, 3, 2, 1].map((n) => (
            <div key={n} className="flex items-center gap-2 text-xs"><span className="w-3 font-semibold">{n}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-coffee-50"><div className="h-full rounded-full bg-coffee-500" style={{ width: `${(data.breakdown[n - 1] / max) * 100}%` }} /></div>
              <span className="w-5 text-right text-stone-500">{data.breakdown[n - 1]}</span></div>
          ))}
        </div>
      </div>
      <ul className="space-y-3">
        {data.rows.map((r) => (
          <li key={r.orderId} className="card p-4">
            <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2"><Stars value={r.rating} size="size-4" /><span className="text-sm font-semibold">{r.name}</span></div><span className="text-xs text-stone-400">Table {r.table} · {timeAgo(r.at)}</span></div>
            {r.comment && <p className="mt-2 text-sm text-stone-700">{r.comment}</p>}
            {r.tags.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{r.tags.map((t) => <span key={t} className="rounded-full bg-coffee-50 px-2 py-0.5 text-xs font-medium text-coffee-800">{t}</span>)}</div>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function MessagesPanel({ token }: { token: string }) {
  const [data, setData] = useState<{ messages: (Sms & { id: string; to: string; status: string })[]; mode: string } | null>(null);
  useEffect(() => { const l = () => api<typeof data>('/staff/messages', { token }).then(setData).catch(() => {}); l(); const t = setInterval(l, 8000); return () => clearInterval(t); }, [token]);
  if (!data) return <p className="py-10 text-center text-stone-500">Loading…</p>;
  return (
    <div>
      {data.mode === 'demo' && <div className="mb-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800"><b>Demo mode:</b> texts are shown here and on the customer’s order page but not sent to real phones. Add your Twilio keys to the API environment to send real SMS.</div>}
      <ul className="space-y-2">
        {data.messages.map((m) => (
          <li key={m.id} className="card flex items-start gap-3 p-3.5">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-coffee-100 text-coffee-700"><MessageSquareText className="size-4" /></span>
            <div className="min-w-0 flex-1"><p className="text-sm">{m.body}</p><p className="mt-1 text-xs text-stone-400">To {m.to} · {fmtTime(m.at)} · {m.status}</p></div>
          </li>
        ))}
        {data.messages.length === 0 && <p className="card py-14 text-center text-stone-500">No messages sent yet.</p>}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ gallery */

/** Upload photos of the real café: "wall photos" hang in the 3D café, "360° panoramas" open in the Photo tour. */
export function GalleryPanel({ token, guard }: { token: string; guard: (e: unknown) => void }) {
  const { confirm, toast } = useFeedback();
  const [items, setItems] = useState<GalleryItem[] | null>(null);
  const [kind, setKind] = useState<'photo' | 'panorama'>('photo');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(() => api<{ items: GalleryItem[] }>('/gallery').then((r) => setItems(r.items)).catch(() => setItems([])), []);
  useEffect(() => { load(); }, [load]);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setError(null);
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) throw new Error(`“${file.name}” is not an image.`);
        const blob = await resizeImage(file, kind === 'panorama' ? 4096 : 2200);
        await uploadGalleryImage(blob, { kind }, token);
      }
      await load();
    } catch (e) { guard(e); setError((e as Error).message); }
    finally { setBusy(false); if (fileRef.current) fileRef.current.value = ''; }
  }

  async function remove(g: GalleryItem) {
    if (!(await confirm({ message: 'Delete this photo?' }))) return;
    try { await api(`/staff/gallery/${g.id}`, { method: 'DELETE', token }); await load(); toast('Photo deleted'); } catch (e) { guard(e); setError((e as Error).message); }
  }

  const slotFileRef = useRef<HTMLInputElement>(null);
  const [slot, setSlot] = useState<ViewKey | null>(null);
  async function uploadSlot(files: FileList | null) {
    if (!files?.length || !slot) return;
    setBusy(true); setError(null);
    try {
      const room = MAX_PER_VIEW - (items?.filter((g) => g.view === slot).length ?? 0);
      for (const file of Array.from(files).slice(0, Math.max(0, room))) {
        if (!file.type.startsWith('image/')) throw new Error(`“${file.name}” is not an image.`);
        const blob = await resizeImage(file, 4096);
        await uploadGalleryImage(blob, { kind: 'panorama', view: slot }, token);
      }
      await load();
    } catch (e) { guard(e); setError((e as Error).message); }
    finally { setBusy(false); setSlot(null); if (slotFileRef.current) slotFileRef.current.value = ''; }
  }
  const regular = items?.filter((g) => !g.view) ?? null;

  return (
    <div className="space-y-4">
      <div className="card p-4">
        <h2 className="flex items-center gap-2 font-bold"><Camera className="size-5 text-coffee-600" />Café views for guests</h2>
        <p className="mt-1 text-sm text-stone-600">Add up to 3 photos for each place (admin and staff can both add and delete). Guests are guided through them in this order — outside, counter, seating areas, ground floor, top floor, garden — before they order. A 2:1 360° photo becomes a full look-around sphere. Delete a photo to add a new one.</p>
        <input ref={slotFileRef} type="file" multiple accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => uploadSlot(e.target.files)} />
        <ul className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {VIEW_SLOTS.map((v) => {
            const its = items?.filter((g) => g.view === v.key) ?? [];
            const full = its.length >= MAX_PER_VIEW;
            return (
              <li key={v.key} className="overflow-hidden rounded-3xl border border-coffee-100 bg-white p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0"><p className="text-sm font-semibold">{v.label}</p><p className="truncate text-[11px] text-stone-500">{v.hint}</p></div>
                  <span className="shrink-0 rounded-full bg-coffee-100 px-2 py-0.5 text-xs font-bold text-coffee-800">{its.length}/{MAX_PER_VIEW}</span>
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-2">
                  {Array.from({ length: MAX_PER_VIEW }).map((_, i) => {
                    const it = its[i];
                    return it ? (
                      <div key={it.id} className="group relative aspect-square overflow-hidden rounded-2xl bg-coffee-50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={assetUrl(it.url)} alt={`${v.label} photo ${i + 1}`} className="size-full object-cover" />
                        <button className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-red-50 text-red-600 hover:bg-red-100 shadow hover:bg-red-50" onClick={() => remove(it)} aria-label={`Delete ${v.label} photo ${i + 1}`}><Trash2 className="size-3.5" /></button>
                      </div>
                    ) : (
                      <button key={i} disabled={busy || full} onClick={() => { setSlot(v.key); slotFileRef.current?.click(); }} className="grid aspect-square place-items-center rounded-2xl border-2 border-dashed border-coffee-200 text-coffee-400 transition hover:border-coffee-500 hover:bg-coffee-50 hover:text-coffee-700 disabled:opacity-50" aria-label={`Add ${v.label} photo`}>
                        {busy && slot === v.key ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
                      </button>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
        {error && <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>}
      </div>

    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[340px_1fr]">
      <div className="card h-fit p-4">
        <h2 className="flex items-center gap-2 font-bold"><ImagePlus className="size-5 text-coffee-600" />Add café photos</h2>
        <p className="mt-1 text-sm text-stone-600">Show guests your real café. Photos are shrunk automatically before upload.</p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm font-semibold">
          <button className={`rounded-xl border-2 px-3 py-2.5 text-left transition ${kind === 'photo' ? 'border-coffee-600 bg-coffee-50' : 'border-coffee-100'}`} onClick={() => setKind('photo')}>
            Wall photo<span className="block text-[11px] font-normal text-stone-500">Framed in the 3D café</span>
          </button>
          <button className={`rounded-xl border-2 px-3 py-2.5 text-left transition ${kind === 'panorama' ? 'border-coffee-600 bg-coffee-50' : 'border-coffee-100'}`} onClick={() => setKind('panorama')}>
            360° panorama<span className="block text-[11px] font-normal text-stone-500">Look-around photo tour</span>
          </button>
        </div>
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
        <button className="btn-primary btn-lg mt-3 w-full" disabled={busy} onClick={() => fileRef.current?.click()}>
          {busy ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}{busy ? 'Uploading…' : 'Choose image(s)'}
        </button>
        {kind === 'panorama' && <p className="mt-2 text-xs text-stone-500">Best with a 2:1 equirectangular image (phone “Photo Sphere” / 360 camera). Other wide photos are shown on a curved wall.</p>}
        {error && <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>}
      </div>

      <div>
        {regular === null ? <p className="py-10 text-center text-stone-500">Loading…</p> : regular.length === 0 ? (
          <p className="card py-14 text-center text-stone-500">No photos yet. Add your first one — it appears on the café walls in 3D right away.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {regular.map((g) => (
              <li key={g.id} className="card overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={assetUrl(g.url)} alt="Café photo" loading="lazy" className="aspect-[4/3] w-full object-cover" />
                <div className="flex items-center gap-2 p-2.5">
                  <p className="min-w-0 flex-1 text-[11px] text-stone-500">{g.kind === 'panorama' ? '360° panorama' : 'Wall photo'}</p>
                  <button className="grid size-8 place-items-center rounded-lg bg-red-50 text-red-600 hover:bg-red-100" onClick={() => remove(g)} aria-label="Delete photo"><Trash2 className="size-4" /></button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
    </div>
  );
}
