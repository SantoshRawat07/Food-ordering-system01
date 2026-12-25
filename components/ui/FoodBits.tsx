'use client';

import { useState } from 'react';
import { imageSrc } from '@/lib/api';
import { FoodIcon } from '@/lib/icons';
import type { MenuItem } from '@/lib/types';

const TILE: Record<string, string> = {
  coffee: 'bg-amber-100 text-amber-900', tea: 'bg-lime-100 text-lime-800', cold: 'bg-sky-100 text-sky-800',
  breakfast: 'bg-yellow-100 text-yellow-800', mains: 'bg-orange-100 text-orange-800', snacks: 'bg-red-100 text-red-800',
  dessert: 'bg-rose-100 text-rose-700',
};

/** Real photo when we have one, a coloured icon tile otherwise (or if the file is missing). */
export function Thumb({ item, className = '' }: { item: MenuItem; className?: string }) {
  const [broken, setBroken] = useState(false);
  if (!item.image || broken) {
    return (
      <div className={`grid place-items-center ${TILE[item.category] ?? 'bg-coffee-100 text-coffee-800'} ${className}`}>
        <FoodIcon name={item.icon} className="size-8" />
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={imageSrc(item.image)} alt={item.name} loading="lazy" decoding="async" onError={() => setBroken(true)} className={`object-cover ${className}`} />;
}

export function VegMark({ veg }: { veg: boolean }) {
  return (
    <span title={veg ? 'Vegetarian' : 'Non-vegetarian'} className={`grid size-5 place-items-center rounded-[5px] border-2 bg-white ${veg ? 'border-green-600' : 'border-red-600'}`}>
      <span className={`size-2 rounded-full ${veg ? 'bg-green-600' : 'bg-red-600'}`} />
    </span>
  );
}

