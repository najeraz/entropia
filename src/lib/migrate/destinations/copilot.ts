// SPDX-License-Identifier: GPL-3.0-only
import type { Destination } from './types';

/**
 * Destination only: Entropía opens a new chat here with the text in the box
 * and never sends it. The site is an optional permission (see
 * ../open.ts), requested the first time it is picked.
 * copilot.microsoft.com redirects to copilot.com/home. The box was seen on the
 * real page (0.8.4 report). fitTokens is low on purpose: the box is reported
 * to take about 4,000 characters (signed in), not confirmed.
 */
export const copilotDestination: Destination = {
  id: 'copilot',
  name: 'Copilot',
  newChatUrl: 'https://copilot.microsoft.com/',
  fitTokens: 1000,
  ready: true,
  origins: ['https://copilot.microsoft.com/*', 'https://copilot.com/*'],
  selectors: [
    // Real page (copilot.com/home): a Fluent editor that replaces a placeholder
    // span (#m365-chat-editor-target-element) once the app has started.
    '.fai-EditorInput__input[role="textbox"]',
    'textarea#userInput',
    'textarea[data-testid="composer-input"]',
    '[role="textbox"][contenteditable="true"]',
    'textarea',
  ],
};
