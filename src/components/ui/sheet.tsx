import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { cn } from '../../lib/cn';

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  titleId?: string;
  side?: 'right' | 'left' | 'bottom';
  dismissible?: boolean;
  className?: string;
  children: React.ReactNode;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Sheet({
  open,
  onClose,
  titleId,
  side = 'right',
  dismissible = true,
  className,
  children,
}: SheetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const timer = window.setTimeout(() => {
      const el = containerRef.current;
      if (!el) return;
      const focusables = el.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (focusables.length > 0) {
        focusables[0].focus();
      } else {
        el.focus();
      }
    }, 15);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissible) {
        e.stopPropagation();
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        previousFocusRef.current.focus();
      }
    };
  }, [open, dismissible, onClose]);

  const sideMotion =
    side === 'left'
      ? { initial: { x: '-100%' }, animate: { x: 0 }, exit: { x: '-100%' } }
      : side === 'bottom'
      ? { initial: { y: '100%' }, animate: { y: 0 }, exit: { y: '100%' } }
      : { initial: { x: '100%' }, animate: { x: 0 }, exit: { x: '100%' } };

  const containerAlign =
    side === 'left'
      ? 'justify-start'
      : side === 'bottom'
      ? 'items-end justify-center'
      : 'justify-end';

  const panelSizeClass =
    side === 'bottom'
      ? 'w-full max-h-[88dvh] rounded-t-2xl border-t'
      : side === 'left'
      ? 'w-[280px] max-w-[85vw] h-full border-r'
      : 'w-full md:w-[420px] h-full border-l';

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className={cn('fixed inset-0 z-50 flex no-print', containerAlign)}>
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[2px]"
            onClick={() => dismissible && onClose()}
            aria-hidden="true"
          />
          <motion.div
            ref={containerRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={shouldReduceMotion ? false : sideMotion.initial}
            animate={sideMotion.animate}
            exit={shouldReduceMotion ? undefined : sideMotion.exit}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 360, damping: 34, mass: 0.85 }
            }
            className={cn(
              'relative z-10 bg-white border-slate-200 shadow-2xl flex flex-col overflow-hidden focus:outline-none',
              panelSizeClass,
              className
            )}
          >
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
