import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { IconX } from "@tabler/icons-react";

export function Modal({ open, title, children, actions, onClose, size = "max-w-2xl" }) {
  const titleId = useId();
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event) {
      if (event.key === "Escape") onCloseRef.current?.();
    }

    window.addEventListener("keydown", handleKeyDown);
    requestAnimationFrame(() => panelRef.current?.focus());

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[1000] grid place-items-end overflow-y-auto p-0 sm:place-items-center sm:p-6" role="presentation">
      <button
        aria-label="Close modal"
        className="fixed inset-0 cursor-default bg-neutral/55 backdrop-blur-[1px]"
        type="button"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        aria-labelledby={titleId}
        aria-modal="true"
        className={`relative z-10 max-h-[92vh] w-full overflow-y-auto rounded-t-box border border-base-300 bg-base-100 shadow-2xl outline-none sm:max-h-[min(86vh,760px)] sm:rounded-box ${size}`}
        role="dialog"
        tabIndex={-1}
      >
        <div className="sticky top-0 z-10 mb-4 flex items-start justify-between gap-3 border-b border-base-300 bg-base-100 px-4 py-3 sm:px-5 sm:py-4">
          <h3 id={titleId} className="text-lg font-semibold leading-6">{title}</h3>
          <button className="btn btn-ghost btn-sm btn-square" type="button" onClick={onClose} aria-label="Close modal">
            <IconX size={18} stroke={1.8} />
          </button>
        </div>
        <div className="px-4 pb-4 sm:px-5 sm:pb-5">
          {children}
          {actions ? <div className="modal-action flex-col gap-2 sm:flex-row">{actions}</div> : null}
        </div>
      </div>
    </div>,
    document.body
  );
}
