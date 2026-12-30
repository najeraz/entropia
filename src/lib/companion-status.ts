// SPDX-License-Identifier: GPL-3.0-only
/** Panel side of the Bulk Download companion: is it installed, and talking to it. */
import { browser } from '#imports';
import {
  type BulkEntry,
  type BulkRequest,
  type BulkStatus,
  COMPANION_BULK_MESSAGE,
  COMPANION_STATUS_MESSAGE,
} from './companion-protocol';

export async function companionInstalled(): Promise<boolean> {
  try {
    return (await browser.runtime.sendMessage({ type: COMPANION_STATUS_MESSAGE })) === true;
  } catch {
    return false;
  }
}

/** Longest wait for the companion to answer: past it the answer is "none", never a wait without end. */
export const ASK_TIMEOUT_MS = 6000;

async function ask<T>(request: BulkRequest): Promise<T | null> {
  try {
    const answer = browser.runtime.sendMessage({ type: COMPANION_BULK_MESSAGE, request }) as Promise<T | null>;
    const none = new Promise<null>((resolve) => setTimeout(() => resolve(null), ASK_TIMEOUT_MS));
    return (await Promise.race([answer, none])) ?? null;
  } catch {
    return null;
  }
}

export const bulkStatus = (platform: BulkEntry['platform']) => ask<BulkStatus>({ op: 'status', platform });
export const bulkAccept = (platform: BulkEntry['platform']) => ask<BulkStatus>({ op: 'accept', platform });
export const bulkStart = (entries: Extract<BulkRequest, { op: 'start' }>['entries']) => ask<BulkStatus>({ op: 'start', entries });
export const bulkCancel = (platform: BulkEntry['platform']) => ask<BulkStatus>({ op: 'cancel', platform });
