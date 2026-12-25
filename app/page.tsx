'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, Box, CalendarClock, ChefHat, CreditCard, MessageSquareText, ScanLine, Wifi } from 'lucide-react';
import { PiArmchairBold, PiBowlSteamBold, PiCoffeeBold, PiCookieBold, PiLeafBold, PiMartiniBold, PiQrCodeBold, PiSparkleBold } from 'react-icons/pi';
import { api, assetUrl, imageSrc, type GalleryItem } from '@/lib/api';
import { useCafe } from '@/lib/cafe';
import { Reveal, rise, stagger } from '@/components/ui/motion';

const STEPS = [
  { icon: Wifi, title: 'Sit & connect', text: 'Grab any table and join the free Wi-Fi.' },
  { icon: ScanLine, title: 'Scan the QR', text: 'Your table number is attached to every order.' },
  { icon: ChefHat, title: 'We cook', text: 'Staff approve it and the kitchen gets going.' },
  { icon: MessageSquareText, title: 'Get a text', text: 'We message you the moment it’s ready.' },
  { icon: CreditCard, title: 'Pay & rate', text: 'Pay at the end once your food is ready, then leave a quick review.' },
];

const CAT_ICON: Record<string, typeof PiCoffeeBold> = { coffee: PiCoffeeBold, tea: PiLeafBold, cold: PiMartiniBold, breakfast: PiSparkleBold, snacks: PiCookieBold, mains: PiBowlSteamBold, desserts: PiCookieBold };

export default function Home() {
  const { cfg, menu, categories } = useCafe();
  const [qr, setQr] = useState<{ dataUrl: string; url: string } | null>(null);
  const [views, setViews] = useState<GalleryItem[]>([]);
  const [tables, setTables] = useState<number | null>(null);

  useEffect(() => {
    api<{ dataUrl: string; url: string }>('/qr/booking').then(setQr).catch(() => {});
    api<{ items: GalleryItem[] }>('/gallery').then((r) => setViews(r.items.filter((g, i, a) => g.view && a.findIndex((x) => x.view === g.view) === i))).catch(() => {});
    api<{ tables: unknown[] }>('/tables').then((r) => setTables(r.tables.length)).catch(() => {});
  }, []);

  const popular = useMemo(() => {
    const withImg = menu.filter((m) => m.image);
    const pop = withImg.filter((m) => m.popular);
    return [...pop, ...withImg.filter((m) => !m.popular)].slice(0, 12);
  }, [menu]);
  const heroDishes = useMemo(() => {
    const fallback = ['cappuccino', 'croissant', 'tiramisu'].map((m) => ({ id: m, name: m, image: '' as string, src: `/assets/menu/${m}.jpg` }));
    const real = popular.slice(0, 3).map((m) => ({ id: m.id, name: m.name, image: m.image!, src: imageSrc(m.image!) }));
    const slots = [
      { cls: 'left-[27%] top-0 size-[46%]', drift: 8, delay: 0.2 },
      { cls: 'right-0 top-[38%] size-[44%]', drift: -10, delay: 0.4 },
      { cls: 'bottom-0 left-[6%] size-[44%]', drift: 9, delay: 0.6 },
    ];
    return slots.map((sl, i) => { const d = real[i] ?? fallback[i]; return { key: String(d.id), src: d.src, name: d.name, ...sl }; });
  }, [popular]);
  const catPics = useMemo(() => categories.map((c) => ({ ...c, item: menu.find((m) => m.category === c.id && m.image), n: menu.filter((m) => m.category === c.id).length })).filter((c) => c.item), [categories, menu]);

  return (
    <div className="pb-4">
      {/* ───────────── hero */}
      <section className="relative overflow-hidden rounded-b-[2.5rem] bg-coffee-900 text-white md:rounded-b-[4rem]">
        <div className="pointer-events-none absolute -left-32 -top-24 size-[32rem] rounded-full bg-coffee-600/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 right-0 size-[36rem] rounded-full bg-coffee-400/20 blur-3xl" />
        <div className="relative mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] items-center gap-12 px-5 py-10 md:grid-cols-[1.05fr_1fr] md:gap-8 md:px-8 md:py-12 lg:gap-12 lg:py-24">
          <motion.div variants={stagger} initial="hidden" animate="show">
            <motion.span variants={rise} className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-sm backdrop-blur"><PiLeafBold className="size-4 text-coffee-300" />Fresh · Healthy · Order from your table</motion.span>
            <motion.h1 variants={rise} className="mt-6 text-4xl leading-[1.08] sm:text-5xl md:text-4xl lg:text-7xl">
              Eat well, <span className="text-coffee-300">feel great</span>, skip the queue.
            </motion.h1>
            <motion.p variants={rise} className="mt-6 max-w-lg text-lg text-white/80 md:text-base lg:text-lg">
              Welcome to {cfg?.name ?? 'Greenleaf Café'}. Scan the QR on your table or reserve ahead, pick your seat in 3D and walk in to a fresh plate.
            </motion.p>
            <motion.div variants={rise} className="mt-8 flex flex-wrap gap-3 md:mt-6">
              <Link href="/order-ahead" className="btn btn-lg w-full bg-white text-coffee-900 hover:bg-coffee-100 sm:w-auto"><CalendarClock className="size-5" />Order &amp; book a table<ArrowRight className="size-4" /></Link>
              <Link href="/menu" className="btn btn-lg w-full border-2 border-white/60 text-white hover:bg-white/10 sm:w-auto">See the menu</Link>
            </motion.div>
            <motion.dl variants={rise} className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-white/15 pt-6 md:mt-6 md:pt-4">
              {[[menu.length ? `${menu.length}+` : '50+', 'Menu items'], [tables ? String(tables) : '10', 'Tables in 3D'], ['~5 min', 'Typical prep']].map(([v, l]) => (
                <div key={l}><dd className="font-display text-3xl md:text-2xl lg:text-3xl">{v}</dd><dt className="text-sm text-white/70">{l}</dt></div>
              ))}
            </motion.dl>
          </motion.div>

          {/* masala bowls */}
          <motion.div initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7 }} className="relative mx-auto aspect-square w-full max-w-[22rem] sm:max-w-[30rem] md:max-w-[19rem] lg:max-w-[34rem]">
            <div className="absolute inset-[4%] rounded-full border-2 border-dashed border-white/25" />
            <div className="absolute inset-[16%] rounded-full bg-coffee-600/30" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/foodzero/leaf1.svg" alt="" aria-hidden className="pointer-events-none absolute -right-6 -top-6 w-28 rotate-[20deg] opacity-70 sm:w-36" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/foodzero/leaf2.svg" alt="" aria-hidden className="pointer-events-none absolute -bottom-4 -left-4 w-24 -rotate-[30deg] opacity-60 sm:w-32" />
            {heroDishes.map(({ key, src, name, cls, drift, delay }) => (
              <motion.div key={key} className={`absolute overflow-hidden rounded-full border-[6px] border-white/90 shadow-2xl ${cls}`}
                initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1, y: [0, drift, 0] }}
                transition={{ opacity: { delay }, scale: { delay, duration: 0.6 }, y: { duration: 6, repeat: Infinity, ease: 'easeInOut', delay } }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={name} className="size-full object-cover" />
              </motion.div>
            ))}
            <motion.span initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1 }} className="absolute left-0 top-[34%] flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-coffee-900 shadow-xl"><PiSparkleBold className="size-4 text-coffee-600" />Made fresh daily</motion.span>
            <motion.span initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2 }} className="absolute bottom-[10%] right-[4%] flex items-center gap-2 rounded-full bg-coffee-600 px-4 py-2 text-sm font-semibold text-white shadow-xl"><PiLeafBold className="size-4" />Ready in ~4 min</motion.span>
          </motion.div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-5 pt-10 md:px-8">
        {/* ───────────── three ways */}
        <Reveal className="relative z-10 mx-auto grid max-w-5xl gap-3 md:gap-2.5 md:grid-cols-3">
          {[
            { icon: ScanLine, title: 'I’m at the café', text: 'Scan the QR on your table — the menu opens with your table already chosen.', href: undefined, note: `Wi-Fi: ${cfg?.wifiSsid ?? 'Greenleaf-Guest'}` },
            { icon: CalendarClock, title: 'I’m on my way', text: 'Pick food, an arrival time and a table. We time the kitchen so it’s hot when you land.', href: '/order-ahead' },
            { icon: Box, title: 'Look around in 3D', text: 'Sit at any table virtually and see the window, garden or counter view first.', href: '/explore' },
          ].map((c) => {
            const body = (
              <>
                <span className="grid size-10 place-items-center rounded-2xl bg-coffee-100 md:size-9 text-coffee-700 transition group-hover:bg-coffee-600 group-hover:text-white"><c.icon className="size-5" /></span>
                <h2 className="mt-2 flex items-center gap-2 text-base font-bold md:text-sm">{c.title}{c.href && <ArrowRight className="size-4 transition group-hover:translate-x-1" />}</h2>
                <p className="mt-1 text-xs leading-relaxed text-stone-600 md:text-[11px]">{c.text}</p>
                {c.note && <p className="mt-3 inline-block rounded-full bg-coffee-50 px-2.5 py-1.5 text-xs text-coffee-800">{c.note}</p>}
              </>
            );
            return c.href
              ? <Link key={c.title} href={c.href} className="card group p-4 transition md:p-3 hover:-translate-y-1 hover:border-coffee-300 hover:shadow-lg">{body}</Link>
              : <div key={c.title} className="card group p-4 md:p-3">{body}</div>;
          })}
        </Reveal>

        {/* ───────────── favourites */}
        {popular.length > 0 && (
          <section className="mt-16">
            <Reveal className="flex items-end justify-between gap-3">
              <div>
                <p className="font-display text-xl text-coffee-600">Fan favourites</p>
                <h2 className="mt-1 text-3xl sm:text-4xl lg:text-6xl">What everyone’s ordering</h2>
              </div>
              <Link href="/menu" className="hidden items-center gap-1 text-sm font-semibold text-coffee-700 hover:underline sm:flex">Full menu<ArrowRight className="size-4" /></Link>
            </Reveal>
            <motion.ul variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }} className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
              {popular.map((m) => (
                <motion.li key={m.id} variants={rise}>
                  <Link href="/menu" className="card group block overflow-hidden transition hover:-translate-y-1 hover:shadow-lg">
                    <div className="relative aspect-square overflow-hidden bg-coffee-50">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={imageSrc(m.image!)} alt={m.name} loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-110" />
                      {m.popular && <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold text-coffee-800"><PiSparkleBold className="size-3 text-amber-500" />Popular</span>}
                    </div>
                    <div className="p-2.5 md:p-2">
                      <p className="truncate text-sm font-bold">{m.name}</p>
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-stone-500">{m.desc}</p>
                      <p className="mt-1.5 text-xs font-extrabold text-coffee-700">NRs {m.price.toLocaleString('en-IN')}</p>
                    </div>
                  </Link>
                </motion.li>
              ))}
            </motion.ul>
          </section>
        )}

        {/* ───────────── categories */}
        {catPics.length > 0 && (
          <section className="mt-16">
            <Reveal>
              <p className="font-display text-xl text-coffee-600">Browse</p>
              <h2 className="mt-1 text-3xl sm:text-4xl lg:text-6xl">Something for every mood</h2>
            </Reveal>
            <motion.ul variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }} className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 md:gap-2.5 lg:grid-cols-4 lg:gap-3">
              {catPics.map((c) => {
                const Icon = CAT_ICON[c.id] ?? PiCoffeeBold;
                return (
                  <motion.li key={c.id} variants={rise}>
                    <Link href="/menu" className="group relative block aspect-[4/3] overflow-hidden rounded-3xl md:aspect-[5/3]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={imageSrc(c.item!.image!)} alt="" loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-110" />
                      <div className="absolute inset-0 bg-gradient-to-t from-coffee-950/85 via-coffee-950/20 to-transparent" />
                      <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 p-3 text-white">
                        <span className="grid size-8 place-items-center rounded-xl bg-white/20 backdrop-blur"><Icon className="size-[18px]" /></span>
                        <span className="leading-tight"><b className="block text-sm">{c.name}</b><span className="text-[11px] text-coffee-100/80">{c.n} items</span></span>
                      </div>
                    </Link>
                  </motion.li>
                );
              })}
              <motion.li variants={rise} className="hidden md:block">
                <Link href="/menu" className="group grid aspect-[4/3] place-items-center rounded-3xl border-2 border-dashed border-coffee-300 text-center text-coffee-700 transition hover:border-coffee-600 hover:bg-coffee-50">
                  <span><b className="flex items-center justify-center gap-1.5 text-base">See the full menu<ArrowRight className="size-4 transition group-hover:translate-x-1" /></b><span className="text-xs text-stone-500">{menu.length} items, all with photos</span></span>
                </Link>
              </motion.li>
            </motion.ul>
          </section>
        )}

        {/* ───────────── how it works */}
        <section className="mt-16">
          <Reveal className="text-center">
            <p className="font-display text-xl text-coffee-600">Simple</p>
            <h2 className="mt-1 text-3xl sm:text-4xl lg:text-6xl">How ordering works</h2>
          </Reveal>
          <motion.ol variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }} className="relative mt-8 grid gap-4 sm:grid-cols-2 md:grid-cols-5">
            {STEPS.map((s, i) => (
              <motion.li key={s.title} variants={rise} className="card relative p-4 text-center md:p-3">
                <span className="absolute left-3 top-2 text-3xl font-black text-coffee-100">{i + 1}</span>
                <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-coffee-600 text-white"><s.icon className="size-6" /></span>
                <h3 className="mt-3 font-bold">{s.title}</h3>
                <p className="mt-1 text-sm text-stone-600 md:text-xs lg:text-sm">{s.text}</p>
              </motion.li>
            ))}
          </motion.ol>
        </section>

        {/* ───────────── 3D / views */}
        <Reveal className="mt-16">
          <section className="grid overflow-hidden rounded-[2.5rem] bg-coffee-900 text-white md:grid-cols-2">
            <div className="p-7 sm:p-10 md:p-6 lg:p-10">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold"><PiArmchairBold className="size-4" />Pick your seat</span>
              <h2 className="mt-4 text-3xl sm:text-4xl lg:text-6xl">Walk through the café before you arrive</h2>
              <p className="mt-3 text-coffee-100/85 md:text-sm lg:text-base">Explore our 3D café, sit at any table to check the view, and step inside real 360° photos of the outside, counter, inside, garden and top floor.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link href="/explore" className="btn btn-lg bg-white text-coffee-900 hover:bg-coffee-50"><Box className="size-5" />Explore in 3D</Link>
                <Link href="/order-ahead" className="btn btn-lg border border-white/25 text-white hover:bg-white/10">Book a table</Link>
              </div>
            </div>
            <div className="relative min-h-56 bg-coffee-800">
              {views.length > 0 ? (
                <div className="grid size-full grid-cols-2 gap-1.5 p-1.5">
                  {views.slice(0, 4).map((v) => (
                    <Link href="/explore" key={v.id} className="group relative overflow-hidden rounded-3xl">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={assetUrl(v.url)} alt="Café view" loading="lazy" className="size-full min-h-28 object-cover transition duration-500 group-hover:scale-110" />
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="grid size-full grid-cols-3 gap-1.5 p-1.5">
                  {['latte', 'club-sandwich', 'brownie'].map((m) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={m} src={`/assets/menu/${m}.jpg`} alt="" loading="lazy" className="size-full rounded-3xl object-cover" />
                  ))}
                </div>
              )}
            </div>
          </section>
        </Reveal>

        {/* ───────────── booking QR */}
        <Reveal className="mt-16">
          <section className="card grid grid-cols-[minmax(0,1fr)] items-center gap-6 p-6 sm:p-8 md:grid-cols-[1fr_auto]">
            <div>
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-coffee-600"><PiQrCodeBold className="size-5" />No app to download</span>
              <h2 className="mt-2 text-4xl">Scan to reserve &amp; order</h2>
              <p className="mt-2 max-w-lg text-stone-600">Point your phone camera at the code to open the order page on your phone. Share it with friends — everyone can book their table in a minute.</p>
              <p className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-coffee-100 px-3.5 py-2 text-sm font-medium text-coffee-800"><ScanLine className="size-4 shrink-0" />Already sitting in the café? Scan the QR on your <b>table</b> instead — it opens the menu with your table already chosen.</p>
            </div>
            <div className="mx-auto w-fit rounded-3xl border border-coffee-100 bg-white p-3 shadow-soft">
              {qr ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={qr.dataUrl} alt="QR code to reserve a table and order" className="size-36" />
              ) : <div className="size-36 animate-pulse rounded-2xl bg-coffee-50" />}
              {qr && <p className="mt-2 max-w-36 break-all text-center text-[10px] text-stone-500">{qr.url}</p>}
            </div>
          </section>
        </Reveal>
      </div>
    </div>
  );
}
