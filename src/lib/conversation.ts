// SPDX-License-Identifier: GPL-3.0-only
/**
 * Platform-independent conversation ready to export, and the converter from
 * claude.ai's JSON response. Pure functions: tested without a browser.
 */

export type Role = 'user' | 'assistant';

export interface Message {
  role: Role;
  /** Markdown text, as the person or the model wrote it. */
  text: string;
  /** ISO timestamp, if the platform provides one. */
  createdAt?: string;
  /** First message of a sibling branch (edit, retry or continuation): its position. */
  branch?: { n: number; total: number };
  /**
   * False when the message is not on the branch the person is on (an edit or
   * retry that was left). Absent means it is on the current branch.
   */
  current?: boolean;
}

export interface Conversation {
  title: string;
  url: string;
  /** Model name used in the file's headings ("Claude", "ChatGPT"). */
  assistantName: string;
  messages: Message[];
  /** True when the platform's response did not contain the whole chat. */
  partial?: boolean;
  /** Size of the chat: all branches, and the branch the person is on. */
  size?: { total: ChatCount; branch: ChatCount };
  /** Last messages of the current branch (kept in memory to recognise them on the page). */
  branchTail?: { role: Role; text: string }[];
}

export interface ChatCount {
  messages: number;
  chars: number;
}

/* ---------- claude.ai ---------- */

/**
 * (Partial) shape of GET /api/organizations/{org}/chat_conversations/{id}
 * ?tree=true&rendering_mode=messages. It is an internal claude.ai API:
 * everything is treated as optional and validated when read.
 */
interface ClaudeBlock {
  type?: string;
  text?: string;
  name?: string;
  input?: Record<string, unknown>;
}

interface ClaudeMessage {
  uuid?: string;
  parent_message_uuid?: string | null;
  sender?: string;
  text?: string;
  content?: ClaudeBlock[];
  created_at?: string;
}

interface ClaudeConversation {
  name?: string;
  current_leaf_message_uuid?: string;
  chat_messages?: ClaudeMessage[];
}

export const str = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);

/**
 * Visible branch of the conversation: walk up parent_message_uuid from the
 * current leaf. If that fails (missing leaf or a gap), fall back to the order
 * the messages come in.
 */
const NO_PARENT = /^0{8}-0{4}-[0-9a-f]{4}-[0-9a-f]{4}-0{12}$/i;

interface Ordered {
  messages: ClaudeMessage[];
  /** First message of a sibling branch, with its position among its siblings. */
  branches: Map<ClaudeMessage, { n: number; total: number }>;
  /** A message points to a parent that is not in the response. */
  hole: boolean;
}

/**
 * Every message of the chat, as a depth-first walk of the tree: a message is
 * followed by its replies; when it has several (an edit, a retry, or the chat
 * continued from an earlier point) each branch is kept whole, oldest first.
 * The platform's "current leaf" is not used: in a real long chat it pointed
 * to a 12-message branch while the rest of the 246 messages hung from the
 * same message as sibling branches, and no single path had them all.
 */
function orderMessages(all: ClaudeMessage[]): Ordered {
  const ids = new Set(all.map((m) => m.uuid).filter(Boolean));
  const time = (m: ClaudeMessage) => Date.parse(m.created_at ?? '');
  const position = new Map(all.map((m, i) => [m, i]));
  // Oldest first; without dates for both, the order of the response.
  const byTime = (a: ClaudeMessage, b: ClaudeMessage) => {
    const d = time(a) - time(b);
    return d || position.get(a)! - position.get(b)! || 0;
  };
  const kids = new Map<string, ClaudeMessage[]>();
  const roots: ClaudeMessage[] = [];
  let hole = false;
  for (const m of all) {
    const p = m.parent_message_uuid;
    if (p && ids.has(p)) {
      kids.set(p, [...(kids.get(p) ?? []), m]);
    } else {
      if (p && !NO_PARENT.test(p)) hole = true;
      roots.push(m);
    }
  }
  const messages: ClaudeMessage[] = [];
  const branches = new Map<ClaudeMessage, { n: number; total: number }>();
  const seen = new Set<ClaudeMessage>();
  // Iterative (chats can be thousands of messages deep).
  const stack: ClaudeMessage[] = roots.sort(byTime).reverse();
  while (stack.length) {
    const m = stack.pop()!;
    if (seen.has(m)) continue;
    seen.add(m);
    messages.push(m);
    const next = (kids.get(m.uuid ?? '') ?? []).sort(byTime);
    if (next.length > 1) next.forEach((k, i) => branches.set(k, { n: i + 1, total: next.length }));
    for (let i = next.length - 1; i >= 0; i--) stack.push(next[i]!);
  }
  // Messages in a parent cycle are unreachable from any root: keep them anyway.
  for (const m of all) if (!seen.has(m)) messages.push(m);
  return { messages, branches, hole };
}

export function fence(label: string, body: string, lang = ''): string {
  // A fence longer than any run of ``` inside.
  const longest = Math.max(2, ...[...body.matchAll(/`+/g)].map((m) => m[0].length));
  const ticks = '`'.repeat(longest + 1);
  return `**${label}**\n\n${ticks}${lang}\n${body.replace(/\n$/, '')}\n${ticks}`;
}

interface Artifact {
  content: string;
  title?: string;
  language?: string;
  /** Block that left the final content: the artifact is shown there. */
  last?: ClaudeBlock;
}

/**
 * Artifacts are created and then edited with "update" blocks (old_str →
 * new_str). Their final version is rebuilt and shown once, in the last block
 * that touched it.
 */
function collectArtifacts(messages: ClaudeMessage[]): Map<string, Artifact> {
  const map = new Map<string, Artifact>();
  for (const m of messages) {
    for (const b of m.content ?? []) {
      if (b.type !== 'tool_use' || b.name !== 'artifacts' || !b.input) continue;
      const input = b.input;
      const id = str(input.id) ?? '';
      const a = map.get(id) ?? { content: '' };
      map.set(id, a);
      const content = str(input.content);
      const oldStr = str(input.old_str);
      const newStr = str(input.new_str);
      if (input.command === 'update' && oldStr !== undefined && newStr !== undefined) {
        a.content = a.content.replace(oldStr, () => newStr);
      } else if (content !== undefined) {
        a.content = content;
      }
      a.title = str(input.title) ?? a.title;
      a.language = str(input.language) ?? a.language;
      a.last = b;
    }
  }
  return map;
}

function blockText(b: ClaudeBlock, artifacts: Map<string, Artifact>): string {
  if (b.type === 'text') return b.text ?? '';
  if (b.type !== 'tool_use' || !b.input) return '';
  if (b.name === 'artifacts') {
    const a = artifacts.get(str(b.input.id) ?? '');
    if (!a || a.last !== b || !a.content) return '';
    return fence(`Artifact: ${a.title ?? 'untitled'}`, a.content, a.language ?? '');
  }
  if (b.name === 'create_file') {
    const text = str(b.input.file_text);
    const path = str(b.input.path) ?? 'file';
    if (!text) return '';
    const ext = /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase() ?? '';
    return fence(`File: ${path.split('/').pop()}`, text, ext === 'md' ? 'markdown' : ext);
  }
  // Web searches, code execution, reasoning, etc. are not exported.
  return '';
}

/**
 * Ids of the messages from the current leaf up to the root, or null when the
 * leaf is missing (then the whole chat counts as the current branch).
 */
function currentBranchIds(conv: ClaudeConversation): Set<string> | null {
  const all = conv.chat_messages ?? [];
  const byUuid = new Map(all.filter((m) => m.uuid).map((m) => [m.uuid!, m]));
  let cur = conv.current_leaf_message_uuid ? byUuid.get(conv.current_leaf_message_uuid) : undefined;
  if (!cur) return null;
  const ids = new Set<string>();
  while (cur?.uuid && !ids.has(cur.uuid)) {
    ids.add(cur.uuid);
    cur = cur.parent_message_uuid ? byUuid.get(cur.parent_message_uuid) : undefined;
  }
  return ids;
}

/** Converts claude.ai's response into a Conversation (all branches, see orderMessages). */
export function parseClaudeConversation(json: unknown, url: string): Conversation {
  const conv = (json ?? {}) as ClaudeConversation;
  if (!Array.isArray(conv.chat_messages)) throw new Error('unexpected response');
  const { messages: branch, branches, hole } = orderMessages(conv.chat_messages);
  const artifacts = collectArtifacts(branch);
  // Messages on the path from the platform's current leaf up to the root.
  const onBranch = currentBranchIds(conv);
  const total: ChatCount = { messages: 0, chars: 0 };
  const current: ChatCount = { messages: 0, chars: 0 };
  const branchTail: { role: Role; text: string }[] = [];
  const messages: Message[] = [];
  // A branch marker on a message without text moves to the next exported one.
  let pending: Message['branch'];
  for (const m of branch) {
    pending = branches.get(m) ?? pending;
    const role: Role = m.sender === 'human' ? 'user' : 'assistant';
    const parts = Array.isArray(m.content)
      ? m.content.map((b) => blockText(b, artifacts))
      : [m.text ?? ''];
    const text = parts
      .map((p) => p.trim())
      .filter(Boolean)
      .join('\n\n');
    if (text) {
      const isCurrent = !onBranch || (m.uuid !== undefined && onBranch.has(m.uuid));
      messages.push({
        role,
        text,
        createdAt: str(m.created_at),
        branch: pending,
        ...(isCurrent ? {} : { current: false }),
      });
      pending = undefined;
      total.messages += 1;
      total.chars += text.length;
      if (!onBranch || (m.uuid && onBranch.has(m.uuid))) {
        current.messages += 1;
        current.chars += text.length;
        branchTail.push({ role, text });
      }
    }
  }
  // `partial`: some message's parent is missing, so older messages may not be in the response.
  return {
    title: str(conv.name)?.trim() ?? '',
    url,
    assistantName: 'Claude',
    messages,
    partial: hole,
    size: { total, branch: current },
    branchTail: branchTail.slice(-8),
  };
}


