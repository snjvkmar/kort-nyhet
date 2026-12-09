import { useEffect } from 'preact/hooks';
import { strings } from '@kort-nyhet/shared/strings';

const GUARD = 'knUnsavedGuard';

/**
 * While `dirty`, warn before leaving: the browser prompt on reload/close, a confirm on in-app
 * links (preact-iso has no navigation blocker, so catch link clicks first) and a confirm on the
 * browser back button. For back, a guard entry with the same URL is pushed: pressing back lands
 * on the real entry (same page, nothing changes), then we ask, and either go back once more or
 * push the guard again.
 */
export function useUnsavedGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const ask = () => confirm(strings.admin.editor.unsavedConfirm);
    let leaving = false;

    const onUnload = (e: BeforeUnloadEvent) => {
      if (leaving) return;
      e.preventDefault();
      e.returnValue = '';
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || a.origin !== location.origin) return;
      if (!ask()) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    const onPop = () => {
      if (leaving || history.state?.[GUARD]) return;
      if (ask()) {
        leaving = true;
        history.back();
      } else history.pushState({ [GUARD]: true }, '', location.href);
    };

    if (!history.state?.[GUARD]) history.pushState({ [GUARD]: true }, '', location.href);
    window.addEventListener('beforeunload', onUnload);
    window.addEventListener('popstate', onPop);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      window.removeEventListener('popstate', onPop);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty]);
}
