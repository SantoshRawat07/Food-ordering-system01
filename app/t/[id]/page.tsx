'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { MapPin, QrCode, ScanLine, Sun, Users, Wifi } from 'lucide-react';
import { api } from '@/lib/api';
import { useCafe } from '@/lib/cafe';
import type { CafeTable } from '@/lib/types';
import { MenuBrowser } from '@/components/menu/MenuBrowser';
import { CheckoutPanel, MenuWithCart, useCustomerForm, usePlaceOrder } from '@/components/cart/Checkout';
import { Spinner } from '@/components/ui';

function DineIn() {
  const { id } = useParams<{ id: string }>();
  const key = useSearchParams().get('k') ?? '';
  const { ready, cfg, error } = useCafe();
  const [table, setTable] = useState<CafeTable | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'invalid'>('loading');
  const [form, setForm] = useCustomerForm();
  const { place, busy, error: placeError } = usePlaceOrder();

  useEffect(() => {
    api<{ ok: boolean; table: CafeTable | null }>(`/tables/${id}/verify?k=${encodeURIComponent(key)}`)
      .then((r) => { setTable(r.table); setState(r.ok ? 'ok' : 'invalid'); })
      .catch(() => setState('invalid'));
  }, [id, key]);

  if (error) return <p className="p-8 text-center text-red-700">{error}</p>;
  if (state === 'loading' || !ready) return <Spinner label="Finding your table…" />;

  if (state === 'invalid' || !table) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <div className="mx-auto mb-4 grid size-16 place-items-center rounded-2xl bg-amber-100 text-amber-700"><ScanLine className="size-8" /></div>
        <h1 className="text-xl font-bold">We couldn’t verify this table</h1>
        <p className="mt-2 text-stone-600">The QR link looks incomplete or out of date. Please scan the QR code on your table again, or ask a team member for help.</p>
        <Link href="/" className="btn-outline mt-6">Back to home</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-5">
      <div className="mb-5 overflow-hidden rounded-3xl bg-gradient-to-br from-coffee-600 to-coffee-800 p-5 text-white shadow-soft">
        <div className="flex flex-wrap items-center gap-4">
          <div className="grid size-16 place-items-center rounded-2xl bg-white/15 text-3xl font-extrabold backdrop-blur">{table.label}</div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-coffee-100">Welcome to {cfg?.name}</p>
            <h1 className="text-2xl font-extrabold leading-tight">You’re at table {table.label}</h1>
            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-coffee-100">
              <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{table.zone}</span>
              <span className="inline-flex items-center gap-1"><Users className="size-3.5" />Seats {table.seats}</span>
              {table.features[1] && <span className="inline-flex items-center gap-1"><Sun className="size-3.5" />{table.features[1]}</span>}
            </p>
          </div>
        </div>
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-xs text-coffee-50"><QrCode className="size-4 shrink-0" />Your order is linked to this table automatically — just pick, send and relax.
          {cfg?.wifiSsid && <span className="ml-auto hidden items-center gap-1 sm:inline-flex"><Wifi className="size-3.5" />{cfg.wifiSsid}</span>}
        </p>
      </div>

      <MenuWithCart
        sheetTitle="Review & send"
        menu={<MenuBrowser />}
        panel={
          <CheckoutPanel
            form={form} onForm={setForm} busy={busy} error={placeError}
            submitLabel="Send to staff · {total}"
            onSubmit={() => place({ type: 'dine-in', tableId: table.id, tableKey: key }, form)}
            summary={<p className="rounded-xl bg-coffee-50 px-3 py-2 text-xs font-medium text-coffee-800">Table {table.label} · {table.zone}</p>}
          />
        }
      />
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<Spinner />}><DineIn /></Suspense>;
}
