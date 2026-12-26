// SPDX-License-Identifier: GPL-3.0-only
import { fillEditable, firstMatch } from '../composer';
import type { Destination } from './types';

export const chatgptDestination: Destination = {
  id: 'chatgpt',
  name: 'ChatGPT',
  newChatUrl: 'https://chatgpt.com/',
  fitTokens: 100_000,
  ready: true,
  async fill(text) {
    const box = firstMatch([
      '#prompt-textarea',
      'div.ProseMirror[contenteditable="true"]',
      'textarea',
    ]);
    return box ? fillEditable(box, text) : false;
  },
};
