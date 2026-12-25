'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';
import { PiMegaphoneSimpleBold } from 'react-icons/pi';
import { useCafe } from '@/lib/cafe';

const bare = (p: string) => p.startsWith('/dashboard') || p.startsWith('/login') || p.startsWith('/staff') || p.startsWith('/t/');

/** Slim announcement banner above the navbar. Admin edits the text in Dashboard → Settings. */
export function Announcement() {
  const path = usePathname();
  const { cfg } = useCafe();
  const text = cfg?.banner ?? null;
  const [hidden, setHidden] = useState(true);

  // dismissed per browser session, and re-shown when the message changes
  useEffect(() => { setHidden(!text || sessionStorage.getItem('gl-banner') === text); }, [text]);
  if (hidden || !text || bare(path)) return null;
  return (
    <div className="no-print relative bg-coffee-400 text-coffee-950" role="status">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 px-10 py-2 text-center text-sm font-semibold">
        <PiMegaphoneSimpleBold className="size-4 shrink-0" />
        <span>{text}</span>
        <Link href="/order-ahead" className="ml-1 hidden underline underline-offset-2 sm:inline">Reserve a table</Link>
      </div>
      <button onClick={() => { sessionStorage.setItem('gl-banner', text); setHidden(true); }} className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full hover:bg-black/10" aria-label="Dismiss announcement"><X className="size-4" /></button>
    </div>
  );
}
