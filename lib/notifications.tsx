'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api } from './api';
import { ORDERS_EVENT, getMyOrders } from './session';
import { isActive, payDue, statusMessage } from './orderStatus';
import type { Order } from './types';

export interface Notif { id: string; orderId: string; code: string; title: string; body: string; at: string; read: boolean }
interface Ctx {
  items: Notif[]; unread: number; toast: Notif | null;
  permission: NotificationPermission | 'unsupported';
  activeCount: number; active: (Pick<Order, 'id' | 'code' | 'status' | 'type'> & { due?: boolean })[];
  markAllRead: () => void; clear: () => void; enable: () => Promise<void>; dismissToast: () => void;
}

const NotifCtx = createContext<Ctx | null>(null);
export const useNotifs = () => { const c = useContext(NotifCtx); if (!c) throw new Error('useNotifs outside NotifProvider'); return c; };

const load = <T,>(k: string, f: T): T => { try { const r = localStorage.getItem(k); return r ? (JSON.parse(r) as T) : f; } catch { return f; } };
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

function chime() {
  try {
    const ctx = new AudioContext();
    [660, 880, 1100].forEach((f, i) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = f; g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.15);
      g.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + i * 0.15 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.15 + 0.3);
      o.connect(g).connect(ctx.destination); o.start(ctx.currentTime + i * 0.15); o.stop(ctx.currentTime + i * 0.15 + 0.35);
    });
    navigator.vibrate?.([200, 100, 200]);
  } catch {}
}

/** Watches this customer's own orders (remembered on this device) and turns status changes into notifications. */
export function NotifProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Notif[]>([]);
  const [toast, setToast] = useState<Notif | null>(null);
  const [active, setActive] = useState<Ctx['active']>([]);
  const [permission, setPermission] = useState<Ctx['permission']>('unsupported');
  const known = useRef<Record<string, string>>({});
  const adds = useRef<Record<string, string>>({});
  const due = useRef<Record<string, boolean>>({});
  const itemsRef = useRef<Notif[]>([]);
  itemsRef.current = items;

  useEffect(() => {
    setItems(load<Notif[]>('gl-notifs', []));
    known.current = load<Record<string, string>>('gl-order-status', {});
    adds.current = load<Record<string, string>>('gl-order-adds', {});
    due.current = load<Record<string, boolean>>('gl-pay-due', {});
    setPermission(typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
  }, []);

  const push = useCallback((o: Order) => {
    const m = statusMessage(o);
    if (!m) return;
    const n: Notif = { id: `${o.id}:${o.status}`, orderId: o.id, code: o.code, ...m, at: new Date().toISOString(), read: false };
    if (itemsRef.current.some((x) => x.id === n.id)) return;
    const next = [n, ...itemsRef.current].slice(0, 40);
    setItems(next); save('gl-notifs', next);
    setToast(n); setTimeout(() => setToast((t) => (t?.id === n.id ? null : t)), 9000);
    if (o.status === 'ready') chime(); else navigator.vibrate?.(120);
    try { if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification(m.title, { body: m.body, tag: n.id }); } catch {}
  }, []);

  const pushCustom = useCallback((o: Order, key: string, title: string, body: string) => {
    const n: Notif = { id: `${o.id}:${key}`, orderId: o.id, code: o.code, title, body, at: new Date().toISOString(), read: false };
    if (itemsRef.current.some((x) => x.id === n.id)) return;
    const next = [n, ...itemsRef.current].slice(0, 40);
    setItems(next); save('gl-notifs', next);
    setToast(n); setTimeout(() => setToast((t) => (t?.id === n.id ? null : t)), 9000);
    navigator.vibrate?.(120);
    try { if (typeof Notification !== 'undefined' && Notification.permission === 'granted') new Notification(title, { body, tag: n.id }); } catch {}
  }, []);

  const check = useCallback(async () => {
    const mine = getMyOrders();
    // orders we've never seen get a baseline (no notification); finished orders are only fetched once
    const toFetch = mine.filter((m) => !known.current[m.id] || isActive(known.current[m.id] as Order['status']) || due.current[m.id]).slice(0, 12);
    const results = await Promise.allSettled(toFetch.map((m) => api<Order>(`/orders/${m.id}`)));
    const live: Ctx['active'] = [];
    results.forEach((r, i) => {
      if (r.status !== 'fulfilled') return;
      const o = r.value; const prev = known.current[o.id];
      if (prev && prev !== o.status) push(o);
      // staff answered food the customer added later
      const ok = o.items.filter((l) => l.addStatus === 'approved').map((l) => l.name);
      const no = o.items.filter((l) => l.addStatus === 'rejected');
      const sig = `${ok.length}a${no.length}r`;
      if (adds.current[o.id] !== undefined && adds.current[o.id] !== sig) {
        const body = [ok.length ? `${ok.join(', ')} approved — being made` : '', no.length ? `${no.map((l) => l.name).join(', ')}: ${no[0].rejectReason || 'not on the menu today'}` : ''].filter(Boolean).join(' · ');
        pushCustom(o, `add:${sig}`, no.length && !ok.length ? 'Added food not available' : 'Added food update', `Order ${o.code}: ${body}`);
      }
      adds.current[o.id] = sig;
      known.current[o.id] = o.status;
      due.current[o.id] = payDue(o);
      if (isActive(o.status) || due.current[o.id]) live.push({ id: o.id, code: o.code, status: o.status, type: o.type, due: due.current[o.id] });
      void i;
    });
    for (const m of mine) { // keep banner entries for active orders we did not re-fetch
      const st = known.current[m.id];
      if (st && (isActive(st as Order['status']) || due.current[m.id]) && !live.some((l) => l.id === m.id)) live.push({ id: m.id, code: m.code, status: st as Order['status'], type: m.type, due: due.current[m.id] });
    }
    save('gl-order-status', known.current); save('gl-order-adds', adds.current); save('gl-pay-due', due.current);
    setActive(live);
  }, [push, pushCustom]);

  useEffect(() => {
    check();
    const t = setInterval(check, 8000);
    const onVis = () => { if (document.visibilityState === 'visible') check(); };
    window.addEventListener(ORDERS_EVENT, check); document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); window.removeEventListener(ORDERS_EVENT, check); document.removeEventListener('visibilitychange', onVis); };
  }, [check]);

  const value = useMemo<Ctx>(() => ({
    items, unread: items.filter((n) => !n.read).length, toast, permission, active, activeCount: active.length,
    markAllRead: () => { const n = itemsRef.current.map((x) => ({ ...x, read: true })); setItems(n); save('gl-notifs', n); },
    clear: () => { setItems([]); save('gl-notifs', []); },
    dismissToast: () => setToast(null),
    enable: async () => { if (typeof Notification === 'undefined') return; setPermission(await Notification.requestPermission()); },
  }), [items, toast, permission, active]);

  return <NotifCtx.Provider value={value}>{children}</NotifCtx.Provider>;
}
