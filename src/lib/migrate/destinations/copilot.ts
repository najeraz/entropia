// SPDX-License-Identifier: GPL-3.0-only
import type { Destination } from './types';

/** Not available yet: shown as "soon" in the menu. */
export const copilotDestination: Destination = {
  id: 'copilot',
  name: 'Copilot',
  newChatUrl: 'https://copilot.microsoft.com/',
  fitTokens: 100_000,
  ready: false,
};
