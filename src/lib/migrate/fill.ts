// SPDX-License-Identifier: GPL-3.0-only
/**
 * Puts text in a site's prompt box. It runs INSIDE the destination page
 * (chrome.scripting.executeScript serializes it), so it must not reference
 * anything outside its own body. It never presses send.
 *
 * Signed-in sites (Gemini) keep starting up after the box first appears and
 * may redraw or replace it, wiping what was typed. So after filling it keeps
 * watching the box for a few seconds and fills again if the text vanished
 * or the box was replaced. A page navigation kills this script; the caller
 * then injects it again.
 *
 * Returns true when the box held the text for the whole watch.
 */
export async function fillPrompt(selectors: string[], text: string, timeoutMs: number): Promise<boolean> {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const visible = (el: Element) => (el as HTMLElement).getClientRects().length > 0;
  const find = (): HTMLElement | null => {
    for (const sel of selectors) {
      const el = Array.from(document.querySelectorAll<HTMLElement>(sel)).find(visible);
      if (el) return el;
    }
    return null;
  };
  const current = (box: HTMLElement) =>
    ('value' in box ? (box as HTMLTextAreaElement).value : box.innerText) ?? '';

  const fillOnce = async (box: HTMLElement): Promise<boolean> => {
    box.focus();
    if (box instanceof HTMLTextAreaElement || box instanceof HTMLInputElement) {
      // React-style controlled inputs ignore plain `.value =`: use the
      // prototype's setter and fire the input event they listen to.
      const proto = box instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(box, text);
      box.dispatchEvent(new Event('input', { bubbles: true }));
      return current(box).trim() !== '';
    }
    // Rich editors (Quill, ProseMirror): a paste event is handled by their
    // own paste logic, which also copes with very long text and line breaks.
    const data = new DataTransfer();
    data.setData('text/plain', text);
    box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    await sleep(300);
    if (current(box).trim() === '') {
      box.focus();
      document.execCommand('insertText', false, text);
      await sleep(300);
    }
    return current(box).trim() !== '';
  };

  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const box = find();
    if (!box) {
      await sleep(250);
      continue;
    }
    if (!(await fillOnce(box))) {
      await sleep(500);
      continue;
    }
    // Watch: the text must still be there, in a box still on the page.
    let stable = true;
    for (let i = 0; i < 12; i++) {
      await sleep(250);
      if (!box.isConnected || current(box).trim() === '') {
        stable = false;
        break;
      }
    }
    if (stable) return true;
  }
  return false;
}
