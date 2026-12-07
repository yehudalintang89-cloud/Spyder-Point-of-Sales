import * as React from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'motion/react';
import { cn } from '../../lib/cn';

export interface CardProps extends HTMLMotionProps<'div'> {
  interactive?: boolean;
  animateEntrance?: boolean;
  delay?: number;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, interactive = false, animateEntrance = false, delay = 0, ...props }, ref) => {
    const shouldReduceMotion = useReducedMotion();

    return (
      <motion.div
        ref={ref}
        initial={
          animateEntrance && !shouldReduceMotion
            ? { opacity: 0, y: 10, scale: 0.99 }
            : false
        }
        animate={
          animateEntrance && !shouldReduceMotion
            ? { opacity: 1, y: 0, scale: 1 }
            : undefined
        }
        whileHover={
          interactive && !shouldReduceMotion
            ? { y: -2, transition: { duration: 0.16, ease: [0.2, 0.7, 0.2, 1] } }
            : undefined
        }
        transition={{ duration: 0.24, delay, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          'bg-white text-slate-900 rounded-xl border border-slate-200 shadow-xs transition-colors',
          interactive && 'hover:border-slate-300 hover:shadow-md',
          className
        )}
        {...props}
      />
    );
  }
);
Card.displayName = 'Card';

export const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex flex-col gap-1.5 p-4 sm:p-5', className)} {...props} />
  )
);
CardHeader.displayName = 'CardHeader';

export const CardTitle = React.forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h3
      ref={ref}
      className={cn('font-semibold text-base sm:text-lg leading-snug tracking-tight text-slate-900', className)}
      {...props}
    />
  )
);
CardTitle.displayName = 'CardTitle';

export const CardDescription = React.forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ className, ...props }, ref) => (
    <p ref={ref} className={cn('text-xs sm:text-sm text-slate-500', className)} {...props} />
  )
);
CardDescription.displayName = 'CardDescription';

export const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('p-4 sm:p-5 pt-0', className)} {...props} />
  )
);
CardContent.displayName = 'CardContent';

export const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex items-center p-4 sm:p-5 pt-0', className)} {...props} />
  )
);
CardFooter.displayName = 'CardFooter';
