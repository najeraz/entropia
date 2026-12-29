// SPDX-License-Identifier: GPL-3.0-only
/** Panel side of the Bulk Download companion: is it installed, and talking to it. */
import { browser } from '#imports';
import {
  type BulkRequest,
  type BulkStatus,
  type BulkZip,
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

async function ask<T>(request: BulkRequest): Promise<T | null> {
  try {
    return ((await browser.runtime.sendMessage({ type: COMPANION_BULK_MESSAGE, request })) as T | null) ?? null;
  } catch {
    return null;
  }
}

export const bulkStatus = () => ask<BulkStatus>({ op: 'status' });
export const bulkAccept = () => ask<BulkStatus>({ op: 'accept' });
export const bulkStart = (entries: Extract<BulkRequest, { op: 'start' }>['entries']) => ask<BulkStatus>({ op: 'start', entries });
export const bulkCancel = () => ask<BulkStatus>({ op: 'cancel' });
export const bulkZip = () => ask<BulkZip>({ op: 'zip' });
