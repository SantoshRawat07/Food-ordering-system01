'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Armchair, BarChart3, BellRing, ChefHat, ClipboardList, Coffee, History, Images, LayoutDashboard, KeyRound, LayoutGrid, LogOut, Menu as MenuIcon, ReceiptText,
  MessageSquareText, QrCode, Settings, Star, UsersRound, UtensilsCrossed, X,
} from 'lucide-react';
import { useCafe } from '@/lib/cafe';
import { useDash } from './DashContext';
import { PasswordModal } from './PasswordForm';

interface NavItem { href: string; label: string; icon: typeof BarChart3; badge?: number; admin?: boolean; external?: boolean }

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { cfg } = useCafe();
  const { user, isAdmin, pending, live, flash, logout, token } = useDash();
  const [pwOpen, setPwOpen] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);

  const operate: NavItem[] = [
    { href: '/dashboard', label: 'Overview', icon: isAdmin ? BarChart3 : LayoutDashboard },
    { href: '/dashboard/orders', label: 'Live orders', icon: ClipboardList, badge: pending },
    { href: '/dashboard/sales', label: 'Sales & history', icon: ReceiptText },
    { href: '/dashboard/tables', label: 'Tables', icon: Armchair },
    { href: '/dashboard/feedback', label: 'Feedback', icon: Star },
    { href: '/dashboard/messages', label: 'Messages', icon: MessageSquareText },
    { href: '/dashboard/gallery', label: 'Gallery', icon: Images },
    { href: '/staff/qr', label: 'Print QR codes', icon: QrCode, external: true },
  ];
  const manage: NavItem[] = [
    { href: '/dashboard/menu', label: 'Menu items', icon: UtensilsCrossed, admin: true },
    { href: '/dashboard/floor', label: 'Floor plan', icon: LayoutGrid, admin: true },
    { href: '/dashboard/history', label: 'Order history', icon: History, admin: true },
    { href: '/dashboard/team', label: 'Team & access', icon: UsersRound, admin: true },
    { href: '/dashboard/settings', label: 'Settings', icon: Settings, admin: true },
  ];
  const all = [...operate, ...(isAdmin ? manage : [])];
  const current = [...all].reverse().find((n) => path === n.href || (n.href !== '/dashboard' && path.startsWith(n.href + '/')));

  const link = (n: NavItem) => {
    const active = !n.external && (n.href === '/dashboard' ? path === n.href : path === n.href || path.startsWith(n.href + '/'));
    return (
      <li key={n.href}>
        <Link
          href={n.href} target={n.external ? '_blank' : undefined} aria-current={active ? 'page' : undefined}
          className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${active ? 'bg-white/12 text-white' : 'text-coffee-100/70 hover:bg-white/6 hover:text-white'}`}
        >
          {active && <span className="absolute -left-3 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-amber-400" />}
          <n.icon className={`size-[19px] ${active ? 'text-amber-300' : ''}`} />
          <span className="flex-1">{n.label}</span>
          {n.badge ? <span className="rounded-full bg-amber-400 px-2 text-[11px] font-bold text-coffee-950">{n.badge}</span> : null}
        </Link>
      </li>
    );
  };

  const sidebar = (
    <div className="flex h-full flex-col bg-gradient-to-b from-coffee-900 to-coffee-950 px-3 py-4 text-white">
      <Link href="/dashboard" className="mb-5 flex items-center gap-2.5 px-3">
        <span className="grid size-9 place-items-center rounded-xl bg-amber-400 text-coffee-950"><Coffee className="size-5" /></span>
        <span className="min-w-0 leading-tight"><span className="block truncate text-[15px] font-bold">{cfg?.name ?? 'Greenleaf Café'}</span><span className="text-[11px] font-medium uppercase tracking-wider text-coffee-200/60">{isAdmin ? 'Admin' : 'Staff'} console</span></span>
      </Link>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3" aria-label="Dashboard">
        <div>
          <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-coffee-200/40">Operate</p>
          <ul className="space-y-0.5">{operate.map(link)}</ul>
        </div>
        {isAdmin && (
          <div>
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-coffee-200/40">Manage</p>
            <ul className="space-y-0.5">{manage.map(link)}</ul>
          </div>
        )}
      </nav>
      <div className="mt-4 rounded-2xl bg-white/8 p-3">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-amber-400 text-sm font-extrabold uppercase text-coffee-950">{user.name.slice(0, 1)}</span>
          <div className="min-w-0 flex-1 leading-tight"><p className="truncate text-sm font-semibold">{user.name}</p><p className="text-xs capitalize text-coffee-200/60">{user.role}</p></div>
          <button onClick={() => setPwOpen(true)} className="grid size-9 place-items-center rounded-lg text-coffee-100/70 hover:bg-white/10 hover:text-white" aria-label="Change password" title="Change password"><KeyRound className="size-[18px]" /></button>
          <button onClick={logout} className="grid size-9 place-items-center rounded-lg text-coffee-100/70 hover:bg-white/10 hover:text-white" aria-label="Sign out" title="Sign out"><LogOut className="size-[18px]" /></button>
        </div>
        <Link href="/" className="mt-3 block rounded-lg bg-white/8 py-1.5 text-center text-xs font-medium text-coffee-100/80 hover:bg-white/12">View café website</Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-coffee-50/60 lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-coffee-950/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] animate-slide-in">{sidebar}</div>
          <button onClick={() => setOpen(false)} className="absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-white shadow" aria-label="Close menu"><X className="size-4" /></button>
        </div>
      )}

      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-coffee-100 bg-white/85 px-4 backdrop-blur sm:px-6">
          <button onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-xl text-coffee-800 hover:bg-coffee-50 lg:hidden" aria-label="Open menu"><MenuIcon className="size-5" /></button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-extrabold tracking-tight">{current?.label ?? 'Dashboard'}</h1>
            <p className="flex items-center gap-1.5 text-xs text-stone-500"><span className={`size-2 rounded-full ${live ? 'bg-green-500' : 'bg-amber-400'}`} />{live ? 'Live' : 'Reconnecting…'}</p>
          </div>
          {flash > 0 && pending > 0 && (
            <Link key={flash} href="/dashboard/orders" className="inline-flex animate-pop items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800"><BellRing className="size-3.5" />{pending} waiting</Link>
          )}
          <span className="hidden items-center gap-2 rounded-full bg-coffee-100 px-3 py-1.5 text-xs font-semibold capitalize text-coffee-800 sm:inline-flex"><ChefHat className="size-3.5" />{user.role}</span>
        </header>
        <main className="flex-1 px-4 py-5 sm:px-6">{children}</main>
      </div>
      {pwOpen && <PasswordModal token={token} onClose={() => setPwOpen(false)} />}
    </div>
  );
}
