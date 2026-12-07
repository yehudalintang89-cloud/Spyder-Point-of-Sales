import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { Badge, BadgeVariant } from './ui';

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  message: string;
}

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastProps) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <div
      aria-live="polite"
      className="fixed bottom-[76px] md:bottom-4 left-3 right-3 sm:right-auto sm:left-4 md:left-[88px] lg:left-[216px] z-[60] flex flex-col gap-2 pointer-events-none sm:max-w-sm"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          let cardClass = 'bg-white text-slate-900 border-slate-200';
          let badgeVariant: BadgeVariant = 'secondary';
          let Icon = Info;
          let iconClass = 'text-slate-600';
          let typeLabel = 'Info';

          if (toast.type === 'success') {
            cardClass = 'bg-white text-slate-900 border-emerald-200';
            badgeVariant = 'success';
            Icon = CheckCircle2;
            iconClass = 'text-emerald-600';
            typeLabel = 'Berhasil';
          } else if (toast.type === 'warning') {
            cardClass = 'bg-white text-slate-900 border-amber-200';
            badgeVariant = 'warning';
            Icon = TriangleAlert;
            iconClass = 'text-amber-600';
            typeLabel = 'Perhatian';
          } else if (toast.type === 'error') {
            cardClass = 'bg-white text-slate-900 border-rose-200';
            badgeVariant = 'destructive';
            Icon = AlertCircle;
            iconClass = 'text-rose-600';
            typeLabel = 'Gagal';
          }

          return (
            <motion.div
              key={toast.id}
              layout
              role="alert"
              initial={shouldReduceMotion ? false : { opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -16, scale: 0.96 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { type: 'spring', stiffness: 420, damping: 32 }
              }
              className={`pointer-events-auto flex items-start gap-2.5 p-3 rounded-xl border shadow-lg text-[13px] leading-snug ${cardClass}`}
            >
              <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconClass}`} />
              <div className="flex-1 min-w-0 space-y-1">
                <Badge variant={badgeVariant} className="text-[10px] px-2 py-0">
                  {typeLabel}
                </Badge>
                <p className="font-medium text-slate-800">{toast.message}</p>
              </div>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
                aria-label="Tutup notifikasi"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

export const Toast = ToastContainer;
