// SPDX-License-Identifier: GPL-3.0-only
/**
 * Converts chatgpt.com's JSON response into a Conversation.
 * Pure function: tested without a browser.
 *
 * (Partial) shape of GET /backend-api/conversation/{id}. It is an internal
 * ChatGPT API: everything is treated as optional and validated when read. The
 * conversation is a tree (`mapping`, each node with a `parent`); the visible
 * branch goes up from `current_node`.
 */
import { type Conversation, type Message, type Role, fence, str } from './conversation';

interface GptContent {
  content_type?: string;
  parts?: unknown[];
  text?: string;
  language?: string;
}

interface GptContentReference {
  matched_text?: string;
  alt?: string;
}

interface GptMessage {
  author?: { role?: string; name?: string };
  content?: GptContent;
  create_time?: number | null;
  recipient?: string | null;
  metadata?: {
    is_visually_hidden_from_conversation?: boolean;
    is_thinking_preamble_message?: boolean;
    content_references?: GptContentReference[];
  };
}

interface GptNode {
  id?: string;
  parent?: string | null;
  message?: GptMessage | null;
}

interface GptConversation {
  title?: string;
  current_node?: string;
  mapping?: Record<string, GptNode>;
}

/** Visible branch: walk up `parent` from current_node to the root. */
function currentBranch(conv: GptConversation): GptMessage[] {
  const mapping = conv.mapping ?? {};
  const branch: GptMessage[] = [];
  const seen = new Set<string>();
  let id = conv.current_node;
  let node: GptNode | undefined;
  while (id && (node = mapping[id]) && !seen.has(id)) {
    seen.add(id);
    if (node.message) branch.push(node.message);
    id = node.parent ?? undefined;
  }
  return branch.reverse();
}

/**
 * Web search citations: ChatGPT leaves markers made of private-use
 * characters (U+E200…U+E201) in the text and describes each one in
 * content_references. They are replaced with their readable form (`alt`,
 * already Markdown) or removed.
 */
function cleanCitations(text: string, refs: GptContentReference[] = []): string {
  let out = text;
  for (const r of refs) {
    if (!r.matched_text) continue;
    out = out.split(r.matched_text).join(typeof r.alt === 'string' ? r.alt : '');
  }
  return out.replace(/[^]*/g, '').replace(/[-]/g, '');
}

/** Canvas: created with canmore.create_textdoc and edited with update. */
interface Canvas {
  name: string;
  type: string;
  content: string;
  /** Message that left the final content: it is shown there. */
  last: GptMessage;
}

function parseJson(text: string | undefined): Record<string, unknown> | null {
  if (!text) return null;
  try {
    const v: unknown = JSON.parse(text);
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Rebuilds the final version of each canvas, like Claude's artifacts. */
function collectCanvases(messages: GptMessage[]): Map<GptMessage, Canvas> {
  const byLast = new Map<GptMessage, Canvas>();
  const all: Canvas[] = [];
  let active: Canvas | undefined;
  for (const m of messages) {
    const input = parseJson(m.content?.text);
    if (!input) continue;
    if (m.recipient === 'canmore.create_textdoc') {
      active = {
        name: str(input.name) ?? 'untitled',
        type: str(input.type) ?? '',
        content: str(input.content) ?? '',
        last: m,
      };
      all.push(active);
    } else if (m.recipient === 'canmore.update_textdoc' && active) {
      const updates = Array.isArray(input.updates) ? input.updates : [];
      for (const u of updates as Record<string, unknown>[]) {
        const pattern = str(u.pattern);
        const replacement = str(u.replacement);
        if (pattern === undefined || replacement === undefined) continue;
        try {
          const re = new RegExp(pattern, u.multiple ? 'gs' : 's');
          active.content = active.content.replace(re, () => replacement);
        } catch {
          // Pattern JavaScript can't parse: leave the content as it was.
        }
      }
      active.last = m;
    }
  }
  for (const c of all) byLast.set(c.last, c);
  return byLast;
}

function canvasLang(type: string): string {
  // "code/python" → python; "document" → markdown.
  if (type.startsWith('code/')) return type.slice(5);
  return type === 'document' ? 'markdown' : '';
}

/** Messages the person doesn't see in ChatGPT and that aren't exported. */
function hidden(m: GptMessage): boolean {
  const role = m.author?.role;
  const type = m.content?.content_type;
  if (role !== 'user' && role !== 'assistant') return true; // system, tool
  if (m.metadata?.is_visually_hidden_from_conversation) return true;
  if (m.metadata?.is_thinking_preamble_message) return true;
  if (type === 'thoughts' || type === 'reasoning_recap') return true;
  if (type === 'user_editable_context' || type === 'model_editable_context') return true;
  return false;
}

function messageText(m: GptMessage): string {
  const c = m.content ?? {};
  if (c.content_type === 'text' || c.content_type === 'multimodal_text') {
    // Non-text parts (images, audio) are not exported.
    const parts = (c.parts ?? []).filter((p): p is string => typeof p === 'string');
    return cleanCitations(parts.join('\n\n'), m.metadata?.content_references);
  }
  if (c.content_type === 'code' && c.text) {
    return fence('Code', c.text, c.language && c.language !== 'unknown' ? c.language : '');
  }
  return '';
}

/** Converts chatgpt.com's response into a Conversation. */
export function parseChatgptConversation(json: unknown, url: string): Conversation {
  const conv = (json ?? {}) as GptConversation;
  if (!conv.mapping || typeof conv.mapping !== 'object') throw new Error('unexpected response');
  const branch = currentBranch(conv);
  const canvases = collectCanvases(branch);
  const messages: Message[] = [];
  for (const m of branch) {
    const canvas = canvases.get(m);
    let text: string;
    if (canvas) {
      text = canvas.content ? fence(`Canvas: ${canvas.name}`, canvas.content, canvasLang(canvas.type)) : '';
    } else if (m.recipient && m.recipient !== 'all') {
      continue; // The model talking to a tool (search, Python…).
    } else if (hidden(m)) {
      continue;
    } else {
      text = messageText(m).trim();
    }
    if (!text) continue;
    const role: Role = m.author?.role === 'user' ? 'user' : 'assistant';
    const createdAt =
      typeof m.create_time === 'number' ? new Date(m.create_time * 1000).toISOString() : undefined;
    // A reply split across consecutive messages is merged into one turn.
    const prev = messages[messages.length - 1];
    if (prev && prev.role === role && role === 'assistant') {
      prev.text += `\n\n${text}`;
    } else {
      messages.push({ role, text, createdAt });
    }
  }
  return { title: str(conv.title)?.trim() ?? '', url, assistantName: 'ChatGPT', messages };
}
