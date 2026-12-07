import { useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useElementWidth } from '../../hooks/useElementWidth';
import { formatCents, formatRpCompact } from '../../lib/totals';

export interface LineDatum {
  label: string;
  valueCents: number;
  checks: number;
}

interface LineChartProps {
  data: LineDatum[];
  height?: number;
  title: string;
  desc: string;
}

export function LineChart({ data, height = 220, title, desc }: LineChartProps) {
  const ref = useRef<HTMLDivElement>(null);
  const measuredW = useElementWidth(ref);
  const width = measuredW > 120 ? measuredW : 600;
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const shouldReduceMotion = useReducedMotion();
  const titleId = useId();
  const descId = useId();

  const padLeft = 64;
  const padRight = 16;
  const padTop = 14;
  const padBottom = 28;
  const plotW = Math.max(80, width - padLeft - padRight);
  const plotH = Math.max(60, height - padTop - padBottom);

  const maxVal = Math.max(...data.map((d) => d.valueCents), 10000000);
  const roundUnit = maxVal >= 100000000 ? 10000000 : 5000000;
  const yMax = Math.ceil(maxVal / roundUnit) * roundUnit;

  const points = data.map((d, i) => {
    const x =
      data.length > 1
        ? padLeft + (i / (data.length - 1)) * plotW
        : padLeft + plotW / 2;
    const y = padTop + plotH - (d.valueCents / yMax) * plotH;
    return { ...d, x, y };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const skipStep = data.length > 8 ? 2 : 1;

  return (
    <div ref={ref} className="relative w-full">
      <svg
        role="img"
        aria-labelledby={`${titleId} ${descId}`}
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: `${height}px`, display: 'block', fontFamily: "'Inter Tight', sans-serif" }}
      >
        <title id={titleId}>{title}</title>
        <desc id={descId}>{desc}</desc>

        {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
          const val = Math.round(yMax * frac);
          const y = padTop + plotH - frac * plotH;
          return (
            <g key={idx}>
              <line x1={padLeft} x2={width - padRight} y1={y} y2={y} stroke="#E2E8F0" strokeWidth={1} />
              <text x={padLeft - 8} y={y + 4} textAnchor="end" fill="#64748B" fontSize={11}>
                {formatRpCompact(val)}
              </text>
            </g>
          );
        })}

        {areaPath && (
          <motion.path
            d={areaPath}
            fill="#059669"
            initial={shouldReduceMotion ? { fillOpacity: 0.1 } : { fillOpacity: 0 }}
            animate={{ fillOpacity: 0.1 }}
            transition={{ duration: 0.5 }}
          />
        )}
        {linePath && (
          <motion.path
            d={linePath}
            fill="none"
            stroke="#059669"
            strokeWidth={2.25}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={shouldReduceMotion ? false : { pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={
              shouldReduceMotion ? { duration: 0 } : { duration: 0.7, ease: [0.22, 1, 0.36, 1] }
            }
          />
        )}

        {points.map((p, i) => (
          <g
            key={p.label}
            onMouseEnter={() => setHoveredIdx(i)}
            onMouseLeave={() => setHoveredIdx(null)}
            className="cursor-pointer"
          >
            <circle
              cx={p.x}
              cy={p.y}
              r={hoveredIdx === i ? 6 : 4}
              fill="#059669"
              stroke="#FFFFFF"
              strokeWidth={1.75}
            />
            {i % skipStep === 0 && (
              <text x={p.x} y={height - 6} textAnchor="middle" fill="#64748B" fontSize={11.5}>
                {p.label}
              </text>
            )}
          </g>
        ))}
      </svg>

      <AnimatePresence>
        {hoveredIdx !== null && points[hoveredIdx] && (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: -4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4, scale: 0.96 }}
            transition={{ duration: 0.14 }}
            className="pointer-events-none absolute top-2 right-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 shadow-lg text-[12px] font-semibold text-slate-900 tabular-nums"
          >
            {points[hoveredIdx].label} · {formatCents(points[hoveredIdx].valueCents)} · {points[hoveredIdx].checks} transaksi
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
