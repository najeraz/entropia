// SPDX-License-Identifier: GPL-3.0-only
/**
 * Puts a text in the message box of a site, without sending it. Rich editors
 * (ProseMirror and similar) take a paste event; plain text boxes take a value.
 * Used by the destinations that run as a content script (Claude, ChatGPT).
 * Destinations injected with chrome.scripting must not import this file: their
 * `fill` has to be self-contained.
 */
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const hasText = (el: HTMLElement) =>
  (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement ? el.value : el.textContent ?? '').trim() !== '';

/** First element matching any of the selectors, in order. */
export function firstMatch(selectors: string[]): HTMLElement | null {
  for (const s of selectors) {
    const el = document.querySelector<HTMLElement>(s);
    if (el) return el;
  }
  return null;
}

/** True when the text ended up in the box. */
export async function fillEditable(el: HTMLElement, text: string): Promise<boolean> {
  el.focus();
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement) {
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set;
    setter?.call(el, text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return el.value === text;
  }
  const data = new DataTransfer();
  data.setData('text/plain', text);
  el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  await sleep(200);
  if (hasText(el)) return true;
  document.execCommand('insertText', false, text);
  await sleep(200);
  return hasText(el);
}
