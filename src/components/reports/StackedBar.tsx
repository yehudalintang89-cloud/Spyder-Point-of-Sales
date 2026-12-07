import { useId, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useElementWidth } from '../../hooks/useElementWidth';

export interface StackedSegment {
  label: string;
  value: number;
  percent: number;
  color: string;
}

interface StackedBarProps {
  segments: StackedSegment[];
  height?: number;
  title: string;
  desc: string;
}

export function StackedBar({ segments, height = 36, title, desc }: StackedBarProps) {
  const ref = useRef<HTMLDivElement>(null);
  const measuredW = useElementWidth(ref);
  const width = measuredW > 100 ? measuredW : 400;
  const shouldReduceMotion = useReducedMotion();
  const titleId = useId();
  const descId = useId();

  const total = segments.reduce((s, seg) => s + seg.value, 0);
  const gap = 3;
  const nonZero = segments.filter((s) => s.value > 0);
  const usableW = Math.max(40, width - Math.max(0, nonZero.length - 1) * gap);

  let cursorX = 0;
  const rects = nonZero.map((seg) => {
    const segW = total > 0 ? (seg.value / total) * usableW : 0;
    const x = cursorX;
    cursorX += segW + gap;
    return { ...seg, x, w: segW };
  });

  return (
    <div ref={ref} className="w-full">
      <svg
        role="img"
        aria-labelledby={`${titleId} ${descId}`}
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: `${height}px`, display: 'block', fontFamily: "'Inter Tight', sans-serif" }}
      >
        <title id={titleId}>{title}</title>
        <desc id={descId}>{desc}</desc>

        {rects.map((r, idx) => (
          <g key={r.label}>
            <motion.rect
              x={r.x}
              y={0}
              width={Math.max(2, r.w)}
              height={height}
              rx={6}
              fill={r.color}
              initial={shouldReduceMotion ? false : { scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { duration: 0.35, delay: idx * 0.04, ease: [0.22, 1, 0.36, 1] }
              }
              style={{ transformOrigin: `${r.x}px ${height / 2}px` }}
            />
            {r.w >= 80 && (
              <text
                x={r.x + 10}
                y={height / 2 + 4}
                fill="#FFFFFF"
                fontSize={12}
                fontWeight={600}
              >
                {r.label} {r.percent}%
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}
