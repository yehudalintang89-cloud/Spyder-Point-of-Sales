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

    const rafId = window.requestAnimationFrame(() => {
      const el = containerRef.current;
      if (!el) return;
      const focusables = el.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (focusables.length > 0) {
        focusables[0].focus({ preventScroll: true });
      } else {
        el.focus({ preventScroll: true });
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dismissible) {
        e.stopPropagation();
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('keydown', handleKeyDown);
      const prev = previousFocusRef.current;
      const activeEl = document.activeElement;
      const shouldRestore =
        !activeEl ||
        activeEl === document.body ||
        containerRef.current?.contains(activeEl);
      if (shouldRestore && prev && prev.isConnected && typeof prev.focus === 'function') {
        prev.focus({ preventScroll: true });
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
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="fixed inset-0 bg-slate-950/45"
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
            animate={
              shouldReduceMotion
                ? sideMotion.animate
                : {
                    ...sideMotion.animate,
                    transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] as const },
                  }
            }
            exit={
              shouldReduceMotion
                ? undefined
                : {
                    ...sideMotion.exit,
                    transition: { duration: 0.12, ease: 'easeIn' as const },
                  }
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
