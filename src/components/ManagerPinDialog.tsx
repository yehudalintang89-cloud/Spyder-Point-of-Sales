import { useEffect, useState } from 'react';
import { Delete, ShieldCheck, X } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { Operator } from '../types';
import { cn } from '../lib/cn';
import { Button, Dialog } from './ui';

interface ManagerPinDialogProps {
  open: boolean;
  actionSummary: string;
  operators: Operator[];
  onApprove: (managerName: string) => void;
  onCancel: () => void;
}

export function ManagerPinDialog({
  open,
  actionSummary,
  operators,
  onApprove,
  onCancel,
}: ManagerPinDialogProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [shakeKey, setShakeKey] = useState(0);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (open) {
      setPin('');
      setError('');
      setShakeKey(0);
    }
  }, [open]);

  const trySubmit = (nextPin: string) => {
    if (nextPin.length < 4) return;
    const match = operators.find(
      (op) => op.active && op.role === 'manager' && op.pin === nextPin
    );
    if (match) {
      onApprove(match.name);
      return;
    }
    setError('PIN ini bukan PIN manajer.');
    setPin('');
    setShakeKey((k) => k + 1);
  };

  const appendDigit = (digit: string) => {
    if (pin.length >= 4) return;
    setError('');
    const next = pin + digit;
    setPin(next);
    if (next.length === 4) {
      trySubmit(next);
    }
  };

  const backspace = () => {
    setError('');
    setPin((p) => p.slice(0, -1));
  };

  const clear = () => {
    setError('');
    setPin('');
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        backspace();
      } else if (e.key === 'Enter' && pin.length === 4) {
        e.preventDefault();
        trySubmit(pin);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', 'Back'];

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      titleId="manager-pin-title"
      maxWidthClass="max-w-[368px]"
    >
      <div className="p-5 flex flex-col overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0 mt-0.5">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 id="manager-pin-title" className="font-display font-bold text-lg text-slate-900">
                Persetujuan Manajer
              </h2>
              <p className="mt-0.5 text-xs sm:text-[13px] text-slate-500">{actionSummary}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onCancel}
            aria-label="Tutup persetujuan manajer"
            className="-mr-2 -mt-1 text-slate-500"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* 4 PIN dots */}
        <motion.div
          key={shakeKey}
          animate={
            shakeKey > 0 && !shouldReduceMotion
              ? { x: [0, -6, 6, -6, 6, -3, 0] }
              : { x: 0 }
          }
          transition={{ duration: 0.3 }}
          className="mt-6 mb-2 flex items-center justify-center gap-4"
        >
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < pin.length;
            return (
              <motion.span
                key={idx}
                animate={
                  shouldReduceMotion
                    ? undefined
                    : { scale: filled ? 1.15 : 1 }
                }
                transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                className={cn(
                  'w-4 h-4 rounded-full border transition-colors',
                  filled
                    ? 'bg-slate-900 border-slate-900'
                    : 'bg-white border-slate-300'
                )}
              />
            );
          })}
        </motion.div>

        <div className="min-h-[20px] text-center mb-3">
          {error && (
            <p role="alert" className="text-xs font-medium text-rose-600">
              {error}
            </p>
          )}
        </div>

        {/* 3x4 keypad */}
        <div className="grid grid-cols-3 gap-2.5 mx-auto">
          {keys.map((k) => {
            if (k === 'Clear') {
              return (
                <Button
                  key={k}
                  variant="secondary"
                  onClick={clear}
                  className="w-16 h-16 rounded-xl text-xs font-semibold"
                >
                  Hapus
                </Button>
              );
            }
            if (k === 'Back') {
              return (
                <Button
                  key={k}
                  variant="secondary"
                  onClick={backspace}
                  aria-label="Hapus satu angka"
                  className="w-16 h-16 rounded-xl"
                >
                  <Delete className="w-5 h-5" />
                </Button>
              );
            }
            return (
              <Button
                key={k}
                variant="outline"
                onClick={() => appendDigit(k)}
                className="w-16 h-16 rounded-xl text-[22px] font-semibold text-slate-900"
              >
                {k}
              </Button>
            );
          })}
        </div>

        <p className="mt-4 text-center text-xs text-slate-500">
          PIN Demo: Rani 1234, Bima 5678
        </p>
      </div>
    </Dialog>
  );
}
