// SPDX-License-Identifier: GPL-3.0-only
/**
 * "Continue in a new chat": split button + menu. The main part carries the chat to a new
 * one with what is selected (default: the site you are on, the full text, or
 * the last messages when it does not fit); the arrow opens the menu to change
 * the destination or what is carried. The light only changes its emphasis.
 */
import { keepCopyFromRead } from './Copies';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Conversation } from '@/lib/conversation';
import type { PlatformAdapter } from '@/lib/platforms/types';
import type { ChatLevel } from '@/lib/long-chat';
import { formatTokens } from '@/lib/long-chat';
import { DESTINATIONS, type Destination } from '@/lib/migrate/destinations';
import { type Scope, type TransferOptions, transferOptions } from '@/lib/migrate/migrate';
import { startMigration } from '@/lib/migrate/handoff';
import { migrationLabels } from '@/lib/migrate/labels';
import { buildSummaryText, canAskForSummary, findSummary, writeSummaryRequest } from '@/lib/migrate/summary';
import { t } from '@/lib/i18n';

type Read = { status: 'idle' } | { status: 'busy' } | { status: 'error'; message: string };

export function MigrateButton({
  adapter,
  chatId,
  title: title_,
  level,
}: {
  adapter: PlatformAdapter;
  chatId: string;
  title: string;
  level: ChatLevel;
}) {
  const [destId, setDestId] = useState<string>(adapter.id);
  const [scope, setScope] = useState<Scope | 'summary' | null>(null);
  // Summary: the request is in the chat's box and the AI has not been taken yet.
  const [asked, setAsked] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [conv, setConv] = useState<Conversation | null>(null);
  const [read, setRead] = useState<Read>({ status: 'idle' });
  const root = useRef<HTMLDivElement>(null);

  // A different chat starts over.
  useEffect(() => {
    setConv(null);
    setScope(null);
    setAsked(false);
    setNote(null);
    setOpen(false);
    setRead({ status: 'idle' });
  }, [chatId, adapter]);

  // Click anywhere else closes the menu.
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (!e.composedPath().includes(root.current as EventTarget)) setOpen(false);
    };
    document.addEventListener('pointerdown', close, true);
    return () => document.removeEventListener('pointerdown', close, true);
  }, [open]);

  const dest = DESTINATIONS.find((d) => d.id === destId && d.ready) ?? DESTINATIONS[0]!;
  const labels = migrationLabels(conv?.assistantName ?? adapter.name);
  const options: TransferOptions | null = conv ? transferOptions(conv, labels, dest) : null;
  // Full text when it fits; otherwise the last messages, unless the person chose.
  const effective: Scope | 'summary' = scope ?? (options && !options.fits ? 'recent' : 'full');
  // Only when the open chat has a message box the person can write in (read each time the menu draws).
  const askable = canAskForSummary(adapter.id);

  const load = async (): Promise<Conversation | null> => {
    if (conv) return conv;
    if (read.status === 'busy') return null;
    setRead({ status: 'busy' });
    try {
      const fetched = await adapter.fetchConversation(chatId);
      void keepCopyFromRead(adapter, chatId, fetched);
      const full = { ...fetched, title: fetched.title || title_ };
      setConv(full);
      setRead({ status: 'idle' });
      return full;
    } catch (e) {
      setRead({ status: 'error', message: e instanceof Error ? e.message : String(e) });
      return null;
    }
  };

  const goSummary = async () => {
    setNote(null);
    if (!asked) {
      if (!(await writeSummaryRequest(adapter.id, t('migrateSummaryRequest')))) {
        setNote(t('migrateSummaryNoBox'));
        return;
      }
      setAsked(true);
      setNote(t('migrateSummaryAsked'));
      setOpen(false);
      return;
    }
    // One read, on this click: the answer is the last message, right after our request.
    setRead({ status: 'busy' });
    try {
      const fresh = await adapter.fetchConversation(chatId);
      setRead({ status: 'idle' });
      const summary = findSummary(fresh);
      if (!summary) {
        setNote(t('migrateSummaryWaiting'));
        return;
      }
      const title = fresh.title || title_;
      await startMigration(dest, buildSummaryText(t('migrateSummaryIntro', [fresh.assistantName, title || t('untitledChat')]), summary));
      setAsked(false);
      setNote(null);
      setOpen(false);
    } catch (e) {
      setRead({ status: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  };

  const go = async () => {
    if (effective === 'summary' && askable) return goSummary();
    const c = await load();
    if (!c) return;
    const opts = transferOptions(c, labels, dest);
    const use = scope === 'full' || scope === 'recent' ? scope : opts.fits ? 'full' : 'recent';
    const transfer = use === 'full' ? opts.full : opts.recent;
    try {
      await startMigration(dest, transfer.text);
      setOpen(false);
    } catch (e) {
      setRead({ status: 'error', message: e instanceof Error ? e.message : String(e) });
    }
  };

  const toggleMenu = () => {
    const next = !open;
    setOpen(next);
    if (next) void load();
  };

  const busy = read.status === 'busy';
  const label = dest.id === adapter.id ? t('migrateShort') : t('migrateButton', dest.name);
  return (
    <div class="migrate" ref={root}>
      <div class="split">
        <button
          type="button"
          title={t('migrateButton', dest.name)}
          class={`split-main ${level === 'yellow' || level === 'red' ? 'level-' + level : ''}`}
          disabled={busy}
          onClick={go}
        >
          {busy ? t('migrateReading') : effective === 'summary' && asked ? t('migrateSummaryTake') : label}
        </button>
        <button
          type="button"
          class={`split-arrow ${level === 'yellow' || level === 'red' ? 'level-' + level : ''}`}
          aria-label={t('migrateMenu')}
          aria-expanded={open}
          onClick={toggleMenu}
        >
          {open ? '▴' : '▾'}
        </button>
      </div>
      {open && (
        <div class="menu" role="menu">
          <div class="menu-head">{t('migrateTo')}</div>
          {DESTINATIONS.map((d) => (
            <DestinationItem
              key={d.id}
              dest={d}
              selected={d.id === dest.id}
              here={d.id === adapter.id}
              onPick={() => setDestId(d.id)}
            />
          ))}
          <div class="menu-sep" />
          <div class="menu-head">{t('migrateWhat')}</div>
          <ScopeItem
            checked={effective === 'full'}
            disabled={!!options && !options.fits}
            label={t('migrateFull')}
            hint={
              options
                ? options.fits
                  ? `~${formatTokens(options.full.tokens)}`
                  : t('migrateNoFit', formatTokens(options.full.tokens))
                : '…'
            }
            onPick={() => setScope('full')}
          />
          <ScopeItem
            checked={effective === 'recent'}
            label={t('migrateRecent')}
            hint={options ? `~${formatTokens(options.recent.tokens)}` : '…'}
            onPick={() => setScope('recent')}
          />
          <ScopeItem
            checked={effective === 'summary'}
            disabled={!askable}
            label={t('migrateSummary')}
            hint={askable ? t('migrateSummaryHint') : t('migrateSummaryOff')}
            onPick={() => setScope('summary')}
          />
          {options && effective === 'recent' && options.recent.omitted > 0 && (
            <p class="menu-note warn">⚠ {t('migrateOmitted')}</p>
          )}
          {options && effective === 'full' && <p class="menu-note ok">✓ {t('migrateFits', dest.name)}</p>}
          {conv?.partial && <p class="menu-note warn">⚠ {t('exportPartial')}</p>}
          <p class="menu-note">{t('migrateHow')}</p>
        </div>
      )}
      {note && <p class="export-status">{note}</p>}
      {read.status === 'error' && (
        <p class="export-status error" role="alert">
          {t('migrateError', [read.message, adapter.site])}
        </p>
      )}
    </div>
  );
}

function DestinationItem({
  dest,
  selected,
  here,
  onPick,
}: {
  dest: Destination;
  selected: boolean;
  here: boolean;
  onPick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={selected}
      class={dest.ready ? 'menu-item' : 'menu-item off'}
      disabled={!dest.ready}
      onClick={onPick}
    >
      <span>
        <span class="tick">{selected ? '✓' : ''}</span>
        {dest.name}
        {here && dest.ready && <small> {t('migrateThisSite')}</small>}
      </span>
      {!dest.ready && <small>{t('migrateSoon')}</small>}
    </button>
  );
}

function ScopeItem({
  checked,
  disabled,
  label,
  hint,
  onPick,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  hint: string;
  onPick?: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={checked}
      class={disabled ? 'menu-item off' : 'menu-item'}
      disabled={disabled}
      onClick={onPick}
    >
      <span>
        <span class="tick">{checked ? '✓' : ''}</span>
        {label}
      </span>
      <small>{hint}</small>
    </button>
  );
}
