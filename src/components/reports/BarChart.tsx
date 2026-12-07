import { useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useElementWidth } from '../../hooks/useElementWidth';
import { formatCents, formatRpCompact } from '../../lib/totals';

export interface BarDatum {
  label: string;
  valueCents: number;
  tooltipTitle: string;
  checks?: number;
}

interface BarChartProps {
  data: BarDatum[];
  height?: number;
  title: string;
  desc: string;
}

function niceStep(maxVal: number): number {
  if (maxVal <= 0) return 5000000;
  const target = maxVal / 4;
  const pow = Math.pow(10, Math.floor(Math.log10(target)));
  const norm = target / pow;
  const step = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  return Math.max(100000, Math.round(step * pow));
}

export function BarChart({ data, height = 240, title, desc }: BarChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const measuredWidth = useElementWidth(containerRef);
  const width = measuredWidth > 100 ? measuredWidth : 600;
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const shouldReduceMotion = useReducedMotion();
  const titleId = useId();
  const descId = useId();

  const padLeft = 64;
  const padRight = 12;
  const padTop = 12;
  const padBottom = 28;
  const plotW = Math.max(100, width - padLeft - padRight);
  const plotH = Math.max(60, height - padTop - padBottom);

  const maxVal = Math.max(...data.map((d) => d.valueCents), 0);
  const step = niceStep(maxVal);
  const yMax = step * 4;

  const bandW = data.length > 0 ? plotW / data.length : plotW;
  const barW = Math.max(6, bandW * 0.6);
  const showEveryOther = width < 640;

  return (
    <div ref={containerRef} className="relative w-full">
      <svg
        role="img"
        aria-labelledby={`${titleId} ${descId}`}
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: `${height}px`, display: 'block', fontFamily: "'Inter Tight', sans-serif" }}
      >
        <title id={titleId}>{title}</title>
        <desc id={descId}>{desc}</desc>

        {/* Gridlines */}
        {[0, 1, 2, 3, 4].map((tick) => {
          const val = tick * step;
          const y = padTop + plotH - (val / yMax) * plotH;
          const label = formatRpCompact(val);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#E2E8F0"
                strokeWidth={1}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fill="#64748B"
                fontSize={11}
              >
                {label}
              </text>
            </g>
          );
        })}

        {/* Bars */}
        {data.map((d, i) => {
          const barH = yMax > 0 ? (d.valueCents / yMax) * plotH : 0;
          const x = padLeft + i * bandW + (bandW - barW) / 2;
          const y = padTop + plotH - barH;
          const isHovered = hoveredIdx === i;

          return (
            <g
              key={d.label}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <motion.rect
                x={x}
                y={y}
                width={barW}
                height={Math.max(0, barH)}
                rx={4}
                fill={isHovered ? '#059669' : '#0F172A'}
                initial={shouldReduceMotion ? false : { scaleY: 0 }}
                whileInView={{ scaleY: 1 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { duration: 0.4, delay: i * 0.02, ease: [0.22, 1, 0.36, 1] }
                }
                style={{ transformOrigin: `${x + barW / 2}px ${padTop + plotH}px` }}
              />
              {(!showEveryOther || i % 2 === 0) && (
                <text
                  x={padLeft + i * bandW + bandW / 2}
                  y={height - 6}
                  textAnchor="middle"
                  fill="#64748B"
                  fontSize={11.5}
                >
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <AnimatePresence>
        {hoveredIdx !== null && data[hoveredIdx] && (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: -4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4, scale: 0.96 }}
            transition={{ duration: 0.14 }}
            className="pointer-events-none absolute top-2 right-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 shadow-lg text-[12px] font-semibold text-slate-900 tabular-nums"
          >
            {data[hoveredIdx].tooltipTitle} · {formatCents(data[hoveredIdx].valueCents)}
            {data[hoveredIdx].checks !== undefined ? ` · ${data[hoveredIdx].checks} transaksi` : ''}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
