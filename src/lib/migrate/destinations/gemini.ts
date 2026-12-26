// SPDX-License-Identifier: GPL-3.0-only
import type { Destination } from './types';

/** Not available yet: shown as "soon" in the menu. */
export const geminiDestination: Destination = {
  id: 'gemini',
  name: 'Gemini',
  newChatUrl: 'https://gemini.google.com/app',
  fitTokens: 100_000,
  ready: false,
};
