// SPDX-License-Identifier: GPL-3.0-only
import type { Destination } from './types';

/**
 * Destination only: Entropía opens a new chat here with the text in the box
 * and never sends it. The site is an optional permission (see
 * ../open.ts), requested the first time it is picked.
 * copilot.microsoft.com redirects to copilot.com, and the box needs a
 * Microsoft sign-in, so its selectors are unverified. fitTokens is low on
 * purpose: the box is reported to take about 4,000 characters (signed in).
 */
export const copilotDestination: Destination = {
  id: 'copilot',
  name: 'Copilot',
  newChatUrl: 'https://copilot.microsoft.com/',
  fitTokens: 1000,
  ready: true,
  origins: ['https://copilot.microsoft.com/*', 'https://copilot.com/*'],
  selectors: ['textarea#userInput', 'textarea[data-testid=\'composer-input\']', '[role=\'textbox\'][contenteditable=\'true\']', 'textarea'],
};
