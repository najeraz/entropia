// SPDX-License-Identifier: GPL-3.0-only
import { fillEditable, firstMatch } from '../composer';
import type { Destination } from './types';

export const chatgptDestination: Destination = {
  id: 'chatgpt',
  name: 'ChatGPT',
  newChatUrl: 'https://chatgpt.com/',
  fitTokens: 100_000,
  ready: true,
  // The id is not always there (checked on the real site, 2026-12), so the
  // editor is also found by structure. It is a ProseMirror div, not a textarea.
  selectors: [
    'form div.ProseMirror[contenteditable="true"]',
    '#prompt-textarea',
    'form [contenteditable="true"]',
    'form textarea',
  ],
  async fill(text) {
    const box = firstMatch(chatgptDestination.selectors!);
    return box ? fillEditable(box, text) : false;
  },
};
