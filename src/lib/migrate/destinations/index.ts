// SPDX-License-Identifier: GPL-3.0-only
/** Registry of destinations, in the order the menu shows them. */
import { chatgptDestination } from './chatgpt';
import { claudeDestination } from './claude';
import { copilotDestination } from './copilot';
import { geminiDestination } from './gemini';
import { grokDestination } from './grok';
import type { Destination, DestinationId } from './types';

export type { Destination, DestinationId } from './types';

export const DESTINATIONS: Destination[] = [
  claudeDestination,
  chatgptDestination,
  geminiDestination,
  copilotDestination,
  grokDestination,
];

export const destinationById = (id: string): Destination | undefined =>
  DESTINATIONS.find((d) => d.id === id);

export const isDestinationId = (id: string): id is DestinationId => !!destinationById(id);
