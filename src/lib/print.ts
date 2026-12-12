// SPDX-License-Identifier: GPL-3.0-only
/**
 * Hands a conversation from the content script to the print page
 * (print.html), which shows it and opens Chrome's "Save as PDF" dialog. The
 * content script can't open extension pages, so the service worker does it:
 * it stores the conversation in storage.session (in memory, cleared when the
 * browser closes) and opens the tab with the key in the hash.
 */
import { browser, storage } from '#imports';
import type { Conversation } from './conversation';

export const PRINT_MESSAGE = 'entropia:print';

export interface PrintRequest {
  type: typeof PRINT_MESSAGE;
  conversation: Conversation;
}

export const printKey = (id: string) => `session:print:${id}` as const;

/** Content script → service worker. */
export async function requestPrint(conversation: Conversation): Promise<void> {
  const msg: PrintRequest = { type: PRINT_MESSAGE, conversation };
  const res = (await browser.runtime.sendMessage(msg)) as { ok?: boolean; error?: string } | undefined;
  if (!res?.ok) throw new Error(res?.error ?? 'print failed');
}

/** Service worker: stores the conversation and opens print.html. */
export async function openPrintTab(conversation: Conversation, openerTabId?: number): Promise<void> {
  const id = crypto.randomUUID();
  await storage.setItem(printKey(id), conversation);
  await browser.tabs.create({
    url: `${browser.runtime.getURL('/print.html')}#${id}`,
    openerTabId,
  });
}

/** print.html: reads the conversation and deletes it (single use). */
export async function takePrintJob(id: string): Promise<Conversation | null> {
  if (!id) return null;
  const conv = await storage.getItem<Conversation>(printKey(id));
  await storage.removeItem(printKey(id));
  return conv;
}
