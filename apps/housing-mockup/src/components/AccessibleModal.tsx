import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface AccessibleModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}

export const AccessibleModal: React.FC<AccessibleModalProps> = ({
  open,
  title,
  onClose,
  children,
  footer,
  maxWidthClass = 'max-w-xl'
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    openerRef.current = document.activeElement as HTMLElement | null;
    document.body.classList.add('overflow-hidden');

    // Focus first interactive field inside modal body, or the close button
    const dialog = dialogRef.current;
    if (dialog) {
      const firstField = dialog.querySelector<HTMLElement>(
        '[data-modal-body] input:not([disabled]), [data-modal-body] select:not([disabled]), [data-modal-body] textarea:not([disabled])'
      );
      if (firstField) firstField.focus();
      else dialog.querySelector<HTMLElement>('[data-modal-close]')?.focus();
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialog) {
        const focusables = Array.from(
          dialog.querySelectorAll<HTMLElement>(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.classList.remove('overflow-hidden');
      if (openerRef.current && openerRef.current.isConnected) {
        openerRef.current.focus();
      } else {
        document.getElementById('main-content')?.focus({ preventScroll: true });
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="accessible-modal-title"
        className={`w-full ${maxWidthClass} bg-white rounded-2xl shadow-2xl border border-slate-200 animate-modal-in overflow-hidden`}
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4 bg-white">
          <h2 id="accessible-modal-title" className="text-lg font-bold text-slate-900">
            {title}
          </h2>
          <button
            type="button"
            data-modal-close
            onClick={onClose}
            className="btn-secondary px-3 py-1.5 text-sm"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>ปิด</span>
          </button>
        </div>
        <div data-modal-body className="px-6 py-5 max-h-[70dvh] overflow-y-auto custom-scroll">
          {children}
        </div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};
