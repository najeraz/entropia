// SPDX-License-Identifier: GPL-3.0-only
/** All platforms, by id: used to show where a saved chat comes from. */
import type { PlatformId } from '../model';
import { chatgpt } from './chatgpt';
import { claude } from './claude';
import { copilot } from './copilot';
import { gemini } from './gemini';
import { grok } from './grok';
import type { PlatformAdapter } from './types';

export const platforms: Record<PlatformId, PlatformAdapter> = { claude, chatgpt, gemini, copilot, grok };
