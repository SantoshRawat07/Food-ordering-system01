'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Eye, EyeOff, Loader2, LogIn, ShieldCheck, TriangleAlert, UserRound } from 'lucide-react';
import { PiCoffeeBold, PiLockKeyBold, PiPulseBold, PiSquaresFourBold } from 'react-icons/pi';
import { api } from '@/lib/api';
import { getAuth, setAuth, type Auth } from '@/lib/session';
import { useCafe } from '@/lib/cafe';
import { ErrorBox } from '@/components/ui';

type Role = 'staff' | 'admin';
const MOSAIC = ['cappuccino', 'croissant', 'tiramisu', 'masala-chai', 'pancakes', 'iced-latte'];
const PERKS = [
  { icon: PiPulseBold, text: 'Live orders with a sound alert' },
  { icon: PiSquaresFourBold, text: 'Menu, tables and team in one place' },
  { icon: PiLockKeyBold, text: 'Encrypted passwords, auto sign-out after 12 h' },
];

export default function Login() {
  const router = useRouter();
  const { cfg } = useCafe();
  const [role, setRole] = useState<Role>('staff');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (getAuth()) router.replace('/dashboard'); }, [router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(null);
    try {
      const auth = await api<Auth>('/auth/login', { body: { username: username.trim(), password } });
      if (role === 'admin' && auth.user.role !== 'admin') {
        api('/auth/logout', { method: 'POST', body: {}, token: auth.token }).catch(() => {});
        throw new Error('This account is not an admin. Use the Staff tab.');
      }
      setAuth(auth);
      router.replace('/dashboard');
    } catch (err) { setError((err as Error).message); setBusy(false); }
  }

  const tabs: { id: Role; label: string; icon: typeof UserRound }[] = [
    { id: 'staff', label: 'Staff', icon: UserRound },
    { id: 'admin', label: 'Admin', icon: ShieldCheck },
  ];

  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      {/* brand panel */}
      <aside className="relative hidden overflow-hidden bg-coffee-950 p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 grid grid-cols-3 gap-3 p-3 opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" aria-hidden>
          {MOSAIC.map((m, i) => (
            <motion.div key={m} className={`overflow-hidden rounded-3xl ${i % 2 ? 'mt-10' : ''}`}
              initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 * i, duration: 0.7 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/assets/menu/${m}.jpg`} alt="" className="aspect-[3/4] size-full object-cover" />
            </motion.div>
          ))}
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-coffee-950 via-coffee-950/70 to-coffee-950/30" />
        <Link href="/" className="relative flex items-center gap-2 font-bold"><span className="grid size-10 place-items-center rounded-xl bg-coffee-600"><PiCoffeeBold className="size-5" /></span>{cfg?.name ?? 'Greenleaf Café'}</Link>
        <div className="relative">
          <motion.h2 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="text-4xl font-extrabold leading-tight tracking-tight">Run the café<br />from one place.</motion.h2>
          <ul className="mt-6 space-y-3">
            {PERKS.map((p, i) => (
              <motion.li key={p.text} initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.45 + i * 0.1 }} className="flex items-center gap-3 text-sm text-coffee-100">
                <span className="grid size-8 place-items-center rounded-lg bg-white/10"><p.icon className="size-[18px]" /></span>{p.text}
              </motion.li>
            ))}
          </ul>
        </div>
      </aside>

      <main className="relative grid place-items-center bg-paper px-4 py-10">
        <motion.form onSubmit={submit} className="w-full max-w-sm" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
          <Link href="/" className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-coffee-700 hover:underline"><ArrowLeft className="size-4" />Back to the café</Link>
          <span className="grid size-12 place-items-center rounded-2xl bg-coffee-700 text-white shadow-soft"><LogIn className="size-6" /></span>
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight">Welcome back</h1>
          <p className="mt-1 text-sm text-stone-500">Sign in to the café dashboard.</p>

          <div className="relative mt-5 grid grid-cols-2 rounded-2xl bg-coffee-100 p-1 text-sm font-semibold" role="tablist" aria-label="Sign in as">
            {tabs.map(({ id, label, icon: Icon }) => (
              <button key={id} type="button" role="tab" aria-selected={role === id} onClick={() => { setRole(id); setError(null); }}
                className={`relative z-10 flex items-center justify-center gap-2 rounded-xl py-2.5 transition-colors ${role === id ? 'text-coffee-800' : 'text-coffee-800/60'}`}>
                {role === id && <motion.span layoutId="role-pill" className="absolute inset-0 -z-10 rounded-xl bg-white shadow" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
                <Icon className="size-4" />{label}
              </button>
            ))}
          </div>

          <label className="mt-5 block">
            <span className="label">Username</span>
            <input className="input" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={40} value={username} onChange={(e) => setUsername(e.target.value)} placeholder={role === 'admin' ? 'e.g. admin' : 'e.g. staff'} required autoFocus />
          </label>
          <label className="mt-3 block">
            <span className="label">Password</span>
            <div className="relative">
              <input className="input !pr-11" type={show ? 'text' : 'password'} autoComplete="current-password" maxLength={200} value={password}
                onChange={(e) => setPassword(e.target.value)} onKeyUp={(e) => setCaps(e.getModifierState('CapsLock'))} placeholder="••••••••" required />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-stone-500 hover:bg-coffee-50" aria-label={show ? 'Hide password' : 'Show password'}>
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {caps && <span className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-amber-700"><TriangleAlert className="size-3.5" />Caps Lock is on</span>}
          </label>

          <AnimatePresence>
            {error && <motion.div key="err" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-4 overflow-hidden" role="alert"><ErrorBox>{error}</ErrorBox></motion.div>}
          </AnimatePresence>

          <button className="btn-primary btn-lg mt-5 w-full" disabled={busy || !username || !password}>
            {busy ? <Loader2 className="size-5 animate-spin" /> : <LogIn className="size-5" />}Sign in as {role}
          </button>

          <div className="mt-6 rounded-2xl border border-coffee-100 bg-white p-3.5 text-xs text-stone-600">
            <p className="font-semibold text-coffee-900">Need an account?</p>
            <p className="mt-1">Accounts are created by the café admin (Dashboard → Team &amp; access). Forgot your password? Ask your admin to reset it.</p>
          </div>
          <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-stone-400"><PiLockKeyBold className="size-3.5" />Five wrong attempts pause sign-in for 15 minutes.</p>
        </motion.form>
      </main>
    </div>
  );
}
