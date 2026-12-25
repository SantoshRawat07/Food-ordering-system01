'use client';

import { PasswordInput } from '@/components/ui/PasswordInput';
import { useFeedback } from '@/lib/feedback';
import { useCallback, useEffect, useState } from 'react';
import { KeyRound, Loader2, Pencil, Plus, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { api } from '@/lib/api';
import { fmtDay } from '@/lib/format';
import { useDash } from '@/components/dashboard/DashContext';
import { Field, Modal, PageHead, Switch } from '@/components/dashboard/ui';
import { ErrorBox } from '@/components/ui';

interface User { id: string; username: string; name: string; role: 'admin' | 'staff'; active: boolean; createdAt: string }

export default function Team() {
  const { confirm, toast } = useFeedback();
  const { token, guard, user: me } = useDash();
  const [users, setUsers] = useState<User[] | null>(null);
  const [edit, setEdit] = useState<User | 'new' | null>(null);

  const load = useCallback(() => api<{ users: User[] }>('/admin/users', { token }).then((r) => setUsers(r.users)).catch(guard), [token, guard]);
  useEffect(() => { load(); }, [load]);

  const fail = (e: unknown) => { guard(e); toast((e as Error).message, 'error'); };
  const toggle = (u: User) => api(`/admin/users/${u.id}`, { method: 'PUT', body: { active: !u.active }, token }).then(load).catch(fail);
  const remove = async (u: User) => {
    if (!(await confirm({ message: `Delete the account “${u.username}”?` }))) return;
    api(`/admin/users/${u.id}`, { method: 'DELETE', token }).then(() => { load(); toast(`Account “${u.username}” deleted`); }).catch(fail);
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHead title="Team & access" subtitle="Admins see everything. Staff run orders, tables and the gallery.">
        <button className="btn-primary" onClick={() => setEdit('new')}><Plus className="size-4" />Add account</button>
      </PageHead>
      <p className="mb-3 flex gap-2 rounded-2xl bg-coffee-50 px-4 py-3 text-sm text-coffee-900"><KeyRound className="mt-0.5 size-4 shrink-0 text-coffee-600" /><span>Passwords are stored encrypted, so nobody (not even an admin) can read an existing one. To help someone who forgot theirs, press <b>Edit</b> and use <b>Generate</b>: you can show and copy the new password to give them, and they must choose their own at next sign-in.</span></p>
      <div className="card overflow-hidden">
        <ul className="divide-y divide-coffee-50">
          {(users ?? []).map((u) => (
            <li key={u.id} className="flex items-center gap-3 px-4 py-3">
              <span className={`grid size-11 shrink-0 place-items-center rounded-full text-sm font-extrabold uppercase ${u.active ? 'bg-coffee-700 text-white' : 'bg-stone-200 text-stone-500'}`}>{u.name.slice(0, 1)}</span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold leading-tight">{u.name}{u.id === me.id && <span className="rounded-full bg-coffee-100 px-2 py-0.5 text-[10px] font-bold text-coffee-800">You</span>}</p>
                <p className="text-xs text-stone-500">@{u.username} · added {fmtDay(u.createdAt)}</p>
              </div>
              <span className={`hidden items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold sm:inline-flex ${u.role === 'admin' ? 'bg-amber-100 text-amber-800' : 'bg-sky-100 text-sky-800'}`}>{u.role === 'admin' ? <ShieldCheck className="size-3.5" /> : <UserRound className="size-3.5" />}{u.role}</span>
              <Switch checked={u.active} onChange={() => toggle(u)} label={`${u.username} active`} />
              <button className="grid size-9 place-items-center rounded-lg text-coffee-700 hover:bg-coffee-50" onClick={() => setEdit(u)} aria-label={`Edit ${u.username}`}><Pencil className="size-4" /></button>
              <button className="grid size-9 place-items-center rounded-lg bg-red-50 text-red-600 hover:bg-red-100 disabled:opacity-30" disabled={u.id === me.id} onClick={() => remove(u)} aria-label={`Delete ${u.username}`}><Trash2 className="size-4" /></button>
            </li>
          ))}
          {!users && <li className="py-14 text-center text-stone-500">Loading…</li>}
        </ul>
      </div>
      {edit && <UserForm user={edit === 'new' ? null : edit} token={token} guard={guard} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </div>
  );
}

function UserForm({ user, token, guard, onClose, onSaved }: { user: User | null; token: string; guard: (e: unknown) => void; onClose: () => void; onSaved: () => void }) {
  const [username, setUsername] = useState(user?.username ?? '');
  const [name, setName] = useState(user?.name ?? '');
  const [role, setRole] = useState<User['role']>(user?.role ?? 'staff');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(null);
    try {
      if (user) await api(`/admin/users/${user.id}`, { method: 'PUT', body: { name, role, ...(password ? { password } : {}) }, token });
      else await api('/admin/users', { body: { username, name, role, password }, token });
      onSaved();
    } catch (err) { guard(err); setError((err as Error).message); setBusy(false); }
  }

  return (
    <Modal title={user ? `Edit @${user.username}` : 'New account'} onClose={onClose}>
      <form onSubmit={save} className="grid gap-3.5">
        {!user && <Field label="Username" hint="3–24 letters, numbers, dot, dash or underscore"><input className="input" required autoCapitalize="none" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="rita" /></Field>}
        <Field label="Display name"><input className="input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Rita Sharma" /></Field>
        <Field label="Role">
          <div className="grid grid-cols-2 gap-2 text-sm font-semibold">
            {(['staff', 'admin'] as const).map((r) => (
              <button type="button" key={r} onClick={() => setRole(r)} aria-pressed={role === r} className={`rounded-xl border-2 px-3 py-2.5 text-left capitalize transition ${role === r ? 'border-coffee-600 bg-coffee-50' : 'border-coffee-100'}`}>
                {r}<span className="block text-[11px] font-normal normal-case text-stone-500">{r === 'admin' ? 'Full access + analytics' : 'Orders, tables, gallery'}</span>
              </button>
            ))}
          </div>
        </Field>
        <Field label={user ? 'New password (leave empty to keep)' : 'Password'} hint="At least 8 characters. Use Generate for a strong one — you can show it and copy it to give to them. They choose their own at first sign-in.">
          <PasswordInput value={password} onChange={setPassword} required={!user} minLength={8} generate />
        </Field>
        {error && <ErrorBox>{error}</ErrorBox>}
        <div className="flex gap-2">
          <button type="button" className="btn-outline flex-1" onClick={onClose}>Cancel</button>
          <button className="btn-primary flex-1" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />}{user ? 'Save' : 'Create account'}</button>
        </div>
      </form>
    </Modal>
  );
}
