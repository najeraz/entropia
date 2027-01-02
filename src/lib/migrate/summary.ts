// SPDX-License-Identifier: GPL-3.0-only
/**
 * Summary option of "Continue in a new chat". Entropía cannot summarise: the
 * same AI of the open chat does. Entropía only writes the request in that
 * chat's message box (the person sends it) and, once the AI has answered,
 * reads the chat once on a click and carries the answer to the new chat.
 * Nothing is sent or read on its own.
 */
import type { Conversation } from '../conversation';
import { fillEditable } from './composer';
import { type Destination, destinationById } from './destinations';
import { fillPrompt } from './fill';
import { currentBranch } from './migrate';

/**
 * Opening sentence of the request in each UI language, lowercase and with
 * single spaces. The request has no visible tag: findSummary recognises it by
 * this sentence, so small edits elsewhere in the message do not matter.
 * tests/migrate.test.ts checks that each locale's request still contains its one.
 */
export const SUMMARY_REQUEST_OPENINGS = [
  'i want to continue this conversation in a new chat.',
  'quiero seguir esta conversación en un chat nuevo.',
  'quero continuar esta conversa em um chat novo.',
  'ich möchte dieses gespräch in einem neuen chat fortsetzen.',
  'この会話を新しいチャットで続けたいです。',
];

const normalize = (text: string) => text.toLowerCase().replace(/\s+/g, ' ');

/** True when the message is (an edit of) our summary request, in any language. */
export const isSummaryRequest = (text: string) => {
  const n = normalize(text);
  return SUMMARY_REQUEST_OPENINGS.some((o) => n.includes(o));
};

const visible = (el: Element) => (el as HTMLElement).getClientRects().length > 0;

/** The message box of the open chat, when the person can write in it now. */
export function findComposer(dest: Pick<Destination, 'selectors'>, doc: Document = document): HTMLElement | null {
  for (const sel of dest.selectors ?? []) {
    const el = Array.from(doc.querySelectorAll<HTMLElement>(sel)).find(visible);
    if (!el) continue;
    const off =
      el.getAttribute('aria-disabled') === 'true' ||
      el.getAttribute('contenteditable') === 'false' ||
      (el as HTMLTextAreaElement).disabled === true ||
      (el as HTMLTextAreaElement).readOnly === true;
    return off ? null : el;
  }
  return null;
}

/**
 * True when the open chat has a usable message box. The sites show no
 * dependable signal for "no messages left" (the box may stay enabled and fail
 * on send), so this only rules out what can be seen: no box, or a disabled one.
 */
export function canAskForSummary(platformId: string, doc: Document = document): boolean {
  const dest = destinationById(platformId);
  return !!dest && findComposer(dest, doc) !== null;
}

/** Writes the request in the open chat's box without sending it. True when it is there. */
export async function writeSummaryRequest(platformId: string, request: string): Promise<boolean> {
  const dest = destinationById(platformId);
  const box = dest && findComposer(dest);
  if (!dest || !box) return false;
  if (dest.fill) return fillEditable(box, request);
  return (await fillPrompt(dest.selectors ?? [], request, 3000, 0)).ok;
}

/** The AI's answer to our request, or null while there is none. */
export function findSummary(conv: Conversation): string | null {
  const branch = currentBranch(conv);
  const last = branch[branch.length - 1];
  const asked = branch[branch.length - 2];
  if (!last || last.role !== 'assistant' || !last.text.trim()) return null;
  if (!asked || asked.role !== 'user' || !isSummaryRequest(asked.text)) return null;
  return last.text.trim();
}

/** Text for the new chat: a short introduction and the summary. */
export function buildSummaryText(intro: string, summary: string): string {
  return `${intro}\n\n${summary}`;
}
