'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { PiFacebookLogoBold, PiMapPinBold, PiPhoneBold, PiInstagramLogoBold, PiWifiHighBold, PiYoutubeLogoBold, PiXLogoBold } from 'react-icons/pi';
import { useCafe } from '@/lib/cafe';
import { mapsHref, telHref } from '@/lib/contact';

const bare = (p: string) => p.startsWith('/dashboard') || p.startsWith('/login') || p.startsWith('/staff') || p.startsWith('/order-ahead') || p.startsWith('/t/');

export function Footer() {
  const path = usePathname();
  const { cfg } = useCafe();
  if (bare(path)) return null;
  const name = cfg?.name ?? 'Greenleaf Café';
  return (
    <footer className="no-print mt-16 hidden rounded-t-[3rem] bg-coffee-900 text-white md:block">
      <div className="mx-auto grid max-w-7xl gap-10 px-8 py-12 md:grid-cols-2 lg:grid-cols-[1fr_1fr_2fr] lg:gap-12 lg:py-20">
        <p className="font-display text-4xl leading-tight lg:text-5xl">{name.split(' ')[0]}<br />{name.split(' ').slice(1).join(' ') || 'Café'}.</p>
        <div>
          <p className="font-display text-2xl">Explore</p>
          <ul className="mt-6 space-y-2 text-lg text-white/90">
            <li><Link href="/menu" className="hover:underline">Menu</Link></li>
            <li><Link href="/explore" className="hover:underline">3D café &amp; photo tour</Link></li>
            <li><Link href="/about" className="hover:underline">About us</Link></li>
            <li><Link href="/order-ahead" className="hover:underline">Reservations</Link></li>
            <li><Link href="/login" className="hover:underline">Staff &amp; admin login</Link></li>
          </ul>
          {cfg?.contact && (
            <ul className="mt-6 space-y-2 text-base text-white/90">
              <li><a href={telHref(cfg.contact.phone)} className="flex items-center gap-2 hover:underline"><PiPhoneBold className="size-4 shrink-0" />{cfg.contact.phone}</a></li>
              <li><a href={mapsHref(cfg.contact)} target="_blank" rel="noopener noreferrer" className="flex items-start gap-2 hover:underline"><PiMapPinBold className="mt-1 size-4 shrink-0" />{cfg.contact.address}</a></li>
            </ul>
          )}
          <p className="mt-6 flex items-center gap-2 text-sm text-white/80"><PiWifiHighBold className="size-4" />Free Wi-Fi: <b>{cfg?.wifiSsid ?? 'Greenleaf-Guest'}</b></p>
        </div>
        <div className="md:col-span-2 lg:col-span-1">
          <p className="font-display text-2xl">Never miss a recipe</p>
          <form onSubmit={(e) => e.preventDefault()} className="mt-6 flex flex-wrap items-stretch gap-4">
            <input type="email" aria-label="Email address" placeholder="Email Address" className="min-w-0 flex-1 rounded-full border-2 border-white/80 bg-transparent px-6 py-4 text-lg text-white placeholder:text-white focus:outline-none focus:ring-2 focus:ring-white/40" />
            <button className="font-display rounded-full bg-coffee-600 px-8 py-4 text-xl text-white transition hover:bg-coffee-500">Subscribe</button>
          </form>
          <p className="mt-3 text-sm text-white/80">Join our subscribers and get the best recipes delivered each week!</p>
        </div>
      </div>
      <div className="mx-auto max-w-7xl border-t-2 border-dotted border-white/50 px-8" />
      <div className="mx-auto flex max-w-7xl items-center justify-between px-8 py-8 text-lg">
        <span>© {new Date().getFullYear()} {name}. Prices in Nepali rupees (NRs).</span>
        <span className="flex gap-7" aria-label="Social links">
          <PiInstagramLogoBold className="size-7" /><PiXLogoBold className="size-7" /><PiFacebookLogoBold className="size-7" /><PiYoutubeLogoBold className="size-7" />
        </span>
      </div>
    </footer>
  );
}
