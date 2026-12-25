'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CalendarClock, Printer, ScanLine, Wifi } from 'lucide-react';
import { api } from '@/lib/api';
import { getStaffToken } from '@/lib/session';
import { ErrorBox } from '@/components/ui';

interface Sheet {
  cafe: string;
  tables: { id: number; label: string; zone: string; seats: number; url: string; dataUrl: string }[];
  wifi: { ssid: string; password: string | null; dataUrl: string };
  booking: { url: string; dataUrl: string };
}

export default function QrSheet() {
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const token = getStaffToken();
    if (!token) { setError('Please sign in from the Login page first.'); return; }
    api<Sheet>('/staff/qr', { token }).then(setSheet).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href="/staff" className="btn-outline"><ArrowLeft className="size-4" />Staff console</Link>
        <div className="text-sm text-stone-500">Print on A4, cut along the cards and place one on each table.</div>
        <button className="btn-primary" onClick={() => window.print()}><Printer className="size-4" />Print</button>
      </div>
      {error && <ErrorBox>{error}</ErrorBox>}
      {sheet && (
        <>
          <div className="mb-4 grid gap-4 sm:grid-cols-2">
            <Card tone="soft" icon={<Wifi className="size-5" />} title="Free Wi-Fi" sub={`Network: ${sheet.wifi.ssid}${sheet.wifi.password ? ` · Password: ${sheet.wifi.password}` : ''}`} src={sheet.wifi.dataUrl} hint="Scan to connect" />
            <Card tone="soft" icon={<CalendarClock className="size-5" />} title="Reservations & ordering" sub="Share online, on socials or at the door" src={sheet.booking.dataUrl} hint="Scan to pre-order" />
          </div>
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
            {sheet.tables.map((t) => (
              <Card key={t.id} icon={<ScanLine className="size-5" />} title={`Table ${t.label}`} sub={`${t.zone} · seats ${t.seats}`} src={t.dataUrl} hint="Scan to order from your phone" big />
            ))}
          </div>
          <p className="no-print mt-6 text-center text-xs text-stone-400">QR codes open <code>{new URL(sheet.tables[0].url).origin}</code>. If that address is wrong for your network, set PUBLIC_URL for the API and reload.</p>
        </>
      )}
    </div>
  );
}

function Card({ icon, title, sub, src, hint, big, tone }: { icon: React.ReactNode; title: string; sub: string; src: string; hint: string; big?: boolean; tone?: 'soft' }) {
  return (
    <div className={`break-inside-avoid rounded-3xl border-2 border-dashed border-coffee-300 p-4 text-center ${tone === 'soft' ? 'bg-coffee-50' : 'bg-white'}`}>
      <p className="flex items-center justify-center gap-2 text-sm font-bold uppercase tracking-wider text-coffee-700">{icon}Greenleaf Café</p>
      <h2 className={`mt-1 font-extrabold text-coffee-900 ${big ? 'text-3xl' : 'text-xl'}`}>{title}</h2>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={`${title} QR code`} className="mx-auto my-2 w-full max-w-56" />
      <p className="text-sm font-semibold text-coffee-900">{hint}</p>
      <p className="mt-0.5 text-xs text-stone-500">{sub}</p>
    </div>
  );
}
