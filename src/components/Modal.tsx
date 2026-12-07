import React from 'react';
import { Dialog, Sheet } from './ui';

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
  if (variant === 'sheet') {
    return (
      <Sheet
        open={open}
        onClose={onClose}
        titleId={titleId}
        side="right"
        dismissible={dismissible}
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
