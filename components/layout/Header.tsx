'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Box, CalendarClock, Home, Info, LayoutDashboard, LogIn, ReceiptText, ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { useCafe } from '@/lib/cafe';
import { getAuth, onAuthChange } from '@/lib/session';
import { useNotifs } from '@/lib/notifications';
import { NotificationBell } from '@/components/layout/OrderNotifications';
import { useCartUI } from '@/components/cart/CartUI';

const NAV = [
  { href: '/', label: 'Home', icon: Home, exact: true },
  { href: '/menu', label: 'Menu', icon: UtensilsCrossed },
  { href: '/explore', label: 'Explore 3D', short: '3D View', icon: Box },
  { href: '/order-ahead', label: 'Reservations', short: 'Reserve', icon: CalendarClock, mobileOnly: true },
  { href: '/about', label: 'About', icon: Info },
  { href: '/orders', label: 'My orders', short: 'Orders', icon: ReceiptText },
];

const isActive = (path: string, href: string, exact?: boolean) => (exact ? path === href : path === href || path.startsWith(href + '/'));
/** Pages that bring their own layout (no public navbars). */
const bare = (path: string) => path.startsWith('/dashboard') || path.startsWith('/login') || path.startsWith('/staff');

function useSignedIn() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => { const f = () => setSignedIn(Boolean(getAuth())); f(); return onAuthChange(f); }, []);
  return signedIn;
}

export function Header() {
  const path = usePathname();
  const { cfg, count } = useCafe();
  const { openCart } = useCartUI();
  const signedIn = useSignedIn();
  if (bare(path)) return null;
  return (
    <header className="no-print sticky top-0 z-40 bg-coffee-900 text-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 md:h-20 md:px-8">
        <Link href="/" className="font-display flex min-w-0 items-baseline text-2xl text-white md:text-3xl" aria-label={cfg?.name ?? 'Greenleaf Café'}>
          <span className="truncate border-b border-white/70 pb-0.5">{cfg?.name ?? 'Greenleaf Café'}</span>
        </Link>

        {/* desktop / tablet navbar */}
        <nav className="hidden items-center gap-8 md:flex" aria-label="Main">
          {NAV.filter((n) => !n.mobileOnly).map(({ href, label, exact }) => (
            <Link
              key={href} href={href}
              aria-current={isActive(path, href, exact) ? 'page' : undefined}
              className={`border-b pb-0.5 text-base transition ${isActive(path, href, exact) ? 'border-white text-white' : 'border-transparent text-white/70 hover:text-white'}`}
            >
              {label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <button onClick={openCart} className="relative grid size-10 place-items-center rounded-full text-white hover:bg-white/10" aria-label={`Open cart, ${count} items`}>
            <ShoppingBag className="size-5" />
            {count > 0 && <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-white px-1 text-[10px] font-bold leading-4 text-coffee-900">{count}</span>}
          </button>
          <NotificationBell />
          <Link href="/order-ahead" className="font-display hidden rounded-full border-2 border-white px-5 py-2 text-base text-white transition hover:bg-white hover:text-coffee-900 lg:inline-block">Reservations</Link>
          {signedIn ? (
            <Link href="/dashboard" className="flex items-center gap-1.5 rounded-full bg-coffee-600 px-4 py-2 text-sm font-semibold text-white hover:bg-coffee-500" aria-label="Open dashboard">
              <LayoutDashboard className="size-[18px]" /><span className="hidden sm:inline">Dashboard</span>
            </Link>
          ) : (
            <Link href="/login" className="flex items-center gap-1.5 rounded-full border border-white/40 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/10" aria-label="Staff and admin login">
              <LogIn className="size-[18px]" /><span className="hidden sm:inline">Login</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

/** Icon navbar pinned to the bottom of the screen on phones. */
export function BottomNav() {
  const path = usePathname();
  const { count } = useCafe();
  const { activeCount } = useNotifs();
  if (bare(path)) return null;
  return (
    <nav
      aria-label="Quick navigation"
      className="no-print fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-coffee-900 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-lg grid-cols-6">
        {NAV.map(({ href, label, short, icon: Icon, exact }) => {
          const active = isActive(path, href, exact);
          const isOrder = href === '/order-ahead';
          const isMine = href === '/orders';
          return (
            <li key={href}>
              <Link
                href={href} aria-current={active ? 'page' : undefined}
                className={`relative flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition ${active ? 'text-white' : 'text-white/60 active:text-white'}`}
              >
                <span className={`relative grid h-7 w-12 place-items-center rounded-full transition ${active ? 'bg-white/15' : ''}`}>
                  <Icon className="size-[22px]" strokeWidth={active ? 2.4 : 1.9} />
                  {isMine && activeCount > 0 && <span className="absolute -right-0.5 -top-1 grid min-w-4 place-items-center rounded-full bg-amber-400 px-1 text-[10px] font-bold leading-4 text-coffee-950">{activeCount}</span>}
                  {isOrder && count > 0 && <span className="absolute -right-0.5 -top-1 grid min-w-4 place-items-center rounded-full bg-white px-1 text-[10px] font-bold leading-4 text-coffee-900">{count}</span>}
                </span>
                {short ?? label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
