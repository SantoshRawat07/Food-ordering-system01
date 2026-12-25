'use client';

import { isValidPhone, PHONE_ERROR } from '@/lib/phone';
import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Minus, NotebookPen, Plus, ShoppingBag, Smartphone, X } from 'lucide-react';
import { api } from '@/lib/api';
import { useCafe } from '@/lib/cafe';
import { FoodIcon } from '@/lib/icons';
import { getCustomer, rememberOrder, saveCustomer } from '@/lib/session';
import type { Order } from '@/lib/types';
import { ErrorBox } from '@/components/ui';

export interface CustomerForm { name: string; phone: string; note: string }

export function useCustomerForm() {
  const [form, setForm] = useState<CustomerForm>({ name: '', phone: '', note: '' });
  useEffect(() => { const c = getCustomer(); setForm((f) => ({ ...f, ...c, phone: c.phone.replace(/\D/g, '').slice(-10) })); }, []);
  return [form, setForm] as const;
}

export function usePlaceOrder() {
  const { lines, clear } = useCafe();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function place(extra: { type: 'dine-in' | 'preorder'; tableId: number; tableKey?: string; arrivalAt?: string; atCafe?: boolean; pay?: { when: 'now' | 'later'; method?: 'card' | 'wallet' } }, form: CustomerForm) {
    setError(null);
    if (!form.name.trim()) return setError('Please enter your name.');
    if (!isValidPhone(form.phone.trim())) return setError(PHONE_ERROR);
    setBusy(true);
    try {
      const order = await api<Order>('/orders', {
        body: {
          ...extra,
          customer: { name: form.name.trim(), phone: form.phone.trim() },
          note: form.note,
          items: lines.map((l) => ({ itemId: l.item.id, qty: l.qty, note: l.note })),
        },
      });
      saveCustomer({ name: form.name.trim(), phone: form.phone.trim() });
      rememberOrder({ id: order.id, code: order.code, at: order.createdAt, type: order.type, table: order.table?.label ?? '' });
      clear();
      router.push(`/order/${order.id}`);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return { place, busy, error, setError };
}

export function CheckoutPanel(props: {
  title?: string;
  form: CustomerForm;
  onForm: (f: CustomerForm) => void;
  onSubmit: () => void;
  busy: boolean;
  error: string | null;
  submitLabel: string;
  disabledReason?: string | null;
  summary?: ReactNode;
}) {
  const { lines, money, subtotal, cfg, add, dec, setNote } = useCafe();
  const tax = Math.round(subtotal * (cfg?.taxRate ?? 0) * 100) / 100;
  const total = Math.round((subtotal + tax) * 100) / 100;
  const set = (k: keyof CustomerForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => props.onForm({ ...props.form, [k]: e.target.value });

  return (
    <form
      className="card flex max-h-full flex-col overflow-hidden"
      onSubmit={(e) => { e.preventDefault(); props.onSubmit(); }}
    >
      <div className="flex items-center gap-2 border-b border-coffee-100 px-4 py-3">
        <ShoppingBag className="size-5 text-coffee-600" />
        <h2 className="font-bold">{props.title ?? 'Your order'}</h2>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3">
        {props.summary}
        {lines.length === 0 ? (
          <p className="py-8 text-center text-sm text-stone-500">Your cart is empty.<br />Add something tasty from the menu.</p>
        ) : (
          <ul className="space-y-3">
            {lines.map((l) => (
              <li key={l.item.id} className="space-y-1.5">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-coffee-100 text-coffee-800"><FoodIcon name={l.item.icon} className="size-[18px]" /></span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{l.item.name}</p>
                    <p className="text-xs text-stone-500">{money(l.item.price)} each</p>
                  </div>
                  <div className="flex items-center gap-1 rounded-full border border-coffee-200 p-0.5">
                    <button type="button" onClick={() => dec(l.item.id)} className="grid size-7 place-items-center rounded-full hover:bg-coffee-50" aria-label={`Remove one ${l.item.name}`}><Minus className="size-3.5" /></button>
                    <span className="min-w-4 text-center text-sm font-bold tabular-nums">{l.qty}</span>
                    <button type="button" onClick={() => add(l.item.id)} className="grid size-7 place-items-center rounded-full hover:bg-coffee-50" aria-label={`Add one more ${l.item.name}`}><Plus className="size-3.5" /></button>
                  </div>
                  <span className="w-14 text-right text-sm font-bold tabular-nums">{money(l.item.price * l.qty)}</span>
                </div>
                <input
                  className="input !py-1.5 !text-xs" placeholder="Note (e.g. less sugar, no onion)" maxLength={140}
                  value={l.note} onChange={(e) => setNote(l.item.id, e.target.value)} aria-label={`Note for ${l.item.name}`}
                />
              </li>
            ))}
          </ul>
        )}

        {lines.length > 0 && (
          <>
            <div className="space-y-3 border-t border-coffee-100 pt-4">
              <label className="block">
                <span className="label">Your name</span>
                <input className="input" autoComplete="name" value={props.form.name} onChange={set('name')} placeholder="e.g. Asha" maxLength={60} required />
              </label>
              <label className="block">
                <span className="label flex items-center gap-1"><Smartphone className="size-3.5" />Mobile number (for the “ready” text)</span>
                <input className="input" type="tel" inputMode="numeric" autoComplete="tel" value={props.form.phone} onChange={(e) => props.onForm({ ...props.form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} placeholder="98XXXXXXXX" maxLength={10} pattern="9[78][0-9]{8}" title="10 digits, starting with 97 or 98" aria-invalid={props.form.phone.length > 0 && !isValidPhone(props.form.phone)} required />
                {props.form.phone.length > 0 && !isValidPhone(props.form.phone) && <span className="mt-1 block text-xs text-red-600">{PHONE_ERROR}</span>}
              </label>
              <label className="block">
                <span className="label flex items-center gap-1"><NotebookPen className="size-3.5" />Anything else? (optional)</span>
                <textarea className="input min-h-16 resize-none" value={props.form.note} onChange={set('note')} maxLength={300} placeholder="Allergies, birthday surprise…" />
              </label>
            </div>
            <dl className="space-y-1 border-t border-coffee-100 pt-3 text-sm">
              <div className="flex justify-between text-stone-600"><dt>Subtotal</dt><dd className="tabular-nums">{money(subtotal)}</dd></div>
              <div className="flex justify-between text-stone-600"><dt>Tax ({Math.round((cfg?.taxRate ?? 0) * 100)}%)</dt><dd className="tabular-nums">{money(tax)}</dd></div>
              <div className="flex justify-between pt-1 text-base font-bold"><dt>Total</dt><dd className="tabular-nums text-coffee-700">{money(total)}</dd></div>
            </dl>
          </>
        )}
      </div>

      <div className="space-y-2.5 border-t border-coffee-100 bg-coffee-50/50 p-4">
        {props.error && <ErrorBox>{props.error}</ErrorBox>}
        {props.disabledReason && <p className="text-center text-xs font-medium text-amber-700">{props.disabledReason}</p>}
        <button className="btn-primary btn-lg w-full" disabled={props.busy || lines.length === 0 || Boolean(props.disabledReason)}>
          {props.busy ? <Loader2 className="size-5 animate-spin" /> : null}
          {props.submitLabel.replace('{total}', money(total))}
        </button>
        <p className="text-center text-[11px] text-stone-500">Staff will approve your order, then it goes to the kitchen.</p>
      </div>
    </form>
  );
}

/** Layout: menu on the left; cart as a sticky side panel on desktop, bottom sheet on mobile. */
export function MenuWithCart({ menu, panel, sheetTitle = 'View order' }: { menu: ReactNode; panel: ReactNode; sheetTitle?: string }) {
  const { count, subtotal, money } = useCafe();
  const [open, setOpen] = useState(false);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="pb-44 lg:pb-0">{menu}</div>
      <aside className="hidden lg:block">
        <div className="sticky top-[72px] max-h-[calc(100dvh-90px)] [&>form]:max-h-[calc(100dvh-90px)]">{panel}</div>
      </aside>

      {count > 0 && !open && (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 p-3 lg:hidden">
          <button onClick={() => setOpen(true)} className="btn-primary btn-lg w-full justify-between shadow-xl animate-slide-up">
            <span className="flex items-center gap-2"><ShoppingBag className="size-5" />{sheetTitle} · {count} item{count > 1 ? 's' : ''}</span>
            <span className="tabular-nums">{money(subtotal)}</span>
          </button>
        </div>
      )}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-coffee-950/40" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-3xl bg-paper p-3 animate-slide-up [&>form]:max-h-[calc(92dvh-24px)]">
            <button onClick={() => setOpen(false)} className="mb-2 ml-auto grid size-8 place-items-center rounded-full bg-white shadow" aria-label="Close"><X className="size-4" /></button>
            {panel}
          </div>
        </div>
      )}
    </div>
  );
}
