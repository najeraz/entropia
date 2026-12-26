// SPDX-License-Identifier: GPL-3.0-only
import { fillEditable, firstMatch } from '../composer';
import type { Destination } from './types';

export const claudeDestination: Destination = {
  id: 'claude',
  name: 'Claude',
  newChatUrl: 'https://claude.ai/new',
  fitTokens: 150_000,
  ready: true,
  async fill(text) {
    const box = firstMatch([
      'div[contenteditable="true"][data-testid="chat-input"]',
      'div.ProseMirror[contenteditable="true"]',
      '[contenteditable="true"]',
    ]);
    return box ? fillEditable(box, text) : false;
  },
};
