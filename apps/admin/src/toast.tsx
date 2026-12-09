import { useEffect, useState } from 'preact/hooks';

type Kind = 'info' | 'error';
type Toast = { id: number; msg: string; kind: Kind };

const listeners = new Set<(t: Toast[]) => void>();
let toasts: Toast[] = [];
let next = 1;

const emit = () => listeners.forEach((l) => l(toasts));

/** Show a toast; errors stay longer. Several can stack. */
export function showToast(msg: string, kind: Kind = 'info') {
  const id = next++;
  toasts = [...toasts.filter((x) => x.msg !== msg), { id, msg, kind }].slice(-3);
  emit();
  setTimeout(() => dismiss(id), kind === 'error' ? 6000 : 3000);
}

function dismiss(id: number) {
  toasts = toasts.filter((x) => x.id !== id);
  emit();
}

export function Toasts() {
  const [list, setList] = useState(toasts);
  useEffect(() => {
    listeners.add(setList);
    return () => void listeners.delete(setList);
  }, []);
  return (
    <div class="toasts" aria-live="polite">
      {list.map((x) => (
        <div key={x.id} class={`toast toast-${x.kind}`} role={x.kind === 'error' ? 'alert' : 'status'} onClick={() => dismiss(x.id)}>
          {x.msg}
        </div>
      ))}
    </div>
  );
}
