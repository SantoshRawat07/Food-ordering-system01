'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, X, XCircle } from 'lucide-react';

interface ConfirmOpts { title?: string; message?: string; confirmLabel?: string; cancelLabel?: string; danger?: boolean }
type ToastKind = 'success' | 'error' | 'info';
interface ToastItem { id: number; kind: ToastKind; text: string }
interface Ctx {
  confirm: (o: ConfirmOpts | string) => Promise<boolean>;
  toast: (text: string, kind?: ToastKind) => void;
  /** Ask "are you sure?", run the action, then show a success (or error) toast. */
  confirmAction: (o: ConfirmOpts | string, action: () => Promise<unknown>, successText: string) => Promise<boolean>;
}
const FeedbackCtx = createContext<Ctx | null>(null);
export const useFeedback = () => {
  const c = useContext(FeedbackCtx);
  if (!c) throw new Error('useFeedback outside FeedbackProvider');
  return c;
};

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [dlg, setDlg] = useState<(ConfirmOpts & { busy?: boolean }) | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const seq = useRef(0);
  const cancelRef = useRef<HTMLButtonElement>(null);

  const toast = useCallback((text: string, kind: ToastKind = 'success') => {
    const id = ++seq.current;
    setToasts((t) => [...t.slice(-3), { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3500);
  }, []);

  const confirm = useCallback((o: ConfirmOpts | string) => new Promise<boolean>((res) => {
    resolver.current?.(false);
    resolver.current = res;
    setDlg(typeof o === 'string' ? { message: o } : o);
  }), []);

  const close = (v: boolean) => { resolver.current?.(v); resolver.current = null; setDlg(null); };

  const confirmAction = useCallback(async (o: ConfirmOpts | string, action: () => Promise<unknown>, successText: string) => {
    if (!(await confirm(o))) return false;
    try { await action(); toast(successText, 'success'); return true; }
    catch (e) { toast((e as Error).message || 'Something went wrong', 'error'); return false; }
  }, [confirm, toast]);

  useEffect(() => {
    if (!dlg) return;
    cancelRef.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(false); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [dlg]);

  return (
    <FeedbackCtx.Provider value={{ confirm, toast, confirmAction }}>
      {children}
      {dlg && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-black/50 p-4 backdrop-blur-sm" onClick={() => close(false)}>
          <div role="alertdialog" aria-modal="true" aria-labelledby="fb-title" className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <span className={`mb-3 grid size-12 place-items-center rounded-full ${dlg.danger === false ? 'bg-coffee-100 text-coffee-700' : 'bg-red-100 text-red-600'}`}><AlertTriangle className="size-6" /></span>
            <h2 id="fb-title" className="font-display text-xl text-coffee-900">{dlg.title ?? 'Do you really want to delete it?'}</h2>
            {dlg.message && <p className="mt-1.5 text-sm text-stone-600">{dlg.message}</p>}
            <div className="mt-5 flex gap-2">
              <button ref={cancelRef} className="btn-outline flex-1" onClick={() => close(false)}>{dlg.cancelLabel ?? 'Cancel'}</button>
              <button className={`btn flex-1 text-white ${dlg.danger === false ? 'bg-coffee-700 hover:bg-coffee-800' : 'bg-red-600 hover:bg-red-700'}`} onClick={() => close(true)}>{dlg.confirmLabel ?? 'Yes, delete'}</button>
            </div>
          </div>
        </div>
      )}
      <div className="pointer-events-none fixed inset-x-0 top-4 z-[110] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} role="status" className={`pointer-events-auto flex max-w-sm items-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-xl ${t.kind === 'error' ? 'bg-red-600' : t.kind === 'info' ? 'bg-stone-800' : 'bg-coffee-800'}`}>
            {t.kind === 'error' ? <XCircle className="size-5 shrink-0" /> : <CheckCircle2 className="size-5 shrink-0" />}
            <span className="flex-1">{t.text}</span>
            <button onClick={() => setToasts((x) => x.filter((i) => i.id !== t.id))} aria-label="Dismiss" className="opacity-70 hover:opacity-100"><X className="size-4" /></button>
          </div>
        ))}
      </div>
    </FeedbackCtx.Provider>
  );
}
