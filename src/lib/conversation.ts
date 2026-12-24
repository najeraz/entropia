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
}

export interface Conversation {
  title: string;
  url: string;
  /** Model name used in the file's headings ("Claude", "ChatGPT"). */
  assistantName: string;
  messages: Message[];
  /** True when the platform's response did not contain the whole chat. */
  partial?: boolean;
  /** Diagnostics: shape of the response, without any chat text. */
  structure?: string;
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

/** True if the first message of the branch is really the start of the chat. */
function reachesRoot(branch: ClaudeMessage[]): boolean {
  const p = branch[0]?.parent_message_uuid;
  return !p || NO_PARENT.test(p);
}

function currentBranch(conv: ClaudeConversation): ClaudeMessage[] {
  const all = conv.chat_messages ?? [];
  const byUuid = new Map(all.filter((m) => m.uuid).map((m) => [m.uuid!, m]));
  const leaf = newestLeaf(all, byUuid, conv.current_leaf_message_uuid);
  if (!leaf) return all;
  const branch: ClaudeMessage[] = [];
  const seen = new Set<string>();
  let cur: ClaudeMessage | undefined = leaf;
  while (cur && cur.uuid && !seen.has(cur.uuid)) {
    seen.add(cur.uuid);
    branch.push(cur);
    cur = cur.parent_message_uuid ? byUuid.get(cur.parent_message_uuid) : undefined;
  }
  return branch.reverse();
}

/**
 * Leaf of the branch to export: the newest message that nobody replies to.
 * current_leaf_message_uuid is not trusted on its own: in long chats with a
 * retried or edited message it can point to a short, abandoned branch while
 * the real conversation continues on another one (seen in a real chat: 246
 * messages, the "current" leaf reached only 12). Branches are never mixed.
 */
function newestLeaf(
  all: ClaudeMessage[],
  byUuid: Map<string, ClaudeMessage>,
  declaredUuid?: string,
): ClaudeMessage | undefined {
  const parents = new Set(all.map((m) => m.parent_message_uuid).filter(Boolean));
  const leaves = all.filter((m) => m.uuid && !parents.has(m.uuid));
  const time = (m: ClaudeMessage) => Date.parse(m.created_at ?? '') || 0;
  let best: ClaudeMessage | undefined;
  for (const m of leaves) if (!best || time(m) >= time(best)) best = m;
  const declared = declaredUuid ? byUuid.get(declaredUuid) : undefined;
  // Same time (or no timestamps): keep the one the platform declares.
  if (declared && best && time(declared) >= time(best)) return declared;
  return best ?? declared;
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

/** Converts claude.ai's response into a Conversation. */
export function parseClaudeConversation(json: unknown, url: string): Conversation {
  const conv = (json ?? {}) as ClaudeConversation;
  if (!Array.isArray(conv.chat_messages)) throw new Error('unexpected response');
  const branch = currentBranch(conv);
  // A gap in the parent chain means older messages are missing from the response.
  const partial = !reachesRoot(branch);
  const artifacts = collectArtifacts(branch);
  const messages: Message[] = [];
  for (const m of branch) {
    const role: Role = m.sender === 'human' ? 'user' : 'assistant';
    const parts = Array.isArray(m.content)
      ? m.content.map((b) => blockText(b, artifacts))
      : [m.text ?? ''];
    const text = parts
      .map((p) => p.trim())
      .filter(Boolean)
      .join('\n\n');
    if (text) messages.push({ role, text, createdAt: str(m.created_at) });
  }
  return { title: str(conv.name)?.trim() ?? '', url, assistantName: 'Claude', messages,
    partial,
    structure: describeStructure(conv, branch),
  };
}


/** Shape of the response (no chat text), to diagnose incomplete exports. */
export function describeStructure(conv: ClaudeConversation, branch: ClaudeMessage[]): string {
  const all = conv.chat_messages ?? [];
  const index = new Map(all.map((m, i) => [m.uuid, i]));
  const kids = new Map<string, number>();
  for (const m of all) kids.set(m.parent_message_uuid ?? '', (kids.get(m.parent_message_uuid ?? '') ?? 0) + 1);
  const inBranch = new Set(branch.map((m) => m.uuid));
  const leafIdx = index.get(conv.current_leaf_message_uuid);
  const lines = [
    `total=${all.length} currentLeaf=${leafIdx ?? 'not-in-response'} branch=${branch.length}`,
    'idx|sender|parent|created|siblings|blocks|textLen|inBranch',
  ];
  all.forEach((m, i) => {
    const p = m.parent_message_uuid;
    const parent = !p ? 'none' : /^0{8}-/.test(p) ? 'ROOT0' : (index.get(p) ?? 'MISSING');
    const blocks = (m.content ?? []).map((b) => b.type).join('+');
    const len = (m.content ?? []).reduce((n, b) => n + (b.text?.length ?? 0), 0) + (m.text?.length ?? 0);
    lines.push(
      [i, m.sender, parent, m.created_at ?? '', kids.get(p ?? '') ?? 0, blocks, len, inBranch.has(m.uuid) ? 1 : 0].join('|'),
    );
  });
  return lines.join('\n');
}
