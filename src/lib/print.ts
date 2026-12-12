// SPDX-License-Identifier: GPL-3.0-only
/**
 * Paso de una conversación desde el content script a la página de impresión
 * (print.html), que la muestra y abre el diálogo "Guardar como PDF" de Chrome.
 * El content script no puede abrir páginas de la extensión, así que lo hace el
 * service worker: guarda la conversación en storage.session (memoria, se borra
 * al cerrar el navegador) y abre la pestaña con la clave en el hash.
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

/** Service worker: guarda la conversación y abre print.html. */
export async function openPrintTab(conversation: Conversation, openerTabId?: number): Promise<void> {
  const id = crypto.randomUUID();
  await storage.setItem(printKey(id), conversation);
  await browser.tabs.create({
    url: `${browser.runtime.getURL('/print.html')}#${id}`,
    openerTabId,
  });
}

/** print.html: lee la conversación y la borra (se usa una sola vez). */
export async function takePrintJob(id: string): Promise<Conversation | null> {
  if (!id) return null;
  const conv = await storage.getItem<Conversation>(printKey(id));
  await storage.removeItem(printKey(id));
  return conv;
}
