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
 * Returns whether the box held the text for the whole watch, plus a short
 * report of what it saw (shown on the migration page when something fails,
 * since the real sites can't be inspected from here).
 */
export async function fillPrompt(
  selectors: string[],
  text: string,
  timeoutMs: number,
  /** How long to keep watching the box after it is filled; 0 = fill once and leave. */
  watchMs = 3000,
): Promise<{ ok: boolean; log: string[] }> {
  const log: string[] = [];
  const note = (m: string) => log.push(`${Math.round(performance.now())}ms ${m}`);
  const describe = (el: Element) => {
    const h = el as HTMLElement;
    return `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${String(el.className).slice(0, 40)} role=${el.getAttribute('role')} aria=${el.getAttribute('aria-label')} ce=${el.getAttribute('contenteditable')} rects=${h.getClientRects().length}`;
  };
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const visible = (el: Element) => (el as HTMLElement).getClientRects().length > 0;
  const find = (): HTMLElement | null => {
    for (const sel of selectors) {
      const el = Array.from(document.querySelectorAll<HTMLElement>(sel)).find(visible);
      if (el) return el;
    }
    // Last resort when the site changed its markup: the only visible
    // message-like box on the page.
    const generic = Array.from(
      document.querySelectorAll<HTMLElement>('[contenteditable="true"][role="textbox"], textarea'),
    ).filter(visible);
    return generic.length === 1 ? generic[0]! : null;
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
    // Start from an empty box: a failed earlier try may have left text there
    // (or the site may prefill it), and a paste adds to what is in the box.
    if (current(box).trim() !== '') {
      document.execCommand('selectAll');
      document.execCommand('delete');
      await sleep(100);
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

  // The person pressing a key or clicking after the fill is theirs to act on: Enter or the send
  // button empties the box, and that is not the page wiping it. Only real (trusted) events count,
  // so a script of the page cannot stop the watch.
  let personActed = false;
  const onPerson = (e: Event) => {
    if (e.isTrusted) personActed = true;
  };
  const listen = (on: boolean) =>
    ['keydown', 'pointerdown'].forEach((type) =>
      on ? document.addEventListener(type, onPerson, true) : document.removeEventListener(type, onPerson, true),
    );
  listen(true);
  try {
    return await run();
  } finally {
    listen(false);
  }

  async function run(): Promise<{ ok: boolean; log: string[] }> {
  note(`start ${location.href} ready=${document.readyState}`);
  const deadline = Date.now() + timeoutMs;
  let lastNoBox = 0;
  while (Date.now() < deadline) {
    const box = find();
    if (!box) {
      if (Date.now() - lastNoBox > 4000) {
        lastNoBox = Date.now();
        const all = Array.from(document.querySelectorAll('[contenteditable],textarea,[role="textbox"]')).slice(0, 6);
        note(`no box yet; candidates: ${all.map(describe).join(' | ') || 'none'}`);
      }
      await sleep(250);
      continue;
    }
    note(`box ${describe(box)}`);
    if (!(await fillOnce(box))) {
      note(`filled but empty (len=${current(box).length})`);
      await sleep(500);
      continue;
    }
    note(`filled len=${current(box).length}`);
    // The text must be in the box once. Copilot's box is swapped at startup
    // and a fill that looked empty can still have landed in the new one, so a
    // second fill doubled the text (seen on the real site).
    // (Compared by length: a chat can repeat its own lines.)
    const expected = text.replace(/\s+/g, ' ').trim().length;
    const copies = () => Math.round(current(box).replace(/\s+/g, ' ').trim().length / Math.max(expected, 1));
    if (copies() > 1) {
      note(`text is ${copies()}x too long; clearing and filling again`);
      document.execCommand('selectAll');
      document.execCommand('delete');
      await sleep(200);
      if (!(await fillOnce(box)) || copies() !== 1) {
        note(`still ${copies()} copies`);
        continue;
      }
    }
    // Watch: the text must still be there, in a box still on the page.
    let stable = true;
    personActed = false;
    for (let i = 0; i < Math.ceil(watchMs / 250); i++) {
      await sleep(250);
      if (personActed) {
        note('the person acted: not filling again');
        return { ok: true, log };
      }
      if (!box.isConnected || current(box).trim() === '') {
        stable = false;
        note(`lost: connected=${box.isConnected} len=${current(box).length}`);
        break;
      }
    }
    if (stable) {
      note(`stable len=${current(box).length}`);
      return { ok: true, log };
    }
  }
  note('gave up');
  return { ok: false, log };
  }
}

/**
 * Shows a report on top of the destination page itself, where the person is
 * looking. Injected like fillPrompt, so it is self-contained.
 */
export function showBanner(text: string): void {
  document.getElementById('entropia-report')?.remove();
  const box = document.createElement('div');
  box.id = 'entropia-report';
  box.style.cssText =
    'position:fixed;top:8px;left:8px;right:8px;z-index:2147483647;max-height:45vh;overflow:auto;background:#fff;color:#000;border:2px solid #c0392b;border-radius:8px;padding:8px;font:12px/1.4 monospace;white-space:pre-wrap;word-break:break-all';
  const pre = document.createElement('div');
  pre.textContent = text;
  const copy = document.createElement('button');
  copy.textContent = 'Copy report';
  copy.style.cssText = 'margin-right:8px;padding:4px 8px';
  copy.onclick = () => void navigator.clipboard.writeText(text).then(() => (copy.textContent = 'Copied'));
  const close = document.createElement('button');
  close.textContent = 'Close';
  close.style.cssText = 'padding:4px 8px';
  close.onclick = () => box.remove();
  box.append(copy, close, pre);
  document.documentElement.append(box);
}
