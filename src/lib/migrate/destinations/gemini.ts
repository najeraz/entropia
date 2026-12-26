// SPDX-License-Identifier: GPL-3.0-only
import type { Destination } from './types';

/**
 * Destination only: Entropía opens a new chat here with the text in the box
 * and never sends it. The site is an optional permission (see
 * ../open.ts), requested the first time it is picked.
 * Gemini's box is a Quill editor: it takes a paste event.
 */
export const geminiDestination: Destination = {
  id: 'gemini',
  name: 'Gemini',
  newChatUrl: 'https://gemini.google.com/app',
  fitTokens: 100000,
  ready: true,
  origins: ['https://gemini.google.com/*'],
  selectors: ['rich-textarea .ql-editor[contenteditable=\'true\']', '.ql-editor[role=\'textbox\']'],
};
