import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { cn } from '../../lib/cn';
import { useViewportTier } from '../../hooks/useViewportTier';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  titleId?: string;
  maxWidthClass?: string;
  fullscreenOnMobileAndTablet?: boolean;
  dismissible?: boolean;
  className?: string;
  children: React.ReactNode;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Dialog({
  open,
  onClose,
  titleId,
  maxWidthClass = 'max-w-[480px]',
  fullscreenOnMobileAndTablet = false,
  dismissible = true,
  className,
  children,
}: DialogProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const shouldReduceMotion = useReducedMotion();
  const tier = useViewportTier();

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
        return;
      }
      if (e.key === 'Tab') {
        const el = containerRef.current;
        if (!el) return;
        const focusables = (Array.from(
          el.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ) as HTMLElement[]).filter((node) => node.offsetParent !== null);
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !el.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last || !el.contains(document.activeElement)) {
            e.preventDefault();
            first.focus();
          }
        }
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

  const isFullscreen = fullscreenOnMobileAndTablet && tier !== 'desktop';

  const wrapperClass = isFullscreen
    ? 'fixed inset-0 z-50 flex items-stretch justify-stretch p-0 no-print'
    : tier === 'mobile'
    ? 'fixed inset-0 z-50 flex items-end justify-center p-0 no-print'
    : tier === 'tablet'
    ? 'fixed inset-0 z-50 flex items-stretch justify-end p-0 no-print'
    : 'fixed inset-0 z-50 flex items-center justify-center p-4 no-print';

  const panelLayoutClass = isFullscreen
    ? 'w-full h-[100dvh] max-h-[100dvh] rounded-none border-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]'
    : tier === 'mobile'
    ? 'w-full max-h-[92dvh] rounded-t-3xl border-t pb-[env(safe-area-inset-bottom)]'
    : tier === 'tablet'
    ? 'h-full w-full max-w-[min(88vw,540px)] rounded-l-2xl border-l'
    : cn('w-full max-h-[92dvh] rounded-xl border', maxWidthClass);

  const motionConfig = shouldReduceMotion
    ? {
        initial: false as const,
        animate: { opacity: 1 },
        exit: undefined,
      }
    : isFullscreen
    ? {
        initial: { opacity: 0, y: 16 },
        animate: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.14, ease: [0.2, 0.9, 0.25, 1] as const },
        },
        exit: {
          opacity: 0,
          transition: { duration: 0.09, ease: 'easeIn' as const },
        },
      }
    : tier === 'mobile'
    ? {
        initial: { y: '100%' },
        animate: {
          y: 0,
          transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] as const },
        },
        exit: {
          y: '100%',
          transition: { duration: 0.12, ease: 'easeIn' as const },
        },
      }
    : tier === 'tablet'
    ? {
        initial: { x: '100%' },
        animate: {
          x: 0,
          transition: { duration: 0.18, ease: [0.22, 1, 0.36, 1] as const },
        },
        exit: {
          x: '100%',
          transition: { duration: 0.12, ease: 'easeIn' as const },
        },
      }
    : {
        initial: { opacity: 0, scale: 0.98, y: 6 },
        animate: {
          opacity: 1,
          scale: 1,
          y: 0,
          transition: { duration: 0.14, ease: [0.22, 1, 0.36, 1] as const },
        },
        exit: {
          opacity: 0,
          scale: 0.98,
          transition: { duration: 0.1, ease: 'easeIn' as const },
        },
      };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className={wrapperClass}>
          {!isFullscreen && (
            <motion.div
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.12 }}
              className="fixed inset-0 bg-slate-950/45"
              onClick={() => dismissible && onClose()}
              aria-hidden="true"
            />
          )}
          <motion.div
            key={`${tier}-${isFullscreen ? 'full' : 'panel'}`}
            ref={containerRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            initial={motionConfig.initial}
            animate={motionConfig.animate}
            exit={motionConfig.exit}
            className={cn(
              'relative z-10 bg-white border-slate-200 shadow-2xl flex flex-col overflow-hidden focus:outline-none',
              panelLayoutClass,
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
