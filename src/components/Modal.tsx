import React from 'react';
import { Dialog, Sheet } from './ui';
import { useViewportTier } from '../hooks/useViewportTier';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  titleId: string;
  variant?: 'dialog' | 'sheet';
  maxWidthClass?: string;
  dismissible?: boolean;
  children: React.ReactNode;
}

export function Modal({
  open,
  onClose,
  titleId,
  variant = 'dialog',
  maxWidthClass = 'max-w-[480px]',
  dismissible = true,
  children,
}: ModalProps) {
  const tier = useViewportTier();

  if (variant === 'sheet') {
    return (
      <Sheet
        open={open}
        onClose={onClose}
        titleId={titleId}
        side={tier === 'mobile' ? 'bottom' : 'right'}
        dismissible={dismissible}
        className={tier === 'mobile' ? 'rounded-t-3xl pb-[env(safe-area-inset-bottom)]' : undefined}
      >
        {children}
      </Sheet>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      titleId={titleId}
      maxWidthClass={maxWidthClass}
      dismissible={dismissible}
    >
      {children}
    </Dialog>
  );
}
