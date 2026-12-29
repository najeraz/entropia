// SPDX-License-Identifier: GPL-3.0-only
/**
 * Reads one chat when the download page asks for it, with the session the
 * person already has open on the site. Nothing is sent anywhere else.
 */
import { chatgpt } from '../../../../src/lib/platforms/chatgpt';
import { claude } from '../../../../src/lib/platforms/claude';
import { FETCH_CHAT, type FetchChatRequest, type FetchChatResponse } from '../lib/messages';

export default defineContentScript({
  matches: ['https://claude.ai/*', 'https://chatgpt.com/*'],
  main() {
    browser.runtime.onMessage.addListener((msg: unknown, _sender, sendResponse) => {
      const req = msg as Partial<FetchChatRequest> | undefined;
      if (req?.type !== FETCH_CHAT || typeof req.id !== 'string') return;
      const adapter = req.platform === 'claude' ? claude : req.platform === 'chatgpt' ? chatgpt : null;
      if (!adapter || location.hostname !== adapter.site) {
        sendResponse({ ok: false, error: 'wrong-site' } satisfies FetchChatResponse);
        return;
      }
      adapter.fetchConversation(req.id).then(
        (conversation) => sendResponse({ ok: true, conversation } satisfies FetchChatResponse),
        (e: unknown) =>
          sendResponse({ ok: false, error: e instanceof Error ? e.message : String(e) } satisfies FetchChatResponse),
      );
      return true;
    });
  },
});
