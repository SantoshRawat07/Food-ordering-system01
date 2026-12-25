'use client';

import { useEffect, useState } from 'react';
import { Check, Loader2, MapPin, Megaphone, Save, Store, Wifi } from 'lucide-react';
import { api } from '@/lib/api';
import { useDash } from '@/components/dashboard/DashContext';
import { Field, PageHead } from '@/components/dashboard/ui';
import { ErrorBox } from '@/components/ui';

interface Settings { name: string; currency: string; taxRate: number; contact: { phone: string; email: string; address: string; mapUrl: string; hours: string }; banner: { on: boolean; text: string }; wifi: { ssid: string; password: string; security: 'WPA' | 'WEP' | 'nopass' } }

export default function SettingsPage() {
  const { token, guard } = useDash();
  const [s, setS] = useState<Settings | null>(null);
  const [tax, setTax] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { api<Settings>('/admin/settings', { token }).then((r) => { setS(r); setTax(String(Math.round(r.taxRate * 1000) / 10)); }).catch(guard); }, [token, guard]);

  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!s) return;
    setBusy(true); setError(null); setSaved(false);
    try {
      const r = await api<Settings>('/admin/settings', { method: 'PUT', body: { ...s, taxRate: Number(tax) / 100 }, token });
      setS(r); setSaved(true); setTimeout(() => setSaved(false), 3000);
    } catch (err) { guard(err); setError((err as Error).message); } finally { setBusy(false); }
  }

  if (!s) return <p className="py-16 text-center text-stone-500">Loading…</p>;
  return (
    <form onSubmit={save} className="mx-auto max-w-3xl space-y-4">
      <PageHead title="Settings" subtitle="Café details used on the website, receipts and QR codes." />
      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <h3 className="flex items-center gap-2 font-bold sm:col-span-2"><Store className="size-5 text-coffee-600" />Café &amp; billing</h3>
        <Field label="Café name" className="sm:col-span-2"><input className="input" required maxLength={50} value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} /></Field>
        <Field label="Currency label" hint="Shown before every price, e.g. NRs"><input className="input" required maxLength={6} value={s.currency} onChange={(e) => setS({ ...s, currency: e.target.value })} /></Field>
        <Field label="Tax / VAT (%)" hint="Added to every order"><input className="input" type="number" min={0} max={50} step="0.5" required value={tax} onChange={(e) => setTax(e.target.value)} /></Field>
      </section>
      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <h3 className="flex items-center gap-2 font-bold sm:col-span-2"><MapPin className="size-5 text-coffee-600" />Contact &amp; location <span className="text-xs font-normal text-stone-500">(shown on the About page, header and footer)</span></h3>
        <Field label="Phone number"><input className="input" type="tel" maxLength={30} value={s.contact.phone} onChange={(e) => setS({ ...s, contact: { ...s.contact, phone: e.target.value } })} placeholder="+977 98XXXXXXXX" /></Field>
        <Field label="Email"><input className="input" type="email" maxLength={80} value={s.contact.email} onChange={(e) => setS({ ...s, contact: { ...s.contact, email: e.target.value } })} /></Field>
        <Field label="Address" className="sm:col-span-2"><input className="input" maxLength={160} value={s.contact.address} onChange={(e) => setS({ ...s, contact: { ...s.contact, address: e.target.value } })} placeholder="Street, area, city" /></Field>
        <Field label="Opening hours" className="sm:col-span-2"><input className="input" maxLength={80} value={s.contact.hours} onChange={(e) => setS({ ...s, contact: { ...s.contact, hours: e.target.value } })} placeholder="Every day · 8:00 AM – 9:00 PM" /></Field>
        <Field label="Google Maps link (optional)" hint="Open your café on Google Maps → Share → copy link. Leave empty to search by address." className="sm:col-span-2"><input className="input" type="url" maxLength={500} value={s.contact.mapUrl} onChange={(e) => setS({ ...s, contact: { ...s.contact, mapUrl: e.target.value } })} placeholder="https://maps.google.com/…" /></Field>
      </section>
      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <h3 className="flex items-center gap-2 font-bold sm:col-span-2"><Megaphone className="size-5 text-coffee-600" />Announcement banner <span className="text-xs font-normal text-stone-500">(slim bar above the website menu)</span></h3>
        <Field label="Message" className="sm:col-span-2"><input className="input" maxLength={140} value={s.banner.text} onChange={(e) => setS({ ...s, banner: { ...s.banner, text: e.target.value } })} placeholder="e.g. New: pick your table in 3D and order ahead!" /></Field>
        <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-4 accent-coffee-600" checked={s.banner.on} onChange={(e) => setS({ ...s, banner: { ...s.banner, on: e.target.checked } })} />Show the banner on the website</label>
      </section>
      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <h3 className="flex items-center gap-2 font-bold sm:col-span-2"><Wifi className="size-5 text-coffee-600" />Guest Wi-Fi <span className="text-xs font-normal text-stone-500">(printed as a QR code on the table sheet)</span></h3>
        <Field label="Network name"><input className="input" maxLength={32} value={s.wifi.ssid} onChange={(e) => setS({ ...s, wifi: { ...s.wifi, ssid: e.target.value } })} /></Field>
        <Field label="Password"><input className="input" maxLength={63} value={s.wifi.password} onChange={(e) => setS({ ...s, wifi: { ...s.wifi, password: e.target.value } })} /></Field>
        <Field label="Security"><select className="input" value={s.wifi.security} onChange={(e) => setS({ ...s, wifi: { ...s.wifi, security: e.target.value as Settings['wifi']['security'] } })}><option value="WPA">WPA / WPA2</option><option value="WEP">WEP</option><option value="nopass">Open (no password)</option></select></Field>
      </section>
      {error && <ErrorBox>{error}</ErrorBox>}
      <div className="flex items-center gap-3">
        <button className="btn-primary btn-lg" disabled={busy}>{busy ? <Loader2 className="size-5 animate-spin" /> : <Save className="size-5" />}Save settings</button>
        {saved && <span className="flex animate-pop items-center gap-1.5 text-sm font-semibold text-green-700"><Check className="size-4" />Saved</span>}
      </div>
    </form>
  );
}
