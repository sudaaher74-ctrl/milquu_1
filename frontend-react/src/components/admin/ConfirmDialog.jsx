import { useState } from 'react';

/** Asks on the page before something that is hard to undo. One click acts once. */
const ConfirmDialog = ({ title, children, confirmLabel, onConfirm, onClose }) => {
  const [busy, setBusy] = useState(false);
  const confirm = async () => {
    setBusy(true);
    try { await onConfirm(); } finally { onClose(); }
  };
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" className="bg-white rounded-2xl shadow-xl w-full max-w-sm p-6">
        <h2 id="confirm-title" className="text-lg font-bold">{title}</h2>
        <p className="text-sm text-gray-600 mt-2 break-words">{children}</p>
        <div className="flex justify-end gap-3 mt-5">
          <button type="button" onClick={onClose} disabled={busy} className="px-4 py-2 text-gray-500 hover:bg-gray-100 rounded-lg">Go back</button>
          <button type="button" onClick={confirm} disabled={busy} className="px-4 py-2 bg-red-600 text-white rounded-lg disabled:opacity-60">{busy ? 'Saving…' : confirmLabel}</button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialog;
