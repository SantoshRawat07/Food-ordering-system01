'use client';

/** The live API. Production builds use it unless NEXT_PUBLIC_API_URL is set; `npm run dev` still uses port 4000. */
const LIVE_API = 'https://greenleaf-api-ge8v.onrender.com';

export function apiBase(): string {
  if (process.env.NEXT_PUBLIC_API_URL) return process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, '');
  if (process.env.NODE_ENV === 'production') return LIVE_API;
  if (typeof window !== 'undefined') return `${window.location.protocol}//${window.location.hostname}:4000`;
  return 'http://localhost:4000';
}

/** Absolute URL for a file the API serves (e.g. /uploads/abc.jpg). */
export const assetUrl = (path: string) => (/^https?:/.test(path) ? path : apiBase() + path);

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(path: string, opts: { method?: string; body?: unknown; token?: string | null } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(apiBase() + '/api' + path, {
      method: opts.method || (opts.body ? 'POST' : 'GET'),
      headers: {
        ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
        ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the café server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || `Request failed (${res.status})`);
  return data as T;
}

/** Subscribe to a server-sent-events stream. Returns an unsubscribe function. */
export function listen(path: string, handlers: Record<string, (data: any) => void>, onState?: (open: boolean) => void): () => void {
  const es = new EventSource(apiBase() + '/api' + path);
  es.onopen = () => onState?.(true);
  es.onerror = () => onState?.(false);
  for (const [event, fn] of Object.entries(handlers)) {
    es.addEventListener(event, (e) => {
      try { fn(JSON.parse((e as MessageEvent).data)); } catch {}
    });
  }
  return () => es.close();
}

/** Upload raw image bytes (staff/admin only). Returns the server's JSON answer. */
export async function uploadImage<T>(path: string, blob: Blob, token: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(apiBase() + '/api' + path, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': blob.type || 'image/jpeg' }, body: blob,
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the café server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || `Upload failed (${res.status})`);
  return data as T;
}

export const uploadGalleryImage = (blob: Blob, meta: { kind: 'photo' | 'panorama'; title?: string; view?: ViewKey }, token: string) =>
  uploadImage<GalleryItem>(`/staff/gallery?kind=${meta.kind}&title=${encodeURIComponent(meta.title ?? '')}${meta.view ? `&view=${meta.view}` : ''}`, blob, token);

export const MAX_PER_VIEW = 3;
export type ViewKey = 'outer' | 'counter' | 'inside' | 'down' | 'top' | 'garden';
/** In tour order: street → counter → seating areas → floors. */
export const VIEW_SLOTS: { key: ViewKey; label: string; hint: string; blurb: string }[] = [
  { key: 'outer', label: 'Outside the café', hint: 'The front of the café, from the street', blurb: 'Your first look at us — find the entrance and the street-side tables.' },
  { key: 'counter', label: 'Counter', hint: 'Where guests order and pick up', blurb: 'Where the coffee is made. Pick up your order here, or just say hello.' },
  { key: 'inside', label: 'Inside seating', hint: 'The main indoor seating area', blurb: 'Our main seating area — cosy, warm and great for catching up.' },
  { key: 'down', label: 'Ground-floor seating', hint: 'Seating on the ground / down floor', blurb: 'Easy-access seating close to the counter and the door.' },
  { key: 'top', label: 'Top-floor seating', hint: 'Upstairs seating', blurb: 'Quieter, with a view — the upstairs corner for slow afternoons.' },
  { key: 'garden', label: 'Garden seating', hint: 'Outdoor / garden seating', blurb: 'Fresh air and greenery for a relaxed meal outside.' },
];
export interface GalleryItem { id: string; kind: 'photo' | 'panorama'; view?: ViewKey | null; title: string; url: string; at: string }

/** Menu photos are either static files of the website (/assets/…) or uploads served by the API (/uploads/…). */
export const imageSrc = (path: string) => (path.startsWith('/uploads/') ? assetUrl(path) : path);
