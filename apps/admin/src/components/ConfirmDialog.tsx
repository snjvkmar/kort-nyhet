import { useEffect, useRef } from 'preact/hooks';
import { strings } from '@kort-nyhet/shared/strings';

type Props = { title: string; body: string; confirmLabel: string; onConfirm: () => void; onClose: () => void };

/** Modal confirm using the native <dialog> (focus trap and Esc for free). */
export function ConfirmDialog({ title, body, confirmLabel, onConfirm, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} class="confirm" onClose={onClose} aria-labelledby="confirm-title">
      <h2 id="confirm-title">{title}</h2>
      <p>{body}</p>
      <div class="confirm-actions">
        <button type="button" class="btn" onClick={() => ref.current?.close()} autofocus>
          {strings.admin.cancel}
        </button>
        <button
          type="button"
          class="btn btn-danger"
          onClick={() => {
            onConfirm();
            ref.current?.close();
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
