'use client';

import { useFeedback } from '@/lib/feedback';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EyeOff, ImagePlus, Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { api, imageSrc, uploadImage } from '@/lib/api';
import { useCafe } from '@/lib/cafe';
import { FoodIcon } from '@/lib/icons';
import { resizeImage } from '@/lib/image';
import type { Category, MenuItem } from '@/lib/types';
import { useDash } from '@/components/dashboard/DashContext';
import { Field, Modal, PageHead, Switch } from '@/components/dashboard/ui';
import { ErrorBox } from '@/components/ui';

interface Draft { name: string; category: string; price: string; prep: string; desc: string; icon: string; veg: boolean; popular: boolean; available: boolean }
const blank = (cat: string): Draft => ({ name: '', category: cat, price: '', prep: '5', desc: '', icon: 'utensils', veg: true, popular: false, available: true });

export default function MenuAdmin() {
  const { confirm, toast } = useFeedback();
  const { token, guard } = useDash();
  const { money } = useCafe();
  const [items, setItems] = useState<MenuItem[] | null>(null);
  const [cats, setCats] = useState<Category[]>([]);
  const [icons, setIcons] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [edit, setEdit] = useState<MenuItem | 'new' | null>(null);

  const load = useCallback(() => api<{ items: MenuItem[]; categories: Category[]; icons: string[] }>('/admin/menu', { token })
    .then((r) => { setItems(r.items); setCats(r.categories); setIcons(r.icons); }).catch(guard), [token, guard]);
  useEffect(() => { load(); }, [load]);

  const shown = useMemo(() => (items ?? []).filter((i) => (cat === 'all' || i.category === cat) && (!q || i.name.toLowerCase().includes(q.toLowerCase()))), [items, cat, q]);
  const catName = (id: string) => cats.find((c) => c.id === id)?.name ?? id;

  async function toggle(i: MenuItem) {
    try { await api(`/admin/menu/${i.id}`, { method: 'PUT', body: { available: !i.available }, token }); load(); } catch (e) { guard(e); toast((e as Error).message, 'error'); }
  }
  async function remove(i: MenuItem) {
    if (!(await confirm({ message: `Delete “${i.name}” from the menu? Past orders keep their record.` }))) return;
    try { await api(`/admin/menu/${i.id}`, { method: 'DELETE', token }); load(); toast(`“${i.name}” deleted`); } catch (e) { guard(e); toast((e as Error).message, 'error'); }
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHead title="Menu items" subtitle={items ? `${items.length} items · items without a photo stay hidden from guests` : undefined}>
        <button className="btn-primary" onClick={() => setEdit('new')}><Plus className="size-4" />Add item</button>
      </PageHead>

      <div className="mb-3 flex flex-wrap gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-coffee-700/60" />
          <input className="input !pl-9" placeholder="Search items…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search menu items" />
        </div>
        <select className="input !w-auto" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category">
          <option value="all">All categories</option>
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {!items ? <p className="py-16 text-center text-stone-500">Loading…</p> : (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-coffee-50">
            {shown.map((i) => {
              const live = i.available && i.image;
              return (
                <li key={i.id} className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
                  {i.image
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={imageSrc(i.image)} alt="" className="size-14 shrink-0 rounded-xl object-cover" />
                    : <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-coffee-100 text-coffee-500"><FoodIcon name={i.icon} className="size-6" /></span>}
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2 font-semibold leading-tight">{i.name}
                      {i.popular && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">Popular</span>}
                      {!i.image && <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700"><EyeOff className="size-3" />No photo — hidden</span>}
                    </p>
                    <p className="truncate text-xs text-stone-500">{catName(i.category)} · {i.prep} min · {i.veg ? 'Veg' : 'Non-veg'}</p>
                  </div>
                  <span className="hidden font-bold tabular-nums text-coffee-800 sm:block">{money(i.price)}</span>
                  <Switch checked={i.available} onChange={() => toggle(i)} label={`${i.name} available`} />
                  <span className={`hidden w-16 text-xs font-semibold md:block ${live ? 'text-green-700' : 'text-stone-400'}`}>{live ? 'On menu' : 'Hidden'}</span>
                  <button className="grid size-9 place-items-center rounded-lg text-coffee-700 hover:bg-coffee-50" onClick={() => setEdit(i)} aria-label={`Edit ${i.name}`}><Pencil className="size-4" /></button>
                  <button className="grid size-9 place-items-center rounded-lg bg-red-50 text-red-600 hover:bg-red-100" onClick={() => remove(i)} aria-label={`Delete ${i.name}`}><Trash2 className="size-4" /></button>
                </li>
              );
            })}
            {shown.length === 0 && <li className="py-14 text-center text-stone-500">No items found.</li>}
          </ul>
        </div>
      )}

      {edit && <ItemForm item={edit === 'new' ? null : edit} cats={cats} icons={icons} token={token} guard={guard} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
    </div>
  );
}

function ItemForm({ item, cats, icons, token, guard, onClose, onSaved }: {
  item: MenuItem | null; cats: Category[]; icons: string[]; token: string; guard: (e: unknown) => void; onClose: () => void; onSaved: () => void;
}) {
  const [d, setD] = useState<Draft>(item ? { name: item.name, category: item.category, price: String(item.price), prep: String(item.prep), desc: item.desc, icon: item.icon, veg: item.veg, popular: item.popular, available: item.available } : blank(cats[0]?.id ?? 'coffee'));
  const [file, setFile] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(item?.image ? imageSrc(item.image) : null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  async function pick(f: File | undefined) {
    if (!f) return;
    setError(null);
    try { const b = await resizeImage(f, 1000); setFile(b); setPreview(URL.createObjectURL(b)); } catch (e) { setError((e as Error).message); }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError(null);
    try {
      const body = { ...d, price: Number(d.price), prep: Number(d.prep) };
      const saved = item
        ? await api<MenuItem>(`/admin/menu/${item.id}`, { method: 'PUT', body, token })
        : await api<MenuItem>('/admin/menu', { body, token });
      if (file) await uploadImage(`/admin/menu/${saved.id}/image`, file, token);
      onSaved();
    } catch (err) { guard(err); setError((err as Error).message); setBusy(false); }
  }

  return (
    <Modal title={item ? `Edit ${item.name}` : 'Add a menu item'} onClose={onClose} wide>
      <form onSubmit={save} className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-[220px_1fr]">
        <div>
          <p className="label">Photo</p>
          <button type="button" onClick={() => fileRef.current?.click()} className="group relative grid aspect-square w-full place-items-center overflow-hidden rounded-2xl border-2 border-dashed border-coffee-200 bg-coffee-50 text-coffee-600 transition hover:border-coffee-400">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {preview ? <img src={preview} alt="" className="size-full object-cover" /> : <span className="text-center text-xs font-semibold"><ImagePlus className="mx-auto mb-1 size-7" />Add a photo</span>}
            {preview && <span className="absolute inset-x-0 bottom-0 bg-black/55 py-1.5 text-center text-xs font-semibold text-white opacity-0 transition group-hover:opacity-100">Change</span>}
          </button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          <p className="mt-2 text-[11px] text-stone-500">Guests only see items that have a photo.</p>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Name" className="sm:col-span-2"><input className="input" required maxLength={60} value={d.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Caramel Macchiato" /></Field>
          <Field label="Category"><select className="input" value={d.category} onChange={(e) => set('category', e.target.value)}>{cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
          <Field label="Price"><input className="input" type="number" min={0} step="1" required value={d.price} onChange={(e) => set('price', e.target.value)} placeholder="NRs" /></Field>
          <Field label="Prep time (min)"><input className="input" type="number" min={1} max={90} required value={d.prep} onChange={(e) => set('prep', e.target.value)} /></Field>
          <Field label="Fallback icon"><select className="input" value={d.icon} onChange={(e) => set('icon', e.target.value)}>{icons.map((i) => <option key={i} value={i}>{i}</option>)}</select></Field>
          <Field label="Description" className="sm:col-span-2"><input className="input" maxLength={140} value={d.desc} onChange={(e) => set('desc', e.target.value)} placeholder="One short line guests will read" /></Field>
          <div className="flex flex-wrap gap-x-6 gap-y-3 sm:col-span-2">
            {([['veg', 'Vegetarian'], ['popular', 'Popular'], ['available', 'Available']] as const).map(([k, l]) => (
              <span key={k} className="flex items-center gap-2 text-sm font-medium"><Switch checked={d[k]} onChange={(v) => set(k, v)} label={l} />{l}</span>
            ))}
          </div>
          {error && <div className="sm:col-span-2"><ErrorBox>{error}</ErrorBox></div>}
          <div className="flex gap-2 sm:col-span-2">
            <button type="button" className="btn-outline flex-1" onClick={onClose}>Cancel</button>
            <button className="btn-primary flex-1" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />}{item ? 'Save changes' : 'Add to menu'}</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
