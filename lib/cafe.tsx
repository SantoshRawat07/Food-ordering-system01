'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './api';
import type { Category, Config, MenuItem } from './types';

interface CartLine { item: MenuItem; qty: number; note: string }

interface CafeCtx {
  cfg: Config | null;
  categories: Category[];
  menu: MenuItem[];
  ready: boolean;
  error: string | null;
  money: (n: number) => string;
  lines: CartLine[];
  count: number;
  subtotal: number;
  qtyOf: (id: string) => number;
  add: (id: string) => void;
  dec: (id: string) => void;
  setNote: (id: string, note: string) => void;
  /** Put exactly `qty` of an item in the cart (0 removes it) with a note. */
  setLine: (id: string, qty: number, note?: string) => void;
  remove: (id: string) => void;
  clear: () => void;
}

const Ctx = createContext<CafeCtx | null>(null);
export const useCafe = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCafe outside provider');
  return c;
};

/** "NRs 1,250" / "NRs 282.50" — alphabetic currencies get a space, symbols don't. */
export function formatMoney(n: number, currency: string) {
  const sep = /[A-Za-z]$/.test(currency) ? ' ' : '';
  return `${currency}${sep}${n.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

type CartState = Record<string, { qty: number; note: string }>;

export function CafeProvider({ children }: { children: ReactNode }) {
  const [cfg, setCfg] = useState<Config | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [cart, setCart] = useState<CartState>({});
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([api<Config>('/config'), api<{ categories: Category[]; items: MenuItem[] }>('/menu')])
      .then(([c, m]) => {
        if (!alive) return;
        setCfg(c); setCategories(m.categories); setMenu(m.items);
      })
      .catch((e) => alive && setError(e.message));
    try {
      const saved = localStorage.getItem('gl-cart');
      if (saved) setCart(JSON.parse(saved));
    } catch {}
    setHydrated(true);
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (hydrated) try { localStorage.setItem('gl-cart', JSON.stringify(cart)); } catch {}
  }, [cart, hydrated]);

  const add = useCallback((id: string) => setCart((c) => ({ ...c, [id]: { qty: Math.min(20, (c[id]?.qty || 0) + 1), note: c[id]?.note || '' } })), []);
  const dec = useCallback((id: string) => setCart((c) => {
    const cur = c[id];
    if (!cur) return c;
    const next = { ...c };
    if (cur.qty <= 1) delete next[id];
    else next[id] = { ...cur, qty: cur.qty - 1 };
    return next;
  }), []);
  const setNote = useCallback((id: string, note: string) => setCart((c) => (c[id] ? { ...c, [id]: { ...c[id], note: note.slice(0, 140) } } : c)), []);
  const setLine = useCallback((id: string, qty: number, note = '') => setCart((c) => {
    const next = { ...c };
    if (qty <= 0) delete next[id]; else next[id] = { qty: Math.min(20, Math.floor(qty)), note: note.slice(0, 140) };
    return next;
  }), []);
  const remove = useCallback((id: string) => setCart((c) => { const n = { ...c }; delete n[id]; return n; }), []);
  const clear = useCallback(() => setCart({}), []);

  const value = useMemo<CafeCtx>(() => {
    const byId = new Map(menu.map((m) => [m.id, m]));
    const lines = Object.entries(cart)
      .map(([id, v]) => ({ item: byId.get(id)!, qty: v.qty, note: v.note }))
      .filter((l) => l.item);
    const currency = cfg?.currency ?? 'NRs';
    return {
      cfg, categories, menu, error, ready: Boolean(cfg && menu.length),
      money: (n) => formatMoney(n, currency),
      lines,
      count: lines.reduce((s, l) => s + l.qty, 0),
      subtotal: Math.round(lines.reduce((s, l) => s + l.item.price * l.qty, 0) * 100) / 100,
      qtyOf: (id) => cart[id]?.qty || 0,
      add, dec, setNote, setLine, remove, clear,
    };
  }, [cfg, categories, menu, error, cart, add, dec, setNote, setLine, remove, clear]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
