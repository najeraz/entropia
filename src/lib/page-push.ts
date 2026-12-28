// SPDX-License-Identifier: GPL-3.0-only
/**
 * The expanded panel does not cover the site: the page is narrowed from the
 * right so site and panel sit side by side. On a narrow window that would
 * leave the chat unusable, so the panel stays on top of it instead.
 */

/** Width of the expanded panel (keep in step with `.panel.expanded` in style.css). */
export const EXPANDED_WIDTH = 460;
/** Narrowest the page may be left. */
export const MIN_PAGE_WIDTH = 640;

/** How much room to take from the page for a window `viewport` px wide; 0 means cover it instead. */
export function pushAmount(viewport: number): number {
  return viewport - EXPANDED_WIDTH >= MIN_PAGE_WIDTH ? EXPANDED_WIDTH : 0;
}

/** Narrows the page by `px` from the right; returns what puts it back. */
export function pushPage(doc: Document, px: number): () => void {
  const root = doc.documentElement;
  const before = { value: root.style.getPropertyValue('margin-right'), priority: root.style.getPropertyPriority('margin-right') };
  root.style.setProperty('margin-right', `${px}px`, 'important');
  // Sites that measure themselves in script (lists, editors) re-measure on a resize.
  doc.defaultView?.dispatchEvent(new Event('resize'));
  return () => {
    if (before.value) root.style.setProperty('margin-right', before.value, before.priority);
    else root.style.removeProperty('margin-right');
    doc.defaultView?.dispatchEvent(new Event('resize'));
  };
}
