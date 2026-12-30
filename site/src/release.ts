/**
 * What the store has already approved, decided at build time.
 *
 * Text that describes a version, or a link to a store page, must not show before that version
 * is published. site-deploy.yml sets these from the GitHub releases (a release is published
 * only after the store serves its version), so merging the page into main early is safe.
 * Without the variables (local builds) only the published 1.0.0 is assumed.
 */
export const ENTROPIA_LIVE_VERSION: string = import.meta.env.PUBLIC_ENTROPIA_LIVE_VERSION || '1.0.0';
export const BULK_LIVE: boolean = import.meta.env.PUBLIC_BULK_LIVE === 'true';

const parts = (v: string) => v.split('.').map((n) => parseInt(n, 10) || 0);

/** True when Entropía `since` (for example '1.1.0') or a later version is live in the store. */
export function isLive(since: string): boolean {
  const a = parts(ENTROPIA_LIVE_VERSION);
  const b = parts(since);
  for (let i = 0; i < 3; i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  }
  return true;
}
