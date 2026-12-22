'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, Armchair, CalendarClock, Check, ChefHat, Clock, CreditCard, Minus, Plus, ShoppingBag, Soup, Trash2, Wallet, X } from 'lucide-react';
import { useCafe } from '@/lib/cafe';
import { fmtTime, fmtWhen, nextOccurrence, toTimeInput } from '@/lib/format';
import type { CafeTable } from '@/lib/types';
import { TablePicker } from '@/components/TablePicker';
import { MenuBrowser } from '@/components/MenuBrowser';
import { CheckoutPanel, useCustomerForm, usePlaceOrder } from '@/components/Checkout';
import { Spinner } from '@/components/ui';

const QUICK = [20, 30, 45, 60, 90, 120];
const STEPS = [
  { n: 1, label: 'Food', icon: Soup },
  { n: 2, label: 'Table', icon: Armchair },
  { n: 3, label: 'Pay', icon: Wallet },
];

function Wizard() {
  const params = useSearchParams();
  const preTable = Number(params.get('table')) || null;
  const { cfg, ready, error, lines, count, subtotal, money, add, dec, clear } = useCafe();
  const [step, setStep] = useState(1);
  const [sheet, setSheet] = useState(false);
  const [arrival, setArrival] = useState<Date | null>(null);
  const [custom, setCustom] = useState('');
  const [selected, setSelected] = useState<number | null>(preTable);
  const [chosen, setChosen] = useState<CafeTable | null>(null);
  const [payWhen, setPayWhen] = useState<'now' | 'later'>('later');
  const [method, setMethod] = useState<'card' | 'wallet'>('card');
  const [form, setForm] = useCustomerForm();
  const { place, busy, error: placeError } = usePlaceOrder();
  const minLead = cfg?.minLeadMinutes ?? 10;

  const arrivalIso = arrival?.toISOString() ?? null;
  useEffect(() => { setChosen(null); }, [arrivalIso]);
  useEffect(() => { setArrival(new Date(Math.ceil((Date.now() + 30 * 60000) / 60000) * 60000)); }, []);

  const leadOk = arrival ? (arrival.getTime() - Date.now()) / 60000 >= minLead - 0.5 : false;

  // kitchen estimate for the review panel
  const prep = useMemo(() => {
    if (!lines.length) return 0;
    const longest = Math.max(...lines.map((l) => l.item.prep));
    const qty = lines.reduce((s, l) => s + l.qty, 0);
    return Math.ceil(longest + Math.min((qty - 1) * 0.6, 8));
  }, [lines]);

  if (error) return <p className="p-8 text-center text-red-700">{error}</p>;
  if (!ready) return <Spinner />;

  const quick = (m: number) => { setCustom(''); setArrival(new Date(Math.ceil((Date.now() + m * 60000) / 60000) * 60000)); };

  const summaryInner = (
    <>
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-2xl"><ShoppingBag className="size-5 text-coffee-600" />Your order</h2>
                  {count > 0 && <button onClick={clear} className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-red-700"><Trash2 className="size-3.5" />Clear</button>}
                </div>
                {lines.length === 0 ? (
                  <div className="mt-6 grid place-items-center gap-2 rounded-2xl bg-coffee-50 px-4 py-10 text-center text-sm text-stone-500">
                    <Soup className="size-8 text-coffee-300" />Your order is empty.<br />Add something tasty from the menu.
                  </div>
                ) : (
                  <ul className="mt-4 max-h-[46vh] divide-y divide-coffee-100 overflow-y-auto pr-1">
                    {lines.map((l) => (
                      <li key={l.item.id} className="flex items-center gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{l.item.name}</p>
                          <p className="text-xs text-stone-500">{money(l.item.price)} each</p>
                        </div>
                        <div className="flex items-center gap-1 rounded-full bg-coffee-100 p-0.5">
                          <button onClick={() => dec(l.item.id)} className="grid size-6 place-items-center rounded-full hover:bg-coffee-200" aria-label={`Remove one ${l.item.name}`}><Minus className="size-3.5" /></button>
                          <span className="min-w-4 text-center text-xs font-bold tabular-nums">{l.qty}</span>
                          <button onClick={() => add(l.item.id)} className="grid size-6 place-items-center rounded-full hover:bg-coffee-200" aria-label={`Add one more ${l.item.name}`}><Plus className="size-3.5" /></button>
                        </div>
                        <span className="w-16 text-right text-sm font-bold tabular-nums">{money(l.item.price * l.qty)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-4 flex items-center justify-between border-t-[3px] border-dotted border-coffee-200 pt-4">
                  <span className="text-stone-600">Subtotal</span><span className="font-display text-2xl">{money(subtotal)}</span>
                </div>
                <button className="btn-primary btn-lg mt-4 w-full !bg-coffee-900 hover:!bg-coffee-800" disabled={count === 0} onClick={() => { setSheet(false); setStep(2); }}>
                  Select table<ArrowRight className="size-5" />
                </button>
                <p className="mt-3 text-center text-xs text-stone-500">Next: choose when you arrive &amp; your table</p>
                  </>
  );

  return (
    <div>
      <section className="relative overflow-hidden rounded-b-[2.5rem] bg-coffee-900 text-white md:rounded-b-[3.5rem]">
        <div className="pointer-events-none absolute -left-24 -top-24 size-96 rounded-full bg-coffee-600/40 blur-3xl" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/foodzero/leaf2.svg" alt="" aria-hidden className="pointer-events-none absolute -right-8 -top-6 hidden w-56 rotate-12 opacity-40 md:block" />
        <div className="relative mx-auto max-w-7xl px-5 pb-16 pt-8 md:px-8 md:pb-16 md:pt-9 lg:pb-24 lg:pt-14">
          <p className="font-display text-lg text-coffee-300">Order ahead</p>
          <h1 className="mt-1 max-w-2xl text-3xl leading-tight sm:text-4xl lg:text-6xl">Order your food &amp; reserve a table</h1>
          <p className="mt-3 max-w-2xl text-white/80">Pick your dishes, choose a table for when you arrive, and pay now or later. We time the kitchen so everything is hot when you walk in.</p>
        </div>
      </section>

      <div className="relative z-10 mx-auto -mt-10 max-w-7xl px-5 pb-10 md:px-8">
      <ol className="card relative z-10 mb-8 flex items-center gap-2 p-3 sm:gap-3 sm:p-4" aria-label="Steps">
        {STEPS.map((s, i) => {
          const done = step > s.n; const active = step === s.n;
          return (
            <li key={s.n} className="flex flex-1 items-center gap-2 last:flex-none sm:gap-3">
              <button
                disabled={!(s.n < step)} onClick={() => setStep(s.n)} aria-current={active ? 'step' : undefined}
                className={`flex items-center gap-2.5 rounded-full py-1.5 pl-1.5 pr-1.5 text-sm font-semibold transition sm:pr-4 ${active ? 'pr-4' : ''} ${active ? 'bg-coffee-900 text-white shadow-md' : done ? 'bg-coffee-100 text-coffee-800 hover:bg-coffee-200' : 'text-stone-400'}`}
              >
                <span className={`grid size-8 place-items-center rounded-full ${active ? 'bg-white/20' : done ? 'bg-coffee-600 text-white' : 'bg-coffee-50'}`}>{done ? <Check className="size-4" /> : <s.icon className="size-4" />}</span>
                <span className={active ? '' : 'hidden sm:inline'}><span className="hidden text-[10px] font-medium uppercase tracking-wider opacity-70 sm:block">Step {s.n}</span>{s.label}</span>
              </button>
              {i < STEPS.length - 1 && <span className={`h-0.5 flex-1 rounded ${done ? 'bg-coffee-400' : 'bg-coffee-100'}`} />}
            </li>
          );
        })}
      </ol>

      {step === 1 && (
        <section className="animate-pop pb-28 lg:pb-0">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
            <MenuBrowser cols="lg:grid-cols-2 xl:grid-cols-3" />
            <aside className="hidden lg:block">
              <div className="card sticky top-28 p-5">{summaryInner}</div>
            </aside>
          </div>
          <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 p-3 lg:hidden">
            <div className="mx-auto flex max-w-2xl items-center gap-2 rounded-full bg-coffee-900 p-1.5 text-white shadow-2xl">
              <button className="flex min-w-0 flex-1 items-center gap-2.5 rounded-full py-1.5 pl-3 pr-2 text-left disabled:opacity-60" disabled={count === 0} onClick={() => setSheet(true)} aria-label="Review your order">
                <span className="relative grid size-9 shrink-0 place-items-center rounded-full bg-white/15"><ShoppingBag className="size-[18px]" />{count > 0 && <span className="absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-white px-1 text-[10px] font-bold leading-4 text-coffee-900">{count}</span>}</span>
                <span className="min-w-0 leading-tight"><span className="block truncate text-sm font-semibold">{count ? money(subtotal) : 'Order is empty'}</span><span className="block truncate text-[11px] text-white/70">{count ? 'Tap to review' : 'Add items to start'}</span></span>
              </button>
              <button className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-5 py-3 text-sm font-semibold text-coffee-900 transition active:scale-95 disabled:opacity-50" disabled={count === 0} onClick={() => setStep(2)}>
                Select table<ArrowRight className="size-4" />
              </button>
            </div>
          </div>
          {sheet && (
            <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Your order">
              <div className="absolute inset-0 bg-coffee-950/50" onClick={() => setSheet(false)} />
              <div className="absolute inset-x-0 bottom-0 max-h-[88dvh] animate-slide-up overflow-y-auto rounded-t-[2rem] bg-white p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
                <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-coffee-200" />
                <button onClick={() => setSheet(false)} className="absolute right-4 top-4 grid size-9 place-items-center rounded-full bg-coffee-100" aria-label="Close"><X className="size-4" /></button>
                {summaryInner}
              </div>
            </div>
          )}
        </section>
      )}

      {step === 2 && (
        <section className="animate-pop mx-auto max-w-4xl space-y-5">
          <div className="card p-5">
            <h2 className="flex items-center gap-2 text-2xl"><Clock className="size-5 text-coffee-600" />When will you arrive?</h2>
            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {QUICK.map((m) => {
                const active = arrival && !custom && Math.abs((arrival.getTime() - Date.now()) / 60000 - m) < 1.5;
                return <button key={m} onClick={() => quick(m)} className={`chip justify-center !py-2.5 ${active ? 'chip-active' : ''}`}>{m < 60 ? `${m} min` : m % 60 === 0 ? `${m / 60} h` : `${Math.floor(m / 60)} h ${m % 60} min`}</button>;
              })}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <label className="text-sm text-stone-600" htmlFor="at">…or an exact time</label>
              <input id="at" type="time" className="input max-w-40" value={custom}
                onChange={(e) => { setCustom(e.target.value); setArrival(nextOccurrence(e.target.value)); }} min={toTimeInput(new Date())} />
            </div>
            {arrival && (
              <p className={`mt-4 flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm ${leadOk ? 'bg-coffee-50 text-coffee-900' : 'bg-amber-50 text-amber-800'}`}>
                <CalendarClock className="size-4 shrink-0" />
                {leadOk ? <span>Arriving <b>{fmtWhen(arrival)}</b></span> : <span>Please choose a time at least <b>{minLead} minutes</b> from now.</span>}
              </p>
            )}
          </div>

          {arrival && leadOk && (
            <TablePicker
              at={arrivalIso}
              selectedId={selected}
              onSelect={setSelected}
              action={(t) =>
                t.status === 'available' ? (
                  <button className="btn-primary w-full" onClick={() => { setChosen(t); setStep(3); }}>
                    <Check className="size-4" />Select table {t.label} &amp; continue
                  </button>
                ) : (
                  <p className="rounded-2xl bg-amber-50 px-3 py-2.5 text-center text-sm font-medium text-amber-800">
                    {t.status === 'reserved' ? 'Reserved around that time' : 'Busy until then'} — try another table or time.
                  </p>
                )
              }
            />
          )}
          <button className="btn-outline" onClick={() => setStep(1)}><ArrowLeft className="size-4" />Back to food</button>
        </section>
      )}

      {step === 3 && arrival && chosen && (
        <section className="animate-pop">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full bg-coffee-100 px-4 py-2 text-sm font-medium text-coffee-900"><CalendarClock className="size-4" />{fmtWhen(arrival)}</span>
            <span className="inline-flex items-center gap-2 rounded-full bg-coffee-100 px-4 py-2 text-sm font-medium text-coffee-900"><Armchair className="size-4" />Table {chosen.label} · {chosen.zone}</span>
            <button className="btn-outline !py-2" onClick={() => setStep(2)}><ArrowLeft className="size-4" />Change table</button>
            <button className="btn-outline !py-2" onClick={() => setStep(1)}><Soup className="size-4" />Edit food</button>
          </div>
          <div className="mx-auto max-w-xl">
            <CheckoutPanel
              title="Review & pay"
              form={form} onForm={setForm} busy={busy} error={placeError}
              submitLabel={payWhen === 'now' ? `Pay {total} & place order` : 'Place order · pay later'}
              onSubmit={() => place({ type: 'preorder', tableId: chosen.id, arrivalAt: arrivalIso!, pay: { when: payWhen, method: payWhen === 'now' ? method : undefined } }, form)}
              summary={
                <div className="space-y-3">
                  <div>
                    <p className="label">How would you like to pay?</p>
                    <div className="grid grid-cols-2 gap-2 text-sm font-semibold">
                      <button type="button" aria-pressed={payWhen === 'now'} onClick={() => setPayWhen('now')} className={`rounded-2xl border-2 px-3.5 py-3 text-left transition ${payWhen === 'now' ? 'border-coffee-600 bg-coffee-50' : 'border-coffee-100'}`}>
                        <CreditCard className="mb-1 size-5 text-coffee-600" />Pay now<span className="block text-[11px] font-normal text-stone-500">Card or wallet, nothing to do later</span>
                      </button>
                      <button type="button" aria-pressed={payWhen === 'later'} onClick={() => setPayWhen('later')} className={`rounded-2xl border-2 px-3.5 py-3 text-left transition ${payWhen === 'later' ? 'border-coffee-600 bg-coffee-50' : 'border-coffee-100'}`}>
                        <Wallet className="mb-1 size-5 text-coffee-600" />Pay later<span className="block text-[11px] font-normal text-stone-500">At the counter or from your phone</span>
                      </button>
                    </div>
                    {payWhen === 'now' && (
                      <div className="mt-2 flex gap-2">
                        {(['card', 'wallet'] as const).map((m) => (
                          <button key={m} type="button" onClick={() => setMethod(m)} className={`chip flex-1 justify-center capitalize ${method === m ? 'chip-active' : ''}`}>{m === 'card' ? 'Card' : 'Digital wallet'}</button>
                        ))}
                      </div>
                    )}
                    {payWhen === 'now' && <p className="mt-1.5 text-[11px] text-stone-500">Demo checkout — no real card details are collected. If the café can’t take your order you’re refunded.</p>}
                  </div>
                  {prep > 0 && (
                    <div className="space-y-1.5 rounded-2xl bg-coffee-50 px-3 py-2.5 text-xs text-coffee-900">
                      <p className="flex items-center gap-1.5 font-semibold"><ChefHat className="size-4" />Perfect timing</p>
                      <p>Cooking takes about {prep} min. We’ll start around <b>{fmtTime(arrival.getTime() - (prep + 2) * 60000)}</b> so it’s ready as you arrive at <b>{fmtTime(arrival)}</b>.</p>
                    </div>
                  )}
                </div>
              }
            />
          </div>
        </section>
      )}
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<Spinner />}><Wizard /></Suspense>;
}
