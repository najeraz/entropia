// SPDX-License-Identifier: GPL-3.0-only
import type { Destination } from './types';

/**
 * Destination only: Entropía opens a new chat here with the text in the box
 * and never sends it. The site is an optional permission (see
 * ../open.ts), requested the first time it is picked.
 * Grok's box is a ProseMirror editor: it takes a paste event.
 */
export const grokDestination: Destination = {
  id: 'grok',
  name: 'Grok',
  newChatUrl: 'https://grok.com/',
  fitTokens: 100000,
  ready: true,
  origins: ['https://grok.com/*'],
  selectors: ['div.ProseMirror[contenteditable=\'true\']', '[contenteditable=\'true\'][aria-label=\'Message Grok\']'],
};
