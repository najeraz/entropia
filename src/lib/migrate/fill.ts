// SPDX-License-Identifier: GPL-3.0-only
/**
 * Puts text in a site's prompt box. It runs INSIDE the destination page
 * (chrome.scripting.executeScript serializes it), so it must not reference
 * anything outside its own body. It never presses send.
 *
 * Returns true when the box holds text afterwards.
 */
export async function fillPrompt(selectors: string[], text: string, timeoutMs: number): Promise<boolean> {
  const visible = (el: Element) => (el as HTMLElement).getClientRects().length > 0;
  const find = (): HTMLElement | null => {
    for (const sel of selectors) {
      const el = Array.from(document.querySelectorAll<HTMLElement>(sel)).find(visible);
      if (el) return el;
    }
    return null;
  };

  const deadline = Date.now() + timeoutMs;
  let box = find();
  while (!box && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 250));
    box = find();
  }
  if (!box) return false;

  const current = () => ('value' in box! ? (box as HTMLTextAreaElement).value : box!.innerText) ?? '';
  box.focus();

  if (box instanceof HTMLTextAreaElement || box instanceof HTMLInputElement) {
    // React-style controlled inputs ignore plain `.value =`: use the
    // prototype's setter and fire the input event they listen to.
    const proto = box instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(box, text);
    box.dispatchEvent(new Event('input', { bubbles: true }));
    return current().trim() !== '';
  }

  // Rich editors (Quill, ProseMirror): a paste event is handled by their own
  // paste logic, which also copes with very long text and line breaks.
  const data = new DataTransfer();
  data.setData('text/plain', text);
  box.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
  await new Promise((r) => setTimeout(r, 300));
  if (current().trim() === '') {
    box.focus();
    document.execCommand('insertText', false, text);
    await new Promise((r) => setTimeout(r, 300));
  }
  return current().trim() !== '';
}
