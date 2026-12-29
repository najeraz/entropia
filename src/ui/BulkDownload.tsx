// SPDX-License-Identifier: GPL-3.0-only
/**
 * "Update chats": the notice, progress and cancel of a bulk save. The Bulk
 * Download companion reads the chats and hands them to Entropía, which keeps
 * them in its store; this block only shows what happens, inside the panel.
 */
import { createPortal } from 'preact/compat';
import { useEffect, useRef, useState } from 'preact/hooks';
import { type BulkEntry, type BulkStatus, MAX_CHATS } from '@/lib/companion-protocol';
import { bulkAccept, bulkCancel, bulkStart, bulkStatus } from '@/lib/companion-status';
import { t } from '@/lib/i18n';

/** How much pink (percent) each dot has: cyan to pink and back around the ring, with nothing but mixes of the two. */
const PINK = [0, 30, 65, 100, 100, 65, 30];
/** Where each dot goes while the ring is scrambled (percent of the dot's own size). */
const SCATTER: [number, number][] = [[30, -60], [-95, 15], [70, 75], [-20, -125], [110, -20], [-70, 95], [10, 30]];

/**
 * The "updating" mark: seven dots in a ring that turns, scatter and come back
 * together (entropy and order). Plain CSS, 18 px by default; still when the
 * person asked for less motion.
 */
export function EntropySpinner({ size = 18 }: { size?: number }) {
  return (
    <span class="entropy" style={{ '--w': `${size}px` }} aria-hidden="true">
      {PINK.map((m, n) => {
        const a = (n / 7) * 2 * Math.PI;
        const [sx, sy] = SCATTER[n]!;
        const style = {
          '--m': `${m}%`,
          '--a': `${Math.round(Math.cos(a) * 215)}%`,
          '--b': `${Math.round(Math.sin(a) * 215)}%`,
          '--c': `${sx * 1.7}%`,
          '--d': `${sy * 1.7}%`,
        };
        return <i key={n} style={style} />;
      })}
    </span>
  );
}

/** One line saying how it ended, and what was left out and why. */
export function summary(s: BulkStatus, tooMany: number, withLeft = true): string[] {
  const lines: string[] = [];
  const left = s.total - s.done;
  if (s.state === 'done' && s.total > 0) lines.push(t('bulkDone', [String(s.done), String(s.total)]));
  if (s.state === 'cancelled') lines.push(t('bulkCancelled', [String(s.done), String(s.total)]));
  if (s.state === 'stopped') lines.push(t('bulkStopped', [s.error ?? '', String(s.done), String(s.total), String(left)]));
  if (s.skipped.length && withLeft) {
    const sites = [...new Set(s.skipped.map((x) => x.site))].join(', ');
    lines.push(t('bulkSkipped', [String(s.skipped.length), sites]));
  }
  if (tooMany > 0) lines.push(t('bulkTooMany', [String(tooMany + MAX_CHATS), String(MAX_CHATS)]));
  return lines;
}

export function BulkDownload({
  name,
  entries,
  onClose,
  onCurrent,
  headerSlot,
  noticeSlot,
}: {
  name: string;
  entries: BulkEntry[];
  onClose: () => void;
  /** Where the spinner goes while it runs: next to the panel's name, so nothing is covered. */
  headerSlot: HTMLElement | null;
  /** Where the notices and the result go: a row of their own that pushes the content down. */
  noticeSlot: HTMLElement | null;
  /** Tells which chat is being saved right now (null when none), to show it in the list. */
  onCurrent?: (chat: { platform: string; id: string } | null) => void;
}) {
  const [status, setStatus] = useState<BulkStatus | null>(null);
  const [missing, setMissing] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const started = useRef(false);

  const begin = async (s: BulkStatus) => {
    if (started.current || !entries.length) return;
    started.current = true;
    setStatus((await bulkStart(entries)) ?? s);
  };

  useEffect(() => {
    void bulkStatus().then((s) => {
      if (!s) return setMissing(true);
      setStatus(s);
      if (s.accepted) void begin(s);
    });
  }, []);

  const cur = status?.state === 'running' ? status.current : undefined;
  useEffect(() => {
    onCurrent?.(cur ?? null);
  }, [cur?.platform, cur?.id]);
  useEffect(() => () => onCurrent?.(null), []);

  // While it runs, ask for the progress every second.
  const running = status?.state === 'running';
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => void bulkStatus().then((s) => s && setStatus(s)), 1000);
    return () => clearInterval(id);
  }, [running]);

  const close = () => {
    if (running) void bulkCancel();
    onClose();
  };

  let body: preact.ComponentChildren = null;
  if (missing) body = <p class="error">{t('bulkNoCompanion')}</p>;
  else if (!entries.length) body = <p>{t('bulkEmpty')}</p>;
  else if (!status) body = <p>{t('bulkStarting')}</p>;
  else if (!status.accepted)
    body = (
      <>
        <p>
          <strong>{t('bulkNoticeTitle')}</strong>
        </p>
        <p>{t('bulkNoticeBody', String(MAX_CHATS))}</p>
        <label class="bulk-accept">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed((e.currentTarget as HTMLInputElement).checked)} />{' '}
          {t('bulkAccept')}
        </label>
        <button
          type="button"
          class="small"
          disabled={!agreed}
          onClick={async () => {
            const s = await bulkAccept();
            if (s) {
              setStatus(s);
              void begin(s);
            }
          }}
        >
          {t('bulkContinue')}
        </button>
      </>
    );
  else
    body = (
      <>
        {running ? null : (
          <>
            {summary(status, entries.length - MAX_CHATS).map((l) => (
              <p key={l}>{l}</p>
            ))}
          </>
        )}
      </>
    );

  const [detail, setDetail] = useState(false);
  useEffect(() => {
    if (!detail) return;
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setDetail(false);
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [detail]);

  // The spinner is a button like the panel's "?": it opens or closes the detail.
  const indicator =
    running && status ? (
      <button
        type="button"
        class="bulk-pill"
        aria-expanded={detail}
        aria-label={t('bulkProgress', [String(status.done), String(status.total)])}
        onClick={() => setDetail(!detail)}
      >
        <EntropySpinner />
        {status.total > 0 && (
          <span class="pill-count">
            {status.done}/{status.total}
          </span>
        )}
      </button>
    ) : null;

  const why = (l: BulkStatus['left'][number]) =>
    l.why === 'closed'
      ? t('bulkWhyClosed', l.detail ?? '')
      : l.why === 'error'
        ? l.detail
          ? t('bulkWhyError', l.detail)
          : t('bulkWhyError', '?')
        : l.why === 'notTried'
          ? t('bulkWhyNotTried')
          : t('bulkWhyCancelled');

  // The window of details: while it runs and, if it is still open, when it ends.
  const detailCard =
    status && detail && status.state !== 'idle' ? (
      <div class="bulk" role="region" aria-label={t('bulkTitle', name)}>
        <div class="bulk-head">
          <strong>{t('bulkTitle', name)}</strong>
          <button type="button" class="icon" aria-label={t('closePanel')} onClick={running ? () => setDetail(false) : close}>
            ×
          </button>
        </div>
        {running ? (
          <>
            <progress max={Math.max(status.total, 1)} value={status.done} />
            <p>{t('bulkProgress', [String(status.done), String(status.total)])}</p>
            <p class="hint">{t('bulkSlow')}</p>
            <button type="button" class="small" onClick={() => void bulkCancel().then((s) => s && setStatus(s))}>
              {t('cancel')}
            </button>
          </>
        ) : (
          summary(status, entries.length - MAX_CHATS, false).map((l) => <p key={l}>{l}</p>)
        )}
        {status.left.length > 0 && (
          <>
            <p class="hint">
              <strong>{t('bulkLeftTitle')}</strong>
            </p>
            <ul class="bulk-left">
              {status.left.map((l, i) => (
                <li key={i}>
                  <span class="left-title">{l.title || '—'}</span>
                  <span class="hint">{why(l)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    ) : null;

  const notice = detail && status && status.state !== 'idle'
    ? detailCard
    : running || (!body && !missing)
      ? null
      : (
        <div class="bulk" role="region" aria-label={t('downloadFolder')}>
          <div class="bulk-head">
            <strong>{t('bulkTitle', name)}</strong>
            <button type="button" class="icon" aria-label={t('closePanel')} onClick={close}>
              ×
            </button>
          </div>
          {body}
          {status && status.state !== 'running' && status.state !== 'idle' && status.left.length > 0 && (
            <button type="button" class="small" onClick={() => setDetail(true)}>
              {t('bulkDetails')}
            </button>
          )}
        </div>
      );

  return (
    <>
      {headerSlot && indicator && createPortal(indicator, headerSlot)}
      {noticeSlot && notice && createPortal(notice, noticeSlot)}
    </>
  );
}
