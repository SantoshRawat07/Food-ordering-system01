'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  BellRing, CheckCircle2, ChefHat, Clock, CookingPot, CreditCard, Footprints, Hand, HandPlatter, HeartHandshake,
  Loader2, MapPin, MessageSquareText, PartyPopper, Receipt, Send, ShieldCheck, Smartphone, Store, Wallet, XCircle,
} from 'lucide-react';
import { api, listen } from '@/lib/api';
import { useCafe } from '@/lib/cafe';
import { fmtTime, fmtWhen, minutesUntil } from '@/lib/format';
import { FoodIcon } from '@/lib/icons';
import type { Order, Sms } from '@/lib/types';
import { ErrorBox, Spinner, Stars } from '@/components/ui';

const STAGES = [
  { key: 'pending', label: 'Sent', icon: Send },
  { key: 'approved', label: 'Approved', icon: ShieldCheck },
  { key: 'preparing', label: 'Cooking', icon: CookingPot },
  { key: 'ready', label: 'Ready', icon: HandPlatter },
  { key: 'completed', label: 'Picked up', icon: PartyPopper },
] as const;
const stageIndex = (s: string) => STAGES.findIndex((x) => x.key === s);

function useNow(ms = 15_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

function chime() {
  try {
    const ctx = new AudioContext();
    [660, 880, 1100].forEach((f, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = f; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.16);
      g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + i * 0.16 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.16 + 0.35);
      o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + i * 0.16); o.stop(ctx.currentTime + i * 0.16 + 0.4);
    });
    navigator.vibrate?.([200, 100, 200, 100, 400]);
  } catch {}
}

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const { money, cfg } = useCafe();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [messages, setMessages] = useState<Sms[]>([]);
  const [toast, setToast] = useState<Sms | null>(null);
  const prevStatus = useRef<string | null>(null);
  const now = useNow();

  const apply = useCallback((o: Order) => {
    setOrder(o);
    if (prevStatus.current && prevStatus.current !== 'ready' && o.status === 'ready') chime();
    prevStatus.current = o.status;
  }, []);

  useEffect(() => {
    api<Order>(`/orders/${id}`).then(apply).catch((e) => setError(e.message));
    const stop = listen(`/orders/${id}/stream`, {
      order: apply,
      sms: (m: Sms) => { setMessages((x) => [m, ...x]); setToast(m); setTimeout(() => setToast((t) => (t === m ? null : t)), 7000); },
    }, setLive);
    // safety net if the live connection is blocked
    const poll = setInterval(() => api<Order>(`/orders/${id}`).then(apply).catch(() => {}), 12_000);
    return () => { stop(); clearInterval(poll); };
  }, [id, apply]);

  if (error) return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <XCircle className="mx-auto mb-3 size-12 text-red-500" />
      <h1 className="text-xl font-bold">Order not found</h1>
      <p className="mt-2 text-stone-600">{error}</p>
      <Link href="/" className="btn-outline mt-6">Back to home</Link>
    </div>
  );
  if (!order) return <Spinner label="Loading your order…" />;

  const o = order;
  const idx = stageIndex(o.status);
  const dead = o.status === 'rejected' || o.status === 'cancelled';
  const isPre = o.type === 'preorder';
  const etaMin = minutesUntil(o.etaAt, now);
  const arrivalMin = minutesUntil(o.arrivalAt, now);

  return (
    <div className="mx-auto max-w-2xl px-4 py-5 pb-16">
      {/* Phone-style SMS toast */}
      {toast && (
        <div className="fixed inset-x-0 top-16 z-50 mx-auto w-[min(92vw,420px)] animate-slide-up" role="status">
          <div className="flex gap-3 rounded-2xl border border-coffee-200 bg-white p-3.5 shadow-2xl">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-coffee-600 text-white"><MessageSquareText className="size-5" /></span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-coffee-700">New text message{cfg?.smsMode === 'demo' ? ' · demo' : ''}</p>
              <p className="mt-0.5 text-sm leading-snug">{toast.body}</p>
            </div>
          </div>
        </div>
      )}

      {/* Header card */}
      <section className={`overflow-hidden rounded-3xl p-5 text-white shadow-soft ${dead ? 'bg-gradient-to-br from-stone-600 to-stone-800' : o.status === 'ready' ? 'bg-gradient-to-br from-coffee-500 to-coffee-700' : 'bg-gradient-to-br from-coffee-600 to-coffee-800'}`}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-coffee-100">{isPre ? 'Order-ahead' : 'Dine-in'} · Table {o.table?.label}</p>
            <h1 className="mt-0.5 text-2xl font-extrabold leading-tight">
              {o.status === 'pending' && 'Waiting for staff approval'}
              {o.status === 'approved' && (isPre ? 'Confirmed — cooking starts soon' : 'Approved — in the kitchen queue')}
              {o.status === 'preparing' && 'Your food is being cooked'}
              {o.status === 'ready' && (isPre ? 'Hot & ready — enjoy!' : 'Ready! Please pick it up')}
              {o.status === 'completed' && 'Enjoy your meal!'}
              {o.status === 'rejected' && 'We couldn’t take this order'}
              {o.status === 'cancelled' && 'Order cancelled'}
            </h1>
          </div>
          <div className="shrink-0 rounded-2xl bg-white/15 px-3 py-2 text-center backdrop-blur">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-coffee-100">Pickup code</p>
            <p className="font-mono text-2xl font-extrabold tracking-widest">{o.code}</p>
          </div>
        </div>

        {!dead && o.status !== 'completed' && (
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            {o.status === 'ready' ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 font-bold text-coffee-800 animate-pulse-ring"><BellRing className="size-4" />{isPre ? `Waiting at table ${o.table?.label}` : 'Collect at the counter and show your code'}</span>
            ) : o.status === 'approved' && isPre && o.startCookingAt ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2"><ChefHat className="size-4" />Cooking starts at {fmtTime(o.startCookingAt)}</span>
            ) : etaMin !== null ? (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2"><Clock className="size-4" />{etaMin <= 0 ? 'Almost ready…' : `Ready in about ${etaMin} min`}</span>
            ) : null}
            {isPre && o.arrivalAt && o.status !== 'ready' && (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2"><Footprints className="size-4" />Arriving {fmtWhen(o.arrivalAt)}{arrivalMin !== null && arrivalMin > 0 ? ` (in ${arrivalMin} min)` : ''}</span>
            )}
            {!isPre && o.ahead > 0 && (o.status === 'approved' || o.status === 'preparing') && (
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-2"><ChefHat className="size-4" />{o.ahead} order{o.ahead > 1 ? 's' : ''} ahead of you</span>
            )}
          </div>
        )}
        {o.status === 'rejected' && <p className="mt-3 rounded-xl bg-white/10 px-3 py-2 text-sm">{o.rejectReason}</p>}
        <p className="mt-4 flex items-center gap-1.5 text-xs text-coffee-100/90">
          <span className={`inline-block size-2 rounded-full ${live ? 'bg-coffee-300' : 'bg-amber-300'}`} />{live ? 'Live updates on' : 'Reconnecting…'}
          <span className="mx-1">·</span><Smartphone className="size-3.5" />We’ll text {o.customer.phone} when it’s ready
        </p>
      </section>

      {/* Timeline */}
      {!dead && (
        <section className="card mt-4 p-4" aria-label="Order progress">
          <ol className="flex items-start justify-between">
            {STAGES.map((s, i) => {
              const done = i < idx || o.status === 'completed';
              const current = i === idx && o.status !== 'completed';
              const Icon = done ? CheckCircle2 : s.icon;
              const at = o.history.find((h) => h.status === s.key)?.at;
              return (
                <li key={s.key} className="relative flex flex-1 flex-col items-center text-center">
                  {i > 0 && <span className={`absolute right-1/2 top-5 h-0.5 w-full -translate-y-1/2 ${i <= idx ? 'bg-coffee-500' : 'bg-coffee-100'}`} />}
                  <span className={`relative z-10 grid size-10 place-items-center rounded-full border-2 transition ${done ? 'border-coffee-600 bg-coffee-600 text-white' : current ? 'border-coffee-600 bg-white text-coffee-700 animate-pulse-ring' : 'border-coffee-100 bg-white text-stone-300'}`}>
                    <Icon className="size-5" />
                  </span>
                  <span className={`mt-1.5 text-[11px] font-semibold sm:text-xs ${done || current ? 'text-coffee-900' : 'text-stone-400'}`}>{s.label}</span>
                  <span className="text-[10px] text-stone-400">{at && (done || current) ? fmtTime(at) : ''}</span>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <ArrivalCard order={o} onChange={apply} />

      {/* Items */}
      <section className="card mt-4 p-4">
        <h2 className="mb-3 flex items-center gap-2 font-bold"><Receipt className="size-5 text-coffee-600" />Order summary</h2>
        <ul className="divide-y divide-coffee-50">
          {o.items.map((l, i) => (
            <li key={i} className="flex items-center gap-3 py-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-coffee-100 text-coffee-800"><FoodIcon name={l.icon} className="size-[18px]" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{l.qty} × {l.name}</p>
                {l.note && <p className="text-xs text-stone-500">“{l.note}”</p>}
              </div>
              <span className="text-sm font-semibold tabular-nums">{money(l.price * l.qty)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-2 space-y-1 border-t border-coffee-100 pt-3 text-sm">
          <div className="flex justify-between text-stone-600"><dt>Subtotal</dt><dd className="tabular-nums">{money(o.subtotal)}</dd></div>
          <div className="flex justify-between text-stone-600"><dt>Tax</dt><dd className="tabular-nums">{money(o.tax)}</dd></div>
          {o.payment.tip > 0 && <div className="flex justify-between text-stone-600"><dt>Tip</dt><dd className="tabular-nums">{money(o.payment.tip)}</dd></div>}
          <div className="flex justify-between pt-1 text-base font-bold"><dt>{o.payment.status === 'paid' ? 'Paid' : 'Total'}</dt><dd className="tabular-nums text-coffee-700">{money(o.payment.status === 'paid' ? o.payment.amount : o.total)}</dd></div>
        </dl>
        {o.status === 'pending' && <CancelButton id={o.id} onDone={apply} />}
      </section>

      {!dead && <PayCard order={o} onChange={apply} />}
      {!dead && (o.status === 'ready' || o.status === 'completed') && <FeedbackCard order={o} onChange={apply} />}

      {messages.length > 0 && (
        <section className="card mt-4 p-4">
          <h2 className="mb-2 flex items-center gap-2 font-bold"><MessageSquareText className="size-5 text-coffee-600" />Texts sent to you</h2>
          <ul className="space-y-2">
            {messages.map((m, i) => (
              <li key={i} className="rounded-xl rounded-tl-sm bg-coffee-50 px-3 py-2 text-sm">{m.body}<span className="mt-1 block text-[11px] text-stone-400">{fmtTime(m.at)}</span></li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link href="/" className="btn-outline"><Store className="size-4" />Café home</Link>
      </div>
    </div>
  );
}

function CancelButton({ id, onDone }: { id: string; onDone: (o: Order) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      className="btn-danger mt-3 w-full" disabled={busy}
      onClick={async () => { if (!confirm('Cancel this order?')) return; setBusy(true); try { onDone(await api<Order>(`/orders/${id}/cancel`, { method: 'POST', body: {} })); } finally { setBusy(false); } }}
    >Cancel order</button>
  );
}

function ArrivalCard({ order, onChange }: { order: Order; onChange: (o: Order) => void }) {
  const [busy, setBusy] = useState(false);
  if (order.type !== 'preorder' || !['approved', 'preparing', 'ready'].includes(order.status)) return null;
  if (order.arrived) {
    return (
      <section className="card mt-4 flex items-center gap-3 p-4">
        <span className="grid size-10 place-items-center rounded-xl bg-coffee-100 text-coffee-700"><MapPin className="size-5" /></span>
        <p className="text-sm"><b>You’re checked in.</b> Head to table {order.table?.label} — the team knows you’re here.</p>
      </section>
    );
  }
  return (
    <section className="card mt-4 flex flex-wrap items-center gap-3 p-4">
      <span className="grid size-10 place-items-center rounded-xl bg-coffee-100 text-coffee-700"><Hand className="size-5" /></span>
      <p className="min-w-40 flex-1 text-sm"><b>Arrived at the café?</b> Tap to tell the team so they plate up right away.</p>
      <button className="btn-primary" disabled={busy} onClick={async () => { setBusy(true); try { onChange(await api<Order>(`/orders/${order.id}/arrived`, { method: 'POST', body: {} })); } finally { setBusy(false); } }}>
        {busy ? <Loader2 className="size-4 animate-spin" /> : <MapPin className="size-4" />}I’m here
      </button>
    </section>
  );
}

function PayCard({ order, onChange }: { order: Order; onChange: (o: Order) => void }) {
  const { money } = useCafe();
  const [method, setMethod] = useState<'card' | 'wallet' | 'counter'>('card');
  const [tipPct, setTipPct] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (order.status === 'pending') {
    return <section className="card mt-4 flex items-center gap-3 p-4 text-sm text-stone-600"><CreditCard className="size-5 text-coffee-600" />Payment opens as soon as the café approves your order.</section>;
  }
  if (order.payment.status === 'paid') {
    return (
      <section className="card mt-4 flex items-center gap-3 border-coffee-300 bg-coffee-50 p-4">
        <span className="grid size-10 place-items-center rounded-xl bg-coffee-600 text-white"><CheckCircle2 className="size-5" /></span>
        <div className="text-sm"><p className="font-bold text-coffee-900">Paid {money(order.payment.amount)}</p><p className="text-coffee-800/80">Ref {order.payment.ref} · {order.payment.method} · {fmtTime(order.payment.paidAt)}</p></div>
      </section>
    );
  }
  if (order.payment.status === 'cash-due') {
    return <section className="card mt-4 flex items-center gap-3 p-4 text-sm"><Wallet className="size-5 text-coffee-600" /><p><b>Pay {money(order.payment.amount)} at the counter</b> and show code <span className="font-mono font-bold">{order.code}</span>.</p></section>;
  }

  const tip = Math.round(order.subtotal * tipPct) / 100;
  const amount = Math.round((order.total + tip) * 100) / 100;
  const methods = [
    { id: 'card', label: 'Card', icon: CreditCard },
    { id: 'wallet', label: 'Digital wallet', icon: Wallet },
    { id: 'counter', label: 'At counter', icon: Store },
  ] as const;

  async function pay() {
    setBusy(true); setError(null);
    try { onChange(await api<Order>(`/orders/${order.id}/pay`, { body: { method, tip } })); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <section className="card mt-4 p-4">
      <h2 className="mb-3 flex items-center gap-2 font-bold"><CreditCard className="size-5 text-coffee-600" />Pay from your phone</h2>
      <p className="label">Add a tip</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {[0, 5, 10, 15].map((p) => (
          <button key={p} className={`chip ${tipPct === p ? 'chip-active' : ''}`} onClick={() => setTipPct(p)}>{p === 0 ? 'No tip' : `${p}%`}</button>
        ))}
      </div>
      <p className="label">Payment method</p>
      <div className="mb-4 grid grid-cols-3 gap-2">
        {methods.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setMethod(id)} aria-pressed={method === id}
            className={`flex flex-col items-center gap-1.5 rounded-xl border-2 px-2 py-3 text-xs font-semibold transition ${method === id ? 'border-coffee-600 bg-coffee-50 text-coffee-900' : 'border-coffee-100 text-stone-600 hover:border-coffee-300'}`}>
            <Icon className="size-5" />{label}
          </button>
        ))}
      </div>
      {error && <div className="mb-3"><ErrorBox>{error}</ErrorBox></div>}
      <button className="btn-primary btn-lg w-full" onClick={pay} disabled={busy}>
        {busy ? <Loader2 className="size-5 animate-spin" /> : <ShieldCheck className="size-5" />}
        {method === 'counter' ? `I’ll pay ${money(amount)} at the counter` : `Pay ${money(amount)}`}
      </button>
      <p className="mt-2 text-center text-[11px] text-stone-500">Demo checkout — no real card details are collected. Connect a payment provider in the API to go live.</p>
    </section>
  );
}

function FeedbackCard({ order, onChange }: { order: Order; onChange: (o: Order) => void }) {
  const { cfg } = useCafe();
  const [rating, setRating] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (order.feedback) {
    return (
      <section className="card mt-4 p-4 text-center">
        <HeartHandshake className="mx-auto mb-2 size-9 text-coffee-600" />
        <p className="font-bold">Thank you for your feedback!</p>
        <div className="mt-2 flex justify-center"><Stars value={order.feedback.rating} size="size-6" /></div>
      </section>
    );
  }
  async function submit() {
    if (!rating) return setError('Tap a star to rate your visit.');
    setBusy(true); setError(null);
    try { onChange(await api<Order>(`/orders/${order.id}/feedback`, { body: { rating, tags, comment } })); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return (
    <section className="card mt-4 p-4">
      <h2 className="mb-1 font-bold">How was it?</h2>
      <p className="mb-3 text-sm text-stone-500">Your feedback helps our team do better.</p>
      <div className="mb-3 flex justify-center"><Stars value={rating} onChange={setRating} /></div>
      <div className="mb-3 flex flex-wrap justify-center gap-2">
        {(cfg?.feedbackTags ?? []).map((t) => (
          <button key={t} className={`chip !py-1 text-xs ${tags.includes(t) ? 'chip-active' : ''}`} onClick={() => setTags((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))}>{t}</button>
        ))}
      </div>
      <textarea className="input min-h-20 resize-none" placeholder="Tell us more (optional)" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />
      {error && <div className="mt-3"><ErrorBox>{error}</ErrorBox></div>}
      <button className="btn-primary mt-3 w-full" onClick={submit} disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />}Send feedback</button>
    </section>
  );
}
