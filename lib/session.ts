'use client';

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
};

export interface MyOrder { id: string; code: string; at: string; type: 'dine-in' | 'preorder'; table: string }

export const ORDERS_EVENT = 'gl-orders-change';
export const getMyOrders = () => read<MyOrder[]>('gl-orders', []);
export function rememberOrder(o: MyOrder) {
  write('gl-orders', [o, ...getMyOrders().filter((x) => x.id !== o.id)].slice(0, 30));
  window.dispatchEvent(new Event(ORDERS_EVENT));
}
export function forgetOrder(id: string) {
  write('gl-orders', getMyOrders().filter((x) => x.id !== id));
  window.dispatchEvent(new Event(ORDERS_EVENT));
}

export const getCustomer = () => read<{ name: string; phone: string }>('gl-customer', { name: '', phone: '' });
export const saveCustomer = (c: { name: string; phone: string }) => write('gl-customer', c);

/* ------------------------------------------------------------ staff / admin sign-in */

export interface AuthUser { id: string; username: string; name: string; role: 'admin' | 'staff'; mustChange?: boolean }
export interface Auth { token: string; user: AuthUser }

const AUTH_EVENT = 'gl-auth-change';

export function getAuth(): Auth | null {
  if (typeof window === 'undefined') return null;
  return read<Auth | null>('gl-auth', null);
}
export function setAuth(a: Auth | null) {
  if (a) write('gl-auth', a); else { try { localStorage.removeItem('gl-auth'); } catch {} }
  window.dispatchEvent(new Event(AUTH_EVENT));
}
export const getStaffToken = () => getAuth()?.token ?? null;
export const onAuthChange = (fn: () => void) => {
  window.addEventListener(AUTH_EVENT, fn);
  window.addEventListener('storage', fn);
  return () => { window.removeEventListener(AUTH_EVENT, fn); window.removeEventListener('storage', fn); };
};
