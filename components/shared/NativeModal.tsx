'use client';

import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export function NativeModal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      className={`m-auto w-[calc(100%-2rem)] ${maxWidth} rounded-2xl border border-gold/25 bg-white p-0 text-charcoal shadow-2xl`}
    >
      <div className="flex items-center justify-between border-b border-royal/10 px-6 py-4">
        <h1 id={titleId} className="font-serif text-xl font-bold text-midnight">
          {title}
        </h1>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="rounded-lg p-1.5 text-slate-500 hover:bg-royal/5 hover:text-midnight cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="p-6">{children}</div>
    </dialog>
  );
}
