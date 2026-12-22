'use client';

import { useState } from 'react';
import { KeyRound, Loader2, ShieldAlert } from 'lucide-react';
import { api } from '@/lib/api';
import { setAuth, type Auth } from '@/lib/session';
import { ErrorBox } from '@/components/ui';
import { Field, Modal } from './ui';

/** Strength hint: length + variety (a hint only — the server enforces the real rule). */
function strength(pw: string) {
  let n = 0;
  if (pw.length >= 8) n++;
  if (pw.length >= 12) n++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) n++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) n++;
  return n;
}

export function PasswordModal({ token, forced, onClose }: { token: string; forced?: boolean; onClose: () => void }) {
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const s = strength(next);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setError(null);
    if (next !== again) return setError('The two new passwords do not match.');
    setBusy(true);
    try {
      const auth = await api<Auth>('/auth/password', { body: { current: cur, next }, token });
      setAuth(auth);       // fresh session; every other device is signed out
      onClose();
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }

  return (
    <Modal title={forced ? 'Choose a new password' : 'Change password'} onClose={forced ? () => {} : onClose}>
      <form onSubmit={submit} className="space-y-4">
        {forced && (
          <p className="flex gap-2 rounded-xl bg-amber-50 px-3 py-2.5 text-sm text-amber-900"><ShieldAlert className="mt-0.5 size-4 shrink-0" />This account is using a temporary or default password. Set your own before continuing.</p>
        )}
        <Field label="Current password"><input className="input" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} required autoFocus /></Field>
        <Field label="New password" hint="At least 8 characters — a longer phrase is better.">
          <input className="input" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} />
          <span className="mt-2 flex gap-1" aria-hidden>{[0, 1, 2, 3].map((i) => <span key={i} className={`h-1 flex-1 rounded-full ${i < s ? (s < 2 ? 'bg-red-400' : s < 4 ? 'bg-amber-400' : 'bg-green-500') : 'bg-stone-200'}`} />)}</span>
        </Field>
        <Field label="Repeat new password"><input className="input" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} required /></Field>
        {error && <ErrorBox>{error}</ErrorBox>}
        <button className="btn-primary btn-lg w-full" disabled={busy || next.length < 8}>
          {busy ? <Loader2 className="size-5 animate-spin" /> : <KeyRound className="size-5" />}Save password
        </button>
      </form>
    </Modal>
  );
}
