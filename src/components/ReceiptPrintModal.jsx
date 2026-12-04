import { useEffect, useMemo, useState } from "react";
import { IconCheck, IconPrinter } from "@tabler/icons-react";
import { Modal } from "./Modal";
import { printReceiptViaWebUsb, receiptText } from "../lib/receiptPrinter";

const CLOSE_AFTER_SECONDS = 20;

export function ReceiptPrintModal({ open, receipt, onClose, flash }) {
  const [remaining, setRemaining] = useState(CLOSE_AFTER_SECONDS);
  const receiptData = receipt?.data;
  const preview = useMemo(() => receiptData ? receiptText(receiptData) : receipt?.text || "", [receiptData, receipt?.text]);

  useEffect(() => {
    if (!open) return undefined;
    setRemaining(CLOSE_AFTER_SECONDS);
    const interval = window.setInterval(() => {
      setRemaining((value) => {
        if (value <= 1) {
          window.clearInterval(interval);
          onClose();
          return 0;
        }
        return value - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [open, onClose]);

  async function handlePrintCopy() {
    onClose();
    try {
      if (!receiptData) throw new Error("Receipt data is not available for printing.");
      await printReceiptViaWebUsb(receiptData);
      flash?.("Print copy sent to thermal printer.");
    } catch (err) {
      flash?.(err.message, true);
    }
  }

  return (
    <Modal
      open={open && Boolean(preview)}
      title="Receipt"
      onClose={onClose}
      size="max-w-md"
      actions={(
        <button className="btn btn-primary w-full sm:w-auto" type="button" onClick={handlePrintCopy}>
          <IconPrinter size={16} stroke={1.8} />
          Print Copy
        </button>
      )}
    >
      <div className="grid gap-3">
        <div className="alert alert-success items-start">
          <IconCheck size={20} stroke={1.8} />
          <div>
            <div className="font-semibold">Receipt printed successfully</div>
            <div className="text-xs opacity-75">Closing in {remaining}s</div>
          </div>
        </div>
        <div className="rounded-box border border-base-300 bg-base-200/50 p-3">
          <pre className="max-h-[52vh] overflow-auto whitespace-pre-wrap break-words font-mono text-[12px] leading-relaxed text-base-content">{preview}</pre>
        </div>
      </div>
    </Modal>
  );
}
