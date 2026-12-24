// SPDX-License-Identifier: GPL-3.0-only
/** Whether the panel was left open, remembered across pages (local storage only). */
import { storage } from '#imports';

export const panelOpenItem = storage.defineItem<boolean>('local:panelOpen', { fallback: false });
