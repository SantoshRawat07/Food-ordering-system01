'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  BellRing, CheckCircle2, ChefHat, Clock, CookingPot, CreditCard, Footprints, Hand, HandPlatter, HeartHandshake,
  Loader2, MapPin, MessageSquareText, Minus, Plus, Trash2, PartyPopper, Receipt, Send, ShieldCheck, Smartphone, Store, Wallet, XCircle,
} from 'lucide-react';
import { useFeedback } from '@/lib/feedback';
import { api, listen } from '@/lib/api';
import { useCafe } from '@/lib/cafe';
import { fmtTime, fmtWhen, minutesUntil } from '@/lib/format';
import { FoodIcon } from '@/lib/icons';
import type { Order, Sms } from '@/lib/types';
import { useNotifs } from '@/lib/notifications';
import { ErrorBox, Spinner, Stars } from '@/components/ui';

import { payLabel } from '@/lib/orderStatus';

const STAGES = [
  { key: 'pending', label: 'Sent', icon: Send },
  { key: 'approved', label: 'Approved', icon: ShieldCheck },
  { key: 'preparing', label: 'Cooking', icon: CookingPot },
  { key: 'ready', label: 'Ready', icon: HandPlatter },
  { key: 'completed', label: 'Picked up', icon: PartyPopper },
  { key: 'paid', label: 'Pay', icon: CreditCard },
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
  const { permission, enable } = useNotifs();
  const fb = useFeedback();
  const [lineBusy, setLineBusy] = useState(false);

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
  const editable = ['pending', 'approved', 'preparing', 'ready'].includes(o.status) && o.payment.status !== 'paid';
  async function editLine(index: number, l: Order['items'][number], qty: number) {
    if (qty < 1) return removeLine(index, l);
    setLineBusy(true);
    try { apply(await api<Order>(`/orders/${o.id}/edit-item`, { body: { index, itemId: l.itemId, qty } })); }
    catch (e) { fb.toast((e as Error).message, 'error'); }
    finally { setLineBusy(false); }
  }
  async function removeLine(index: number, l: Order['items'][number]) {
    if (!(await fb.confirm({ title: `Remove ${l.name}?`, message: 'It will be taken off your bill.', confirmLabel: 'Yes, remove' }))) return;
    setLineBusy(true);
    try { apply(await api<Order>(`/orders/${o.id}/edit-item`, { body: { index, itemId: l.itemId, qty: 0 } })); fb.toast(`${l.name} removed`); }
    catch (e) { fb.toast((e as Error).message, 'error'); }
    finally { setLineBusy(false); }
  }
  // picked up -> the 'Pay' step is next; once paid every step is done
  const idx = o.status === 'completed' ? (o.payment.status === 'paid' ? STAGES.length : STAGES.length - 1) : stageIndex(o.status);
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
            <p className="text-sm font-medium text-coffee-100">{isPre ? 'Reservation' : 'Dine-in'} · Table {o.table?.label}</p>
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
              const done = i < idx;
              const current = i === idx;
              const Icon = done ? CheckCircle2 : s.icon;
              const at = s.key === 'paid' ? o.payment.paidAt : o.history.find((h) => h.status === s.key)?.at;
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

      {permission === 'default' && !dead && o.status !== 'completed' && (
        <button onClick={enable} className="mt-4 flex w-full items-center gap-3 rounded-3xl bg-amber-50 px-4 py-3 text-left text-sm text-amber-900 ring-1 ring-amber-200"><BellRing className="size-5 shrink-0" /><span><b>Get notified.</b> Allow notifications and we’ll alert you when your food is ready.</span></button>
      )}


      {/* Items */}
      <section className="card mt-4 p-4">
        <h2 className="mb-3 flex items-center gap-2 font-bold"><Receipt className="size-5 text-coffee-600" />Order summary</h2>
        <ul className="divide-y divide-coffee-50">
          {o.items.map((l, i) => (
            <li key={i} className="flex items-center gap-3 py-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-coffee-100 text-coffee-800"><FoodIcon name={l.icon} className="size-[18px]" /></span>
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-semibold ${l.addStatus === 'rejected' ? 'text-stone-400 line-through' : ''}`}>{l.qty} × {l.name}{l.added && <span className={`ml-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase text-white ${l.addStatus === 'rejected' ? 'bg-stone-500' : l.addStatus === 'pending' ? 'bg-amber-500' : 'bg-coffee-600'}`}>{l.addStatus === 'rejected' ? 'Not available' : l.addStatus === 'pending' ? 'Waiting for café' : 'Approved'}</span>}</p>
                {l.note && <p className="text-xs text-stone-500">“{l.note}”</p>}
                {l.addStatus === 'rejected' && <p className="text-xs font-semibold text-red-700">{l.rejectReason || 'Not available on the menu today'} — not on your bill</p>}
                {l.addStatus === 'pending' && <p className="text-xs text-amber-700">Staff are checking this. You can change or remove it until it is approved.</p>}
              </div>
              {l.addStatus === 'pending' && editable && o.status !== 'pending' ? (
                <span className="flex items-center gap-1">
                  <button onClick={() => editLine(i, l, l.qty - 1)} disabled={lineBusy} aria-label={`One less ${l.name}`} className="grid size-7 place-items-center rounded-full border border-coffee-200 hover:bg-coffee-50"><Minus className="size-3.5" /></button>
                  <button onClick={() => editLine(i, l, l.qty + 1)} disabled={lineBusy || l.qty >= 20} aria-label={`One more ${l.name}`} className="grid size-7 place-items-center rounded-full border border-coffee-200 hover:bg-coffee-50"><Plus className="size-3.5" /></button>
                  <button onClick={() => removeLine(i, l)} disabled={lineBusy} aria-label={`Remove ${l.name}`} className="grid size-7 place-items-center rounded-full bg-red-50 text-red-600 hover:bg-red-100"><Trash2 className="size-4" /></button>
                </span>
              ) : null}
              <span className={`w-16 text-right text-sm font-semibold tabular-nums ${l.addStatus === 'rejected' ? 'text-stone-400 line-through' : ''}`}>{money(l.price * l.qty)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-2 space-y-1 border-t border-coffee-100 pt-3 text-sm">
          <div className="flex justify-between text-stone-600"><dt>Subtotal</dt><dd className="tabular-nums">{money(o.subtotal)}</dd></div>
          <div className="flex justify-between text-stone-600"><dt>Tax</dt><dd className="tabular-nums">{money(o.tax)}</dd></div>
          {o.payment.tip > 0 && <div className="flex justify-between text-stone-600"><dt>Tip</dt><dd className="tabular-nums">{money(o.payment.tip)}</dd></div>}
          <div className="flex justify-between pt-1 text-base font-bold"><dt>{o.payment.status === 'paid' ? 'Paid' : 'Total'}</dt><dd className="tabular-nums text-coffee-700">{money(o.payment.status === 'paid' ? o.payment.amount : o.total)}</dd></div>
        </dl>
        {['pending', 'approved', 'preparing', 'ready'].includes(o.status) && o.payment.status !== 'paid' && (
          <Link href={`/menu?add=${o.id}`} className="btn-outline mt-3 w-full"><Plus className="size-4" />Add more food to this order</Link>
        )}
        {o.status === 'pending' && <CancelButton id={o.id} onDone={apply} />}
      </section>

      {!dead && <PayCard order={o} onChange={apply} />}
      {!dead && o.status === 'completed' && o.payment.verified && <FeedbackCard order={o} onChange={apply} />}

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
        <Link href="/orders" className="btn-primary"><Receipt className="size-4" />My orders</Link>
        <Link href="/" className="btn-outline"><Store className="size-4" />Café home</Link>
      </div>
    </div>
  );
}

function CancelButton({ id, onDone }: { id: string; onDone: (o: Order) => void }) {
  const [busy, setBusy] = useState(false);
  const { confirm, toast } = useFeedback();
  return (
    <button
      className="btn-danger mt-3 w-full" disabled={busy}
      onClick={async () => { if (!(await confirm({ title: 'Cancel this order?', message: 'The café will be told you no longer want it.', confirmLabel: 'Yes, cancel it', cancelLabel: 'Keep order' }))) return; setBusy(true); try { onDone(await api<Order>(`/orders/${id}/cancel`, { method: 'POST', body: {} })); toast('Order cancelled'); } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(false); } }}
    >Cancel order</button>
  );
}

function PayCard({ order, onChange }: { order: Order; onChange: (o: Order) => void }) {
  const { money } = useCafe();
  const [method, setMethod] = useState<'wallet' | 'counter'>('wallet');
  const [tipPct, setTipPct] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tip = Math.round(order.subtotal * tipPct) / 100;

  if ((order.additionsPending ?? 0) > 0) {
    return <section className="card mt-4 flex items-center gap-3 p-4 text-sm text-amber-800"><CreditCard className="size-5 shrink-0" />Waiting for the café to approve the food you added. Payment opens after that, once your food is ready.</section>;
  }
  if (order.status === 'ready') {
    return (
      <section className="card mt-4 p-4">
        <p className="flex items-center gap-2 text-sm text-stone-600"><CreditCard className="size-5 shrink-0 text-coffee-600" />Enjoy your meal first — you pay at the end, after you pick up.</p>
        <button className="btn-primary mt-3 w-full" disabled={busy} onClick={async () => { setBusy(true); setError(null); try { onChange(await api<Order>(`/orders/${order.id}/picked-up`, { body: {} })); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } }}><CheckCircle2 className="size-4" />I’ve got my food</button>
        {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      </section>
    );
  }
  if (order.status !== 'completed' && order.payment.status !== 'paid') {
    return <section className="card mt-4 flex items-center gap-3 p-4 text-sm text-stone-600"><CreditCard className="size-5 shrink-0 text-coffee-600" />You pay at the end — after you’ve picked up and enjoyed your meal. You can still add more food until then.</section>;
  }
  if (order.payment.status === 'paid') {
    return (
      <section className="card mt-4 flex items-center gap-3 border-coffee-300 bg-coffee-50 p-4">
        <span className="grid size-10 place-items-center rounded-xl bg-coffee-600 text-white"><CheckCircle2 className="size-5" /></span>
        <div className="text-sm"><p className="font-bold text-coffee-900">Paid {money(order.payment.amount)}</p><p className="text-coffee-800/80">{payLabel(order.payment)} · Ref {order.payment.ref} · {fmtTime(order.payment.paidAt)}</p><p className={`mt-1 text-xs font-semibold ${order.payment.verified ? 'text-green-700' : 'text-amber-700'}`}>{order.payment.verified ? '✓ Payment verified by staff — you are all set' : 'Staff will verify your payment before you leave'}</p></div>
      </section>
    );
  }
  if (order.payment.status === 'cash-due') {
    return <section className="card mt-4 flex items-center gap-3 border-red-200 bg-red-50 p-4 text-sm text-red-700"><Wallet className="size-5 text-red-600" /><p><b>Pay {money(order.payment.amount)} in cash at the counter</b> and show code <span className="font-mono font-bold">{order.code}</span>. Staff will verify your payment before you leave.</p></section>;
  }

  const amount = Math.round((order.total + tip) * 100) / 100;
  const methods = [
    { id: 'wallet', label: 'Digital wallet', icon: Wallet, hint: 'Pay from your phone' },
    { id: 'counter', label: 'Cash', icon: Store, hint: 'Pay at the counter' },
  ] as const;
  async function pay() {
    setBusy(true); setError(null);
    try { onChange(await api<Order>(`/orders/${order.id}/pay`, { body: { method, tip } })); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  return (
    <section className="card mt-4 p-4">
      <h2 className="mb-3 flex items-center gap-2 font-bold"><CreditCard className="size-5 text-coffee-600" />Pay the bill</h2>
      <p className="label">Add a tip</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {[0, 5, 10, 15].map((p) => (
          <button key={p} className={`chip ${tipPct === p ? 'chip-active' : ''}`} onClick={() => setTipPct(p)}>{p === 0 ? 'No tip' : `${p}%`}</button>
        ))}
      </div>
      <p className="label">Payment method</p>
      <div className="mb-4 grid grid-cols-2 gap-2">
        {methods.map(({ id, label, icon: Icon, hint }) => (
          <button key={id} onClick={() => setMethod(id)} aria-pressed={method === id}
            className={`flex flex-col items-center gap-1 rounded-xl border-2 px-2 py-3 text-sm font-semibold transition ${method === id ? 'border-coffee-600 bg-coffee-50 text-coffee-900' : 'border-coffee-100 text-stone-600 hover:border-coffee-300'}`}>
            <Icon className="size-5" />{label}<span className="text-[11px] font-normal text-stone-500">{hint}</span>
          </button>
        ))}
      </div>
      {error && <div className="mb-3"><ErrorBox>{error}</ErrorBox></div>}
      <button className="btn-primary btn-lg w-full" onClick={pay} disabled={busy}>
        {busy ? <Loader2 className="size-5 animate-spin" /> : <ShieldCheck className="size-5" />}
        {method === 'counter' ? `I’ll pay ${money(amount)} in cash at the counter` : `Pay ${money(amount)} by digital wallet`}
      </button>
      <p className="mt-2 text-center text-[11px] text-stone-500">Staff check your payment before you leave. You can leave feedback once they confirm it.</p>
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
