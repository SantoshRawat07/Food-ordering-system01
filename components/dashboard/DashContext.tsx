'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, ApiError, listen } from '@/lib/api';
import { setAuth, type Auth } from '@/lib/session';
import type { Order, StaffStats } from '@/lib/types';

interface Dash {
  token: string;
  user: Auth['user'];
  isAdmin: boolean;
  orders: Order[];
  stats: StaffStats | null;
  live: boolean;
  pending: number;
  /** increments every time a brand-new order arrives (drives the "New order" nudge) */
  flash: number;
  refresh: () => Promise<void>;
  /** call from catch blocks: signs the user out when the session has expired */
  guard: (e: unknown) => void;
  logout: () => void;
}

const Ctx = createContext<Dash | null>(null);
export const useDash = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useDash outside DashProvider');
  return c;
};

function beep() {
  try {
    const ctx = new AudioContext();
    [880, 1175].forEach((f, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = f; o.type = 'triangle';
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.3, ctx.currentTime + i * 0.18 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.18 + 0.3);
      o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + i * 0.18); o.stop(ctx.currentTime + i * 0.18 + 0.35);
    });
  } catch {}
}

export function DashProvider({ auth, children }: { auth: Auth; children: ReactNode }) {
  const { token, user } = auth;
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<StaffStats | null>(null);
  const [live, setLive] = useState(false);
  const [flash, setFlash] = useState(0);
  const known = useRef<Set<string> | null>(null);
  const seqs = useRef<Record<string, number>>({});

  const logout = useCallback(() => {
    api('/auth/logout', { method: 'POST', body: {}, token }).catch(() => {});
    setAuth(null);
  }, [token]);
  const guard = useCallback((e: unknown) => { if (e instanceof ApiError && (e.status === 401)) setAuth(null); }, []);

  const refresh = useCallback(async () => {
    try {
      const r = await api<{ orders: Order[]; stats: StaffStats }>('/staff/orders', { token });
      setOrders(r.orders); setStats(r.stats);
      known.current = known.current ?? new Set(r.orders.map((o) => o.id));
      for (const o of r.orders) if (seqs.current[o.id] === undefined) seqs.current[o.id] = o.alertSeq || 0;
    } catch (e) { guard(e); }
  }, [token, guard]);

  useEffect(() => {
    refresh();
    // The live stream can't send headers, so it uses a short-lived ticket instead of the session token.
    let stop = () => {}; let closed = false; let timer: ReturnType<typeof setTimeout> | undefined;
    const handlers = {
      order: (o: Order) => {
        setOrders((prev) => [o, ...prev.filter((x) => x.id !== o.id)].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)));
        if (known.current && !known.current.has(o.id)) { known.current.add(o.id); beep(); setFlash((f) => f + 1); }
        // a customer added / changed food on an open order
        else if ((o.alertSeq || 0) > (seqs.current[o.id] ?? 0)) { beep(); setFlash((f) => f + 1); }
        seqs.current[o.id] = o.alertSeq || 0;
        api<{ orders: Order[]; stats: StaffStats }>('/staff/orders', { token }).then((r) => setStats(r.stats)).catch(() => {});
      },
      refresh,
    };
    const connect = async () => {
      if (closed) return;
      try {
        const { ticket } = await api<{ ticket: string }>('/auth/stream-ticket', { method: 'POST', body: {}, token });
        if (closed) return;
        stop = listen(`/staff/stream?ticket=${encodeURIComponent(ticket)}`, handlers, (open) => {
          setLive(open);
          if (!open) { stop(); timer = setTimeout(connect, 3000); }   // ticket is single-purpose: fetch a new one
        });
      } catch (e) { guard(e); timer = setTimeout(connect, 5000); }
    };
    connect();
    const poll = setInterval(refresh, 20_000);
    return () => { closed = true; stop(); clearTimeout(timer); clearInterval(poll); };
  }, [token, refresh, guard]);

  const value = useMemo<Dash>(() => ({
    token, user, isAdmin: user.role === 'admin', orders, stats, live, flash, refresh, guard, logout,
    pending: orders.filter((o) => o.status === 'pending' || (o.additionsPending ?? 0) > 0).length,
  }), [token, user, orders, stats, live, flash, refresh, guard, logout]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
