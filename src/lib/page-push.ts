// SPDX-License-Identifier: GPL-3.0-only
/**
 * The expanded panel does not cover the site: the page is narrowed from the
 * right so site and panel sit side by side. On a narrow window that would
 * leave the chat unusable, so the panel stays on top of it instead.
 */

/** Width of the expanded panel (keep in step with `.panel.expanded` in style.css). */
export const EXPANDED_WIDTH = 460;
/** Narrowest the expanded panel may be dragged to. */
export const MIN_PANEL_WIDTH = 320;
/** Narrowest the page may be left. */
export const MIN_PAGE_WIDTH = 640;

/** Keeps a dragged panel width between the minimum and what leaves the page its minimum. */
export function clampPanelWidth(width: number, viewport: number): number {
  const max = Math.max(MIN_PANEL_WIDTH, viewport - MIN_PAGE_WIDTH);
  return Math.round(Math.min(Math.max(width, MIN_PANEL_WIDTH), max));
}

/** How much room to take from the page for a window `viewport` px wide; 0 means cover it instead. */
export function pushAmount(viewport: number, width: number = EXPANDED_WIDTH): number {
  return viewport - width >= MIN_PAGE_WIDTH ? width : 0;
}

const SQUEEZE_DEPTH = 6;
/** Only blocks this wide (as a share of the window) are squeezed: the page's own columns, not small controls. */
const SQUEEZE_MIN_SHARE = 0.4;

/**
 * Some sites size their layout to the window (`100vw`), so the margin on
 * `<html>` does not narrow them and they run under the panel. After the
 * margin, the big blocks near the top of the page that still reach into the
 * panel's strip are capped to the room that is left. Returns what undoes it.
 */
export function squeezeWide(doc: Document, px: number): () => void {
  const view = doc.defaultView;
  const body = doc.body;
  if (!view || !body) return () => {};
  const limit = view.innerWidth - px;
  const touched: { el: HTMLElement; max: string; priority: string }[] = [];
  const walk = (el: Element, depth: number) => {
    if (depth > SQUEEZE_DEPTH) return;
    for (const child of Array.from(el.children)) {
      if (!(child instanceof view.HTMLElement)) continue;
      const style = view.getComputedStyle(child);
      if (style.display === 'none' || style.position === 'fixed') continue;
      const box = child.getBoundingClientRect();
      if (box.width >= view.innerWidth * SQUEEZE_MIN_SHARE && box.right > limit + 1) {
        touched.push({ el: child, max: child.style.getPropertyValue('max-width'), priority: child.style.getPropertyPriority('max-width') });
        child.style.setProperty('max-width', `${Math.max(0, limit - Math.max(0, box.left))}px`, 'important');
      }
      walk(child, depth + 1);
    }
  };
  walk(body, 1);
  return () => {
    for (const t of touched.reverse()) {
      if (t.max) t.el.style.setProperty('max-width', t.max, t.priority);
      else t.el.style.removeProperty('max-width');
    }
  };
}

/** Narrows the page by `px` from the right; returns what puts it back. */
export function pushPage(doc: Document, px: number): () => void {
  const root = doc.documentElement;
  // Besides the margin: `position: relative` makes elements placed from the
  // right edge (Gemini's top bar) use the narrowed page, not the window, and
  // the strip under the panel never scrolls sideways.
  const props: [string, string][] = [['margin-right', `${px}px`], ['position', 'relative'], ['overflow-x', 'hidden']];
  const before = props.map(([name]) => ({ name, value: root.style.getPropertyValue(name), priority: root.style.getPropertyPriority(name) }));
  for (const [name, value] of props) root.style.setProperty(name, value, 'important');
  // Sites that measure themselves in script (lists, editors) re-measure on a resize.
  doc.defaultView?.dispatchEvent(new Event('resize'));
  let undoSqueeze = squeezeWide(doc, px);
  // Single-page sites finish their layout a moment later: look again.
  const timers = [400, 1500].map((ms) =>
    setTimeout(() => {
      undoSqueeze();
      undoSqueeze = squeezeWide(doc, px);
    }, ms),
  );
  return () => {
    timers.forEach(clearTimeout);
    undoSqueeze();
    for (const b of before) {
      if (b.value) root.style.setProperty(b.name, b.value, b.priority);
      else root.style.removeProperty(b.name);
    }
    doc.defaultView?.dispatchEvent(new Event('resize'));
  };
}
