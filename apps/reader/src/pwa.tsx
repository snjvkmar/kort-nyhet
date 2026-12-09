import { useEffect, useState } from 'preact/hooks';
import { useRegisterSW } from 'virtual:pwa-register/preact';
import { strings } from '@kort-nyhet/shared/strings';

/** Chrome/Android/desktop install prompt; iOS has none (see the Mer page instead). */
type InstallPromptEvent = Event & { prompt(): Promise<void>; userChoice: Promise<unknown> };

const CARDS_BEFORE_CHIP = 5;
const DISMISSED_KEY = 'kn.install.dismissed';

let deferred: InstallPromptEvent | null = null;
const viewed = new Set<string>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e as InstallPromptEvent;
  notify();
});
window.addEventListener('appinstalled', () => {
  deferred = null;
  notify();
});

/** Called by the feed each time a card becomes the current one. */
export function noteCardViewed(id: string | undefined) {
  if (!id || viewed.has(id)) return;
  viewed.add(id);
  if (viewed.size === CARDS_BEFORE_CHIP) notify();
}

function dismissed() {
  try {
    return localStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

function useInstallChip() {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => void listeners.delete(l);
  }, []);
  const visible = !!deferred && viewed.size >= CARDS_BEFORE_CHIP && !dismissed();
  const install = async () => {
    const ev = deferred;
    deferred = null;
    notify();
    await ev?.prompt();
  };
  const dismiss = () => {
    try {
      localStorage.setItem(DISMISSED_KEY, '1');
    } catch {}
    notify();
  };
  return { visible, install, dismiss };
}

/** Service worker update prompt and install chip. Only the reader imports this. */
export function PwaNotices() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  const chip = useInstallChip();

  if (needRefresh) {
    return (
      <div class="pwa-region" role="status">
        <p class="toast pwa-toast">
          {strings.updateAvailable}
          <button type="button" class="toast-action" onClick={() => updateServiceWorker(true)}>
            {strings.updateNow}
          </button>
        </p>
      </div>
    );
  }
  if (!chip.visible) return null;
  return (
    <div class="pwa-region">
      <p class="install-chip">
        <button type="button" class="install-chip-main" onClick={chip.install}>
          {strings.installApp}
        </button>
        <button type="button" class="install-chip-close" onClick={chip.dismiss}>
          {strings.installDismiss}
        </button>
      </p>
    </div>
  );
}
