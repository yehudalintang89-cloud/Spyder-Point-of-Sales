import * as React from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'motion/react';
import { cn } from '../../lib/cn';

export type ButtonVariant =
  | 'default'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'destructive'
  | 'success';

export type ButtonSize = 'sm' | 'default' | 'lg' | 'icon';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  default:
    'bg-slate-900 text-white border border-slate-900 hover:bg-slate-800 shadow-xs',
  secondary:
    'bg-slate-100 text-slate-900 border border-slate-200 hover:bg-slate-200/80',
  outline:
    'bg-white text-slate-900 border border-slate-200 hover:bg-slate-50 hover:border-slate-300 shadow-2xs',
  ghost:
    'bg-transparent text-slate-700 border border-transparent hover:bg-slate-100 hover:text-slate-900',
  destructive:
    'bg-rose-600 text-white border border-rose-600 hover:bg-rose-700 shadow-xs',
  success:
    'bg-emerald-600 text-white border border-emerald-600 hover:bg-emerald-700 shadow-xs',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-xs rounded-lg',
  default: 'h-10 px-4 text-sm rounded-lg',
  lg: 'h-12 px-5 text-sm rounded-xl',
  icon: 'h-10 w-10 p-0 rounded-lg',
};

export interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', type = 'button', disabled, children, ...props }, ref) => {
    const shouldReduceMotion = useReducedMotion();

    return (
      <motion.button
        ref={ref}
        type={type}
        disabled={disabled}
        whileTap={disabled || shouldReduceMotion ? undefined : { scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 500, damping: 30, mass: 0.6 }}
        className={cn(
          'inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap transition-colors select-none cursor-pointer',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900/20 focus-visible:ring-offset-1',
          'disabled:pointer-events-none disabled:opacity-50',
          VARIANT_CLASSES[variant],
          SIZE_CLASSES[size],
          className
        )}
        {...props}
      >
        {children}
      </motion.button>
    );
  }
);
Button.displayName = 'Button';
