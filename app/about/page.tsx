'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, CalendarClock, Clock, Mail, MapPin, Phone } from 'lucide-react';
import { PiBowlSteamBold, PiCoffeeBean, PiHandHeartBold, PiLeafBold, PiTimerBold } from 'react-icons/pi';
import { api, assetUrl, imageSrc, type GalleryItem } from '@/lib/api';
import { useCafe } from '@/lib/cafe';
import { mapsHref, telHref } from '@/lib/contact';
import { Reveal, rise, stagger } from '@/components/ui/motion';

const VALUES = [
  { icon: PiLeafBold, title: 'Fresh & healthy', text: 'Seasonal ingredients, cooked to order — never reheated, never rushed.' },
  { icon: PiCoffeeBean, title: 'Properly made coffee', text: 'Freshly ground beans, dialled in every morning by people who care about the cup.' },
  { icon: PiTimerBold, title: 'Respect for your time', text: 'Scan, order and pay from your table. We time the kitchen so food lands hot.' },
  { icon: PiHandHeartBold, title: 'A warm welcome', text: 'A calm, friendly room with free Wi-Fi where you’re welcome to stay a while.' },
];

export default function About() {
  const { cfg, menu } = useCafe();
  const [views, setViews] = useState<GalleryItem[]>([]);
  useEffect(() => { api<{ items: GalleryItem[] }>('/gallery').then((r) => setViews(r.items)).catch(() => {}); }, []);

  const name = cfg?.name ?? 'Greenleaf Café';
  const c = cfg?.contact;
  const hero = views.find((v) => v.view === 'inside') ?? views.find((v) => v.view === 'outer') ?? views[0];
  const story = views.find((v) => v.view === 'counter') ?? views.find((v) => v.view === 'garden') ?? views[1];
  const dishes = useMemo(() => menu.filter((m) => m.image).slice(0, 4), [menu]);
  const named = views.filter((v) => v.view);

  return (
    <div>
      {/* ───────── banner / hero */}
      <section className="relative isolate overflow-hidden bg-coffee-900 text-white">
        {hero && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={assetUrl(hero.url)} alt="" className="absolute inset-0 -z-20 size-full object-cover" />
        )}
        {!hero && (
          <div className="absolute inset-0 -z-20 grid grid-cols-4 opacity-40" aria-hidden>
            {['cappuccino', 'croissant', 'latte', 'tiramisu'].map((m) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={m} src={`/assets/menu/${m}.jpg`} alt="" className="size-full object-cover" />
            ))}
          </div>
        )}
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-coffee-950/90 via-coffee-900/70 to-coffee-900/40" />
        <motion.div variants={stagger} initial="hidden" animate="show" className="mx-auto flex min-h-[420px] max-w-7xl flex-col justify-center px-5 py-16 md:min-h-[560px] md:px-8">
          <motion.p variants={rise} className="text-sm uppercase tracking-[0.25em] text-coffee-200">About us</motion.p>
          <motion.h1 variants={rise} className="mt-3 text-5xl leading-[1.05] sm:text-6xl lg:text-8xl">Who we are</motion.h1>
          <motion.p variants={rise} className="mt-5 max-w-xl text-lg text-white/90 md:text-xl">The most important thing for us is to give you a comfortable, healthy dining experience — in a room you’ll want to come back to.</motion.p>
          <motion.div variants={rise} className="mt-8 flex flex-wrap gap-3">
            <Link href="/order-ahead" className="font-display inline-flex items-center gap-2 rounded-full border-2 border-white px-7 py-3 text-lg transition hover:bg-white hover:text-coffee-900"><CalendarClock className="size-5" />Reserve a table</Link>
            {c?.phone && <a href={telHref(c.phone)} className="inline-flex items-center gap-2 rounded-full bg-white/15 px-6 py-3 text-lg backdrop-blur transition hover:bg-white/25"><Phone className="size-5" />{c.phone}</a>}
          </motion.div>
        </motion.div>
      </section>

      {/* ───────── our story */}
      <section className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-16 md:grid-cols-2 md:gap-16 md:px-8 md:py-24">
        <Reveal>
          <p className="text-sm uppercase tracking-[0.25em] text-coffee-500">Our story</p>
          <h2 className="mt-3 text-4xl md:text-6xl">Good food, <br className="hidden md:block" />made simply.</h2>
          <div className="mt-6 space-y-4 text-lg leading-relaxed text-stone-700">
            <p>{name} began with a simple idea: a neighbourhood café where the coffee is properly brewed, the food is fresh and nobody has to queue to be looked after.</p>
            <p>Our kitchen cooks to order from fresh ingredients — from morning coffee and breakfast plates to momos, mains and homemade desserts. Everything on the menu is photographed from the real thing, so what you see is what arrives at your table.</p>
            <p>We built ordering around you: scan the QR on your table, or reserve a seat and order ahead, and walk in to a table that’s ready and food that’s just been made.</p>
          </div>
          <Link href="/menu" className="font-display mt-8 inline-flex items-center gap-2 rounded-full bg-coffee-600 px-7 py-3 text-lg text-white transition hover:bg-coffee-700">See our menu<ArrowRight className="size-5" /></Link>
        </Reveal>
        <Reveal delay={0.1}>
          <div className="relative">
            <div className="aspect-[4/3] overflow-hidden rounded-[2rem] bg-sage md:rounded-[3rem]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={story ? assetUrl(story.url) : '/assets/menu/latte.jpg'} alt={`Inside ${name}`} className="size-full object-cover" />
            </div>
            {dishes[0] && (
              <div className="absolute -bottom-6 -left-3 hidden size-36 overflow-hidden rounded-full border-4 border-white shadow-xl sm:block md:-left-8 md:size-44">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageSrc(dishes[0].image!)} alt={dishes[0].name} className="size-full object-cover" />
              </div>
            )}
          </div>
        </Reveal>
      </section>

      {/* ───────── values */}
      <section className="bg-sage py-16 md:py-24">
        <div className="mx-auto max-w-7xl px-5 md:px-8">
          <Reveal className="text-center">
            <p className="text-sm uppercase tracking-[0.25em] text-coffee-500">What we care about</p>
            <h2 className="mt-3 text-4xl md:text-5xl">Four promises</h2>
          </Reveal>
          <motion.ul variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }} className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map((v) => (
              <motion.li key={v.title} variants={rise} className="rounded-3xl bg-white p-6 shadow-soft">
                <span className="grid size-14 place-items-center rounded-full bg-coffee-900 text-white"><v.icon className="size-7" /></span>
                <h3 className="mt-5 text-2xl">{v.title}</h3>
                <p className="mt-2 text-stone-600">{v.text}</p>
              </motion.li>
            ))}
          </motion.ul>
        </div>
      </section>

      {/* ───────── from our kitchen */}
      {dishes.length > 0 && (
        <section className="mx-auto max-w-7xl px-5 py-16 md:px-8 md:py-24">
          <Reveal className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm uppercase tracking-[0.25em] text-coffee-500">From our kitchen</p>
              <h2 className="mt-3 flex items-center gap-3 text-4xl md:text-5xl"><PiBowlSteamBold className="size-9 text-coffee-500" />A taste of the menu</h2>
            </div>
            <Link href="/menu" className="font-display inline-flex items-center gap-2 rounded-full border-2 border-coffee-900 px-6 py-2.5 text-lg text-coffee-900 transition hover:bg-coffee-900 hover:text-white">Full menu<ArrowRight className="size-4" /></Link>
          </Reveal>
          <motion.ul variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }} className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-4">
            {dishes.map((m) => (
              <motion.li key={m.id} variants={rise}>
                <Link href="/menu" className="group block">
                  <div className="aspect-square overflow-hidden rounded-3xl bg-sage">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imageSrc(m.image!)} alt={m.name} loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-105" />
                  </div>
                  <p className="font-display mt-3 text-xl">{m.name}</p>
                </Link>
              </motion.li>
            ))}
          </motion.ul>
        </section>
      )}

      {/* ───────── take a look around */}
      {named.length > 0 && (
        <section className="bg-coffee-900 py-16 text-white md:py-24">
          <div className="mx-auto max-w-7xl px-5 md:px-8">
            <Reveal className="flex flex-wrap items-end justify-between gap-4">
              <h2 className="text-4xl md:text-5xl">Take a look around</h2>
              <Link href="/explore" className="font-display inline-flex items-center gap-2 rounded-full border-2 border-white px-6 py-2.5 text-lg transition hover:bg-white hover:text-coffee-900">Explore in 3D<ArrowRight className="size-4" /></Link>
            </Reveal>
            <motion.ul variants={stagger} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-60px' }} className="mt-10 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
              {named.map((v) => (
                <motion.li key={v.id} variants={rise}>
                  <Link href="/explore" className="group relative block aspect-[3/4] overflow-hidden rounded-3xl">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={assetUrl(v.url)} alt={v.title} loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-105" />
                    <span className="font-display absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-4 pt-10 text-lg">{v.title}</span>
                  </Link>
                </motion.li>
              ))}
            </motion.ul>
          </div>
        </section>
      )}

      {/* ───────── visit us */}
      <section className="mx-auto max-w-7xl px-5 py-16 md:px-8 md:py-24" id="visit">
        <Reveal className="text-center">
          <p className="text-sm uppercase tracking-[0.25em] text-coffee-500">Visit us</p>
          <h2 className="mt-3 text-4xl md:text-6xl">Come say hello</h2>
        </Reveal>
        {c && (
          <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: Phone, label: 'Call us', value: c.phone, href: telHref(c.phone) },
              { icon: Mail, label: 'Email', value: c.email, href: c.email ? `mailto:${c.email}` : undefined },
              { icon: Clock, label: 'Opening hours', value: c.hours },
              { icon: MapPin, label: 'Find us', value: c.address, href: mapsHref(c), external: true },
            ].map((x, i) => {
              const inner = (
                <>
                  <span className="grid size-14 place-items-center rounded-full bg-coffee-900 text-white"><x.icon className="size-6" /></span>
                  <p className="mt-4 text-sm uppercase tracking-widest text-coffee-500">{x.label}</p>
                  <p className="font-display mt-1 text-lg text-coffee-900 [overflow-wrap:anywhere] xl:text-[1.15rem]">{x.value || '—'}</p>
                </>
              );
              return (
                <Reveal key={x.label} delay={i * 0.06}>
                  {x.href && x.value
                    ? <a href={x.href} {...(x.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="block h-full rounded-3xl bg-sage p-6 transition hover:-translate-y-1 hover:shadow-soft">{inner}</a>
                    : <div className="h-full rounded-3xl bg-sage p-6">{inner}</div>}
                </Reveal>
              );
            })}
          </div>
        )}
        {c && (
          <Reveal className="mt-10 flex flex-wrap justify-center gap-3">
            <a href={mapsHref(c)} target="_blank" rel="noopener noreferrer" className="font-display inline-flex items-center gap-2 rounded-full border-2 border-coffee-900 px-8 py-3 text-lg text-coffee-900 transition hover:bg-coffee-900 hover:text-white"><MapPin className="size-5" />View in maps</a>
            <a href={telHref(c.phone)} className="font-display inline-flex items-center gap-2 rounded-full bg-coffee-600 px-8 py-3 text-lg text-white transition hover:bg-coffee-700"><Phone className="size-5" />Call now</a>
          </Reveal>
        )}
      </section>

      {/* ───────── new banner / CTA */}
      <section className="mx-auto max-w-7xl px-5 pb-16 md:px-8 md:pb-24">
        <Reveal>
          <div className="relative overflow-hidden rounded-[2rem] bg-coffee-900 p-8 text-white md:rounded-[3rem] md:p-14">
            <div className="pointer-events-none absolute -right-20 -top-20 size-80 rounded-full bg-coffee-500/30 blur-3xl" />
            <span className="relative inline-block rounded-full bg-coffee-400 px-4 py-1 text-sm font-bold text-coffee-950">New</span>
            <h2 className="relative mt-4 max-w-2xl text-3xl md:text-5xl">Pick your table in 3D, order ahead, pay when you’re ready.</h2>
            <p className="relative mt-4 max-w-xl text-lg text-white/85">Walk through {name} on your phone, choose the seat you like, and we’ll have it waiting with your food hot.</p>
            <div className="relative mt-7 flex flex-wrap gap-3">
              <Link href="/order-ahead" className="font-display inline-flex items-center gap-2 rounded-full bg-white px-8 py-3 text-lg text-coffee-900 transition hover:bg-coffee-100"><CalendarClock className="size-5" />Reserve &amp; order</Link>
              <Link href="/explore" className="font-display inline-flex items-center gap-2 rounded-full border-2 border-white px-8 py-3 text-lg transition hover:bg-white hover:text-coffee-900">Explore in 3D</Link>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
