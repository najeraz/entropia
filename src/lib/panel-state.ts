// SPDX-License-Identifier: GPL-3.0-only
/** Whether the panel was left open, remembered across pages (local storage only). */
import { storage } from '#imports';

export const panelOpenItem = storage.defineItem<boolean>('local:panelOpen', { fallback: false });

/** Whether the panel fills the right side of the page (it remembers how it was left). */
export const panelExpandedItem = storage.defineItem<boolean>('local:panelExpanded', { fallback: false });

/** Whether the folder tree lists only the chats of the site the panel is on (folders always show). */
export const onlyThisSiteItem = storage.defineItem<boolean>('local:onlyThisSite', { fallback: false });

/** Width in px of the expanded panel, set by dragging its left edge. */
export const panelWidthItem = storage.defineItem<number>('local:panelWidth', { fallback: 460 });
