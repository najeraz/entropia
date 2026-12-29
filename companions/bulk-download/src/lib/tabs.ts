// SPDX-License-Identifier: GPL-3.0-only
/** Reads chats through the claude.ai / chatgpt.com tabs the person has open. */
import { type BulkEntry } from '../../../../src/lib/companion-protocol';
import type { Conversation } from '../../../../src/lib/conversation';
import { FETCH_CHAT, type FetchChatRequest, type FetchChatResponse } from './messages';

const SITES = { claude: 'claude.ai', chatgpt: 'chatgpt.com' } as const;

async function tabFor(platform: BulkEntry['platform']): Promise<number | undefined> {
  const tabs = await browser.tabs.query({ url: `https://${SITES[platform]}/*` });
  return tabs.find((x) => x.id !== undefined)?.id;
}

export async function hasTab(platform: BulkEntry['platform']): Promise<boolean> {
  return (await tabFor(platform)) !== undefined;
}

export async function readChat(entry: BulkEntry): Promise<Conversation> {
  const tabId = await tabFor(entry.platform);
  if (tabId === undefined) throw new Error(`${SITES[entry.platform]} is not open`);
  const req: FetchChatRequest = { type: FETCH_CHAT, platform: entry.platform, id: entry.id };
  const ask = () => browser.tabs.sendMessage(tabId, req) as Promise<FetchChatResponse | undefined>;
  let res: FetchChatResponse | undefined;
  try {
    res = await ask();
  } catch {
    // A tab opened before the extension was loaded has no reader yet: put it there.
    try {
      await browser.scripting.executeScript({ target: { tabId }, files: ['/content-scripts/page.js'] });
      res = await ask();
    } catch (e) {
      throw new Error(`the page did not answer (${e instanceof Error ? e.message : String(e)})`);
    }
  }
  if (!res || !res.ok) throw new Error(res && !res.ok ? res.error : 'no answer');
  return res.conversation;
}
