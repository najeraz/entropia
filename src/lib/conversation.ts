// SPDX-License-Identifier: GPL-3.0-only
/**
 * Conversación lista para exportar, independiente de la plataforma, y el
 * traductor desde la respuesta JSON de claude.ai. Funciones puras: se prueban
 * sin navegador.
 */

export type Role = 'user' | 'assistant';

export interface Message {
  role: Role;
  /** Texto en Markdown, tal como lo escribió la persona o el modelo. */
  text: string;
  /** Marca de tiempo ISO, si la plataforma la da. */
  createdAt?: string;
}

export interface Conversation {
  title: string;
  url: string;
  /** Nombre del modelo en los encabezados del archivo ("Claude", "ChatGPT"). */
  assistantName: string;
  messages: Message[];
}

/* ---------- claude.ai ---------- */

/**
 * Forma (parcial) de GET /api/organizations/{org}/chat_conversations/{id}
 * ?tree=true&rendering_mode=messages. Es una API interna de claude.ai: todo se
 * trata como opcional y se valida al leerlo.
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
 * Rama visible de la conversación: desde la hoja actual se sube por
 * parent_message_uuid. Si no se puede (falta la hoja o hay un hueco), se usa el
 * orden en que vienen los mensajes.
 */
function currentBranch(conv: ClaudeConversation): ClaudeMessage[] {
  const all = conv.chat_messages ?? [];
  const byUuid = new Map(all.filter((m) => m.uuid).map((m) => [m.uuid!, m]));
  const leaf = conv.current_leaf_message_uuid && byUuid.get(conv.current_leaf_message_uuid);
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

export function fence(label: string, body: string, lang = ''): string {
  // Una valla más larga que cualquier secuencia de ``` que haya dentro.
  const longest = Math.max(2, ...[...body.matchAll(/`+/g)].map((m) => m[0].length));
  const ticks = '`'.repeat(longest + 1);
  return `**${label}**\n\n${ticks}${lang}\n${body.replace(/\n$/, '')}\n${ticks}`;
}

interface Artifact {
  content: string;
  title?: string;
  language?: string;
  /** Bloque que dejó el contenido final: ahí se muestra el artefacto. */
  last?: ClaudeBlock;
}

/**
 * Los artefactos se crean y luego se editan con bloques "update" (old_str →
 * new_str). Se reconstruye su versión final y se muestra una sola vez, en el
 * último bloque que lo tocó.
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
  // Búsquedas web, ejecución de código, razonamiento, etc. no se exportan.
  return '';
}

/** Traduce la respuesta de claude.ai a una Conversation. */
export function parseClaudeConversation(json: unknown, url: string): Conversation {
  const conv = (json ?? {}) as ClaudeConversation;
  if (!Array.isArray(conv.chat_messages)) throw new Error('unexpected response');
  const branch = currentBranch(conv);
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
  return { title: str(conv.name)?.trim() ?? '', url, assistantName: 'Claude', messages };
}
