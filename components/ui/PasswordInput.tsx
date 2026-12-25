'use client';

import { useState } from 'react';
import { Check, Copy, Eye, EyeOff, KeyRound, Wand2 } from 'lucide-react';

/** A strong, easy-to-read password (no look-alike characters), made with the browser's secure random generator. */
export function generatePassword(length = 14) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%';
  const buf = new Uint32Array(length);
  crypto.getRandomValues(buf);
  return Array.from(buf, (n) => chars[n % chars.length]).join('');
}

export function PasswordInput({ value, onChange, autoComplete = 'new-password', required, minLength, maxLength = 128, autoFocus, generate, placeholder }: {
  value: string; onChange: (v: string) => void; autoComplete?: string; required?: boolean; minLength?: number; maxLength?: number; autoFocus?: boolean;
  /** shows a "Generate" button that fills in a strong password (and reveals it so it can be passed on) */
  generate?: boolean; placeholder?: string;
}) {
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState(false);
  const copy = async () => { try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} };
  return (
    <div className="flex gap-2">
      <div className="relative min-w-0 flex-1">
        <KeyRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-coffee-600/60" />
        <input
          className="input !pl-9 !pr-20" type={show ? 'text' : 'password'} autoComplete={autoComplete} required={required} minLength={minLength}
          maxLength={maxLength} autoFocus={autoFocus} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} spellCheck={false}
        />
        <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 gap-0.5">
          {generate && value && <button type="button" onClick={copy} className="grid size-8 place-items-center rounded-lg text-stone-500 hover:bg-coffee-50" aria-label="Copy password">{copied ? <Check className="size-4 text-green-600" /> : <Copy className="size-4" />}</button>}
          <button type="button" onClick={() => setShow((s) => !s)} className="grid size-8 place-items-center rounded-lg text-stone-500 hover:bg-coffee-50" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show}>{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
        </div>
      </div>
      {generate && <button type="button" className="btn-outline shrink-0 !px-3" onClick={() => { onChange(generatePassword()); setShow(true); }}><Wand2 className="size-4" /><span className="hidden sm:inline">Generate</span></button>}
    </div>
  );
}
