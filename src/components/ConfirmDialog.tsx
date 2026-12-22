import { useId, useRef } from 'react';
import { useModalFocus } from '../hooks/useModalFocus';

interface Props {
  title: string;
  note: string;
  cancelLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
  /** Destructive actions confirm in red; others in the accent color. */
  tone?: 'danger' | 'accent';
}

export function ConfirmDialog({
  title,
  note,
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
  tone = 'danger',
}: Props) {
  const id = useId();
  const cancel = useRef<HTMLButtonElement>(null);
  // Start on Cancel so Enter or Space cannot delete progress by accident.
  const { panel, onKeyDown, backdrop } = useModalFocus(onCancel, cancel);
  return (
    <div className="dialog-backdrop" {...backdrop}>
      <div ref={panel} className="dialog" role="alertdialog" aria-modal="true" aria-labelledby={`${id}-title`} aria-describedby={`${id}-note`} onKeyDown={onKeyDown}>
        <h2 id={`${id}-title`}>{title}</h2>
        <p id={`${id}-note`}>{note}</p>
        <div className="dialog-actions">
          <button ref={cancel} type="button" className="btn btn-secondary sm" onClick={onCancel}>{cancelLabel}</button>
          <button type="button" className={`btn btn-primary sm${tone === 'danger' ? ' dialog-danger' : ''}`} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
