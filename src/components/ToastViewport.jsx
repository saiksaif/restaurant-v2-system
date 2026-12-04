import { useEffect } from "react";
import { IconAlertCircle, IconCircleCheck, IconX } from "@tabler/icons-react";

function ToastItem({ toast, dismiss }) {
  useEffect(() => {
    if (toast.persist || toast.duration === 0) return undefined;
    const timeout = window.setTimeout(() => dismiss(toast.id), toast.duration || 3000);
    return () => window.clearTimeout(timeout);
  }, [toast.id, toast.duration, toast.persist, dismiss]);

  const isError = toast.type === "error";
  const Icon = isError ? IconAlertCircle : IconCircleCheck;

  return (
    <div
      className={`pointer-events-auto flex w-full items-start gap-3 rounded-box border px-4 py-3 text-left shadow-lg backdrop-blur-sm animate-rise-in ${
        isError
          ? "border-error/35 bg-error/95 text-error-content"
          : "border-success/35 bg-success/95 text-success-content"
      } ${toast.onClick ? "cursor-pointer" : ""}`}
      role="status"
      onClick={toast.onClick}
    >
      <Icon className="mt-0.5 shrink-0" size={18} stroke={1.8} />
      <div className="min-w-0 flex-1 text-sm font-medium leading-5">{toast.text}</div>
      <button
        aria-label="Dismiss notification"
        className="btn btn-ghost btn-xs btn-square text-current hover:bg-black/10"
        type="button"
        onClick={(event) => {
          event.stopPropagation();
          dismiss(toast.id);
        }}
      >
        <IconX size={14} stroke={1.8} />
      </button>
    </div>
  );
}

export function ToastViewport({ toasts, dismiss }) {
  return (
    <div className="pointer-events-none fixed right-3 top-3 z-[1200] flex w-[min(360px,calc(100vw-1.5rem))] flex-col gap-2 sm:right-5 sm:top-5">
      {toasts.map((toast) => <ToastItem key={toast.id} toast={toast} dismiss={dismiss} />)}
    </div>
  );
}
