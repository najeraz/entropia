// SPDX-License-Identifier: GPL-3.0-only
/**
 * The other end of a migration: this page was opened by "Migrate chat" (a
 * one-time code in the URL). Fills the message box with the waiting text,
 * never sends it, and deletes the text from storage. If the box cannot be
 * filled, the text stays in memory and a button copies it.
 */
import { useEffect, useState } from 'preact/hooks';
import type { PlatformAdapter } from '@/lib/platforms/types';
import { destinationById } from '@/lib/migrate/destinations';
import { arrivalNonce, isFresh, pendingItem } from '@/lib/migrate/handoff';
import { t } from '@/lib/i18n';

type Arrival =
  | { status: 'none' }
  | { status: 'working' }
  | { status: 'filled' }
  | { status: 'failed'; text: string }
  | { status: 'copied' };

const FILL_TIMEOUT_MS = 20_000;
/** How long a confirmation stays (the import result uses the same). */
const NOTICE_MS = 4000;

export function useArrival(adapter: PlatformAdapter, onArrive: () => void): [Arrival, () => void] {
  const [state, setState] = useState<Arrival>({ status: arrivalNonce ? 'working' : 'none' });
  useEffect(() => {
    if (!arrivalNonce) return;
    let alive = true;
    (async () => {
      const pending = await pendingItem.getValue();
      if (!pending || pending.nonce !== arrivalNonce || pending.dest !== adapter.id || !isFresh(pending)) {
        if (alive) setState({ status: 'none' });
        return;
      }
      // The text is read; from here on it only lives in this page.
      await pendingItem.setValue(null);
      onArrive();
      // Leave the URL as the site expects it.
      history.replaceState(history.state, '', location.href.replace(/#entropia-[a-z0-9]+/, ''));
      const dest = destinationById(pending.dest);
      const until = Date.now() + FILL_TIMEOUT_MS;
      while (alive && Date.now() < until) {
        if (await dest?.fill?.(pending.text)) {
          if (alive) setState({ status: 'filled' });
          return;
        }
        await new Promise((r) => setTimeout(r, 500));
      }
      if (alive) setState({ status: 'failed', text: pending.text });
    })();
    return () => {
      alive = false;
    };
  }, [adapter]);
  // The confirmations go away by themselves, like the import result; the
  // failure (with its copy button) stays because the person needs it.
  useEffect(() => {
    if (state.status !== 'filled' && state.status !== 'copied') return;
    const timer = setTimeout(() => setState({ status: 'none' }), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [state.status]);
  const copy = () => {
    if (state.status !== 'failed') return;
    navigator.clipboard.writeText(state.text).then(
      () => setState({ status: 'copied' }),
      () => undefined,
    );
  };
  return [state, copy];
}

export function ArrivalNotice({ state, copy }: { state: Arrival; copy: () => void }) {
  if (state.status === 'none') return null;
  if (state.status === 'working') return <p class="arrival">{t('migrateArriving')}</p>;
  if (state.status === 'filled') return <p class="arrival ok">{t('migrateFilled')}</p>;
  if (state.status === 'copied') return <p class="arrival ok">{t('migrateCopied')}</p>;
  return (
    <div class="arrival warn" role="alert">
      <p>{t('migrateFailed')}</p>
      <button type="button" class="small" onClick={copy}>
        {t('migrateCopy')}
      </button>
    </div>
  );
}
