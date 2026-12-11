import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  XCircle,
} from 'lucide-react';
import { useCallback, useState, type ReactNode } from 'react';
import { ToastContext, type ToastPayload, type ToastVariant } from './useToast';

interface ToastItem extends Required<Omit<ToastPayload, 'description'>> {
  id: string;
  description?: string;
}

const VARIANT_STYLES: Record<ToastVariant, string> = {
  info: 'border-cyan-500/40 bg-slate-900/95 text-cyan-100',
  success: 'border-emerald-500/40 bg-slate-900/95 text-emerald-100',
  warning: 'border-amber-500/40 bg-slate-900/95 text-amber-100',
  error: 'border-rose-500/40 bg-slate-900/95 text-rose-100',
};

const VARIANT_ICONS = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
} as const;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (payload: ToastPayload) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const durationMs = payload.durationMs ?? 4200;
      const item: ToastItem = {
        id,
        title: payload.title,
        description: payload.description,
        variant: payload.variant ?? 'info',
        durationMs,
      };
      setToasts((prev) => [...prev.slice(-3), item]);
      setTimeout(() => {
        dismiss(id);
      }, durationMs);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={{ pushToast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed right-4 bottom-20 z-50 flex w-full max-w-sm flex-col gap-2 sm:bottom-4"
      >
        {toasts.map((toast) => {
          const Icon = VARIANT_ICONS[toast.variant];
          return (
            <div
              key={toast.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 shadow-2xl backdrop-blur-md transition ${VARIANT_STYLES[toast.variant]}`}
            >
              <Icon className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0 flex-1 text-left">
                <p className="text-xs font-semibold">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 text-[11px] opacity-85">{toast.description}</p>
                )}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(toast.id)}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:outline-none"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
