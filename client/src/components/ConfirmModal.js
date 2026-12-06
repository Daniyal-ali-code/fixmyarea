"use client";

import Modal from "./Modal";
import { btnDanger, btnSecondary } from "./ui";

// Destructive-action confirmation. Every delete in the app goes
// through this modal — no window.confirm, no inline expanders.
export default function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = "Delete",
  busy = false,
  onConfirm,
  onClose,
}) {
  if (!open) return null;
  return (
    <Modal onClose={onClose} label={title}>
      <h2 className="text-base font-medium tracking-tight text-slate-900 dark:text-white">
        {title}
      </h2>
      <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        {message}
      </p>
      <div className="mt-5 flex gap-2 justify-end">
        <button type="button" onClick={onClose} disabled={busy} className={btnSecondary}>
          Cancel
        </button>
        <button type="button" onClick={onConfirm} disabled={busy} className={btnDanger}>
          {busy ? "Working…" : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
