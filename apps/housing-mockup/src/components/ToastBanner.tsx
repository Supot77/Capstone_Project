import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useHousing } from '../context/HousingContext';

export const ToastBanner: React.FC = () => {
  const { toast, dismissToast } = useHousing();
  if (!toast) return null;

  const toneMap = {
    success: {
      box: 'border-emerald-300 bg-emerald-50 text-emerald-950',
      Icon: CheckCircle2
    },
    error: {
      box: 'border-red-300 bg-red-50 text-red-950',
      Icon: XCircle
    },
    warning: {
      box: 'border-orange-300 bg-orange-50 text-orange-950',
      Icon: AlertTriangle
    },
    info: {
      box: 'border-slate-300 bg-white text-slate-900',
      Icon: Info
    }
  }[toast.tone];

  const Icon = toneMap.Icon;

  return (
    <div
      className="fixed bottom-4 left-4 right-4 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-[min(28rem,calc(100vw-2rem))] z-60 pointer-events-none no-print"
      role="status"
      aria-live="polite"
    >
      <div
        className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border shadow-lg animate-modal-in ${toneMap.box}`}
      >
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>{toast.message}</span>
        </div>
        <button
          type="button"
          onClick={dismissToast}
          className="shrink-0 w-11 h-11 rounded-lg inline-flex items-center justify-center hover:bg-black/5"
          aria-label="ปิดการแจ้งเตือน"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
};
