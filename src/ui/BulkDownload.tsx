// SPDX-License-Identifier: GPL-3.0-only
/**
 * "Download folder": the notice, progress, cancel and save of a bulk download.
 * The Bulk Download companion reads the chats and builds the zip; this block
 * only shows what it does, inside the panel.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { type BulkEntry, type BulkStatus, MAX_CHATS } from '@/lib/companion-protocol';
import { bulkAccept, bulkCancel, bulkStart, bulkStatus, bulkZip } from '@/lib/companion-status';
import { t } from '@/lib/i18n';

function saveZip(name: string, base64: string) {
  const bin = atob(base64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.style.display = 'none';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** One line saying how it ended, and what was left out and why. */
export function summary(s: BulkStatus, tooMany: number): string[] {
  const lines: string[] = [];
  const left = s.total - s.done;
  if (s.state === 'done' && s.total > 0) lines.push(t('bulkDone', [String(s.done), String(s.total)]));
  if (s.state === 'cancelled') lines.push(t('bulkCancelled', [String(s.done), String(s.total)]));
  if (s.state === 'stopped') lines.push(t('bulkStopped', [s.error ?? '', String(s.done), String(s.total), String(left)]));
  if (s.skipped.length) {
    const sites = [...new Set(s.skipped.map((x) => x.site))].join(', ');
    lines.push(t('bulkSkipped', [String(s.skipped.length), sites]));
  }
  if (tooMany > 0) lines.push(t('bulkTooMany', [String(tooMany + MAX_CHATS), String(MAX_CHATS)]));
  return lines;
}

export function BulkDownload({ name, entries, onClose }: { name: string; entries: BulkEntry[]; onClose: () => void }) {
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

  let body;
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
        {running ? (
          <>
            <progress max={Math.max(status.total, 1)} value={status.done} />
            <p>{t('bulkProgress', [String(status.done), String(status.total)])}</p>
            <button type="button" class="small" onClick={() => void bulkCancel().then((s) => s && setStatus(s))}>
              {t('cancel')}
            </button>
          </>
        ) : (
          <>
            {summary(status, entries.length - MAX_CHATS).map((l) => (
              <p key={l}>{l}</p>
            ))}
            {status.hasZip && (
              <button
                type="button"
                class="small"
                onClick={() => void bulkZip().then((z) => z?.ok && saveZip(z.name, z.base64))}
              >
                {t('bulkSave')}
              </button>
            )}
          </>
        )}
      </>
    );

  return (
    <div class="bulk" role="region" aria-label={t('downloadFolder')}>
      <div class="bulk-head">
        <strong>{t('bulkTitle', name)}</strong>
        <button type="button" class="icon" aria-label={t('closePanel')} onClick={close}>
          ×
        </button>
      </div>
      {body}
    </div>
  );
}
