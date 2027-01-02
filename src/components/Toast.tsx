import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useI18n } from "../i18n";
import { Icon } from "./Icon";

export type ToastKind = "success" | "error" | "info";
interface Toast { id: number; kind: ToastKind; message: string }
type Show = (message: string, kind?: ToastKind) => void;

const ToastContext = createContext<Show>(() => {});

/** Short messages that confirm an action worked (or say why it did not), shown over the page for a few seconds. */
export function useToast() {
  return useContext(ToastContext);
}

const DURATION: Record<ToastKind, number> = { success: 4000, info: 5000, error: 7000 };

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((all) => all.filter((toast) => toast.id !== id)), []);
  const show = useCallback<Show>((message, kind = "success") => {
    const id = nextId.current++;
    // Keep at most three on screen; the newest matters most.
    setToasts((all) => [...all.filter((toast) => toast.message !== message), { id, kind, message }].slice(-3));
  }, []);

  const value = useMemo(() => show, [show]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toasts" aria-live="polite" aria-relevant="additions">
        {toasts.map((toast) => <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />)}
      </div>
    </ToastContext.Provider>
  );
}

function ToastItem({ toast, onDismiss }: { toast: Toast; onDismiss: (id: number) => void }) {
  const { t } = useI18n();
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), DURATION[toast.kind]);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);
  const icon = toast.kind === "success" ? "success" : toast.kind === "error" ? "error" : "info";
  return (
    <div className={`toast toast-${toast.kind}`} role={toast.kind === "error" ? "alert" : "status"}>
      <Icon name={icon} />
      <p>{toast.message}</p>
      <button type="button" className="toast-close" onClick={() => onDismiss(toast.id)} aria-label={t("action.dismiss")}>
        <Icon name="close" size={18} />
      </button>
    </div>
  );
}
