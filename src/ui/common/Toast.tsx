import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

// Short status messages ("Plan saved.") announced to screen readers too.

type ShowFn = (message: string, kind?: 'ok' | 'error') => void;
const Ctx = createContext<ShowFn | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; kind: 'ok' | 'error' } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback<ShowFn>((message, kind = 'ok') => {
    setToast({ message, kind });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), 4000);
  }, []);
  return (
    <Ctx.Provider value={show}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {toast && <div className={`toast toast-${toast.kind}`}>{toast.message}</div>}
      </div>
    </Ctx.Provider>
  );
}

export function useToast(): ShowFn {
  const v = useContext(Ctx);
  if (!v) throw new Error('useToast must be used inside ToastProvider');
  return v;
}
