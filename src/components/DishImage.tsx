import { useState } from 'react';
import { MenuItem, Station } from '../types';
import { stationMeta } from '../lib/stations';

interface DishImageProps {
  item: Pick<MenuItem, 'name' | 'image' | 'imageAlt' | 'category' | 'code'>;
  sizes: string;
  className?: string;
  rounded?: string;
  variant: 'tile' | 'thumb' | 'hero';
  priority?: 'high' | 'auto';
}

const CATEGORY_LABELS: Record<string, string> = {
  drinks: 'Kopi & Espresso',
  starters: 'Non-Kopi & Teh',
  desserts: 'Pastry & Kue',
  sides: 'Roti & Camilan',
  mains: 'Makanan Berat',
};

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'KS';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function DishImage({
  item,
  sizes,
  className = '',
  rounded = '',
  variant,
  priority = 'auto',
}: DishImageProps) {
  const [errored, setErrored] = useState(false);

  const showFallback = !item.image || errored;

  if (!showFallback && item.image) {
    const stem = item.image.replace(/\.jpg$/i, '');
    const srcSet = `${stem}-400.jpg 400w, ${item.image} 800w`;
    return (
      <div className={`bg-slate-100 overflow-hidden ${rounded} ${className}`}>
        <img
          src={item.image}
          srcSet={srcSet}
          sizes={sizes}
          width={800}
          height={533}
          alt={item.imageAlt || item.name}
          loading={priority === 'high' ? 'eager' : 'lazy'}
          fetchPriority={priority === 'high' ? 'high' : undefined}
          decoding="async"
          onError={() => setErrored(true)}
          className="w-full h-full object-cover block"
          style={{ objectPosition: '50% 50%' }}
        />
      </div>
    );
  }

  if (variant === 'thumb') {
    return (
      <div
        role="img"
        aria-label={`${item.name}, tanpa foto`}
        className={`bg-slate-100 flex items-center justify-center overflow-hidden select-none ${rounded} ${className}`}
      >
        <span className="font-serif font-semibold text-base leading-none text-slate-700">
          {getInitials(item.name)}
        </span>
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={`${item.name}, tanpa foto`}
      className={`bg-slate-100 flex flex-col items-center justify-center text-center p-3 overflow-hidden select-none ${rounded} ${className}`}
    >
      <span className="w-6 h-[2px] bg-slate-900 shrink-0 rounded-full" />
      <span className="mt-2 font-serif font-semibold italic text-[17px] leading-[21px] text-slate-900 line-clamp-3">
        {item.name}
      </span>
      <span className="mt-1.5 font-sans font-semibold text-[10px] leading-none tracking-[0.1em] uppercase text-slate-500">
        {CATEGORY_LABELS[item.category] || item.category}
      </span>
    </div>
  );
}

export function StationChip({ station }: { station: Station }) {
  const meta = stationMeta(station);
  const Icon = meta.icon;
  return (
    <span className="absolute top-2 left-2 z-10 h-[22px] px-2 rounded-full border border-slate-200 bg-white/95 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-800 pointer-events-none shadow-2xs">
      <Icon className="w-3 h-3 text-emerald-600" />
      <span>{meta.label}</span>
    </span>
  );
}
