import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '../../lib/cn';

export interface AnimatedTabOption<T extends string> {
  id: T;
  label: React.ReactNode;
  badge?: React.ReactNode;
}

interface AnimatedTabsProps<T extends string> {
  options: ReadonlyArray<AnimatedTabOption<T>>;
  value: T;
  onChange: (value: T) => void;
  layoutId: string;
  variant?: 'pill' | 'underline';
  className?: string;
  fullWidth?: boolean;
}

export function AnimatedTabs<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  variant = 'pill',
  className,
  fullWidth = false,
}: AnimatedTabsProps<T>) {
  const shouldReduceMotion = useReducedMotion();

  if (variant === 'underline') {
    return (
      <div
        className={cn(
          'flex items-center gap-1 border-b border-slate-200 overflow-x-auto no-scrollbar',
          className
        )}
      >
        {options.map((opt) => {
          const isActive = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              aria-pressed={isActive}
              className={cn(
                'relative h-11 px-3.5 sm:px-4 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 flex items-center gap-2 transition-colors cursor-pointer',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 rounded-t-md',
                isActive ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
              )}
            >
              <span>{opt.label}</span>
              {opt.badge}
              {isActive && (
                <motion.span
                  layoutId={layoutId}
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { type: 'spring', stiffness: 450, damping: 35 }
                  }
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-slate-900 rounded-full"
                />
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'inline-flex items-center rounded-xl border border-slate-200 bg-slate-100/80 p-1 gap-1 overflow-x-auto no-scrollbar',
        fullWidth && 'w-full flex',
        className
      )}
    >
      {options.map((opt) => {
        const isActive = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            aria-pressed={isActive}
            className={cn(
              'relative h-9 px-3 rounded-lg text-xs sm:text-[13px] font-semibold whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 transition-colors cursor-pointer',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20',
              fullWidth && 'flex-1',
              isActive ? 'text-white' : 'text-slate-600 hover:text-slate-900'
            )}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                transition={
                  shouldReduceMotion
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 460, damping: 34 }
                }
                className="absolute inset-0 rounded-lg bg-slate-900 shadow-xs"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {opt.label}
              {opt.badge}
            </span>
          </button>
        );
      })}
    </div>
  );
}
