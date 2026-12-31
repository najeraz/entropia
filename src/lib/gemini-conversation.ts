// SPDX-License-Identifier: GPL-3.0-only
/**
 * Turns the Gemini page (gemini.google.com) into the shared Conversation.
 *
 * Unlike Claude and ChatGPT, Gemini has no readable JSON API: its web app
 * talks to Google through opaque batch calls. So the chat is read from the
 * page itself, which is also what the person sees. It only knows the turns
 * the page has loaded; the adapter scrolls the chat to the top first so
 * older turns are loaded too.
 *
 * Markup (not an official API, checked against Gemini's page in 2026-12):
 * every turn is a <user-query> followed by a <model-response>; the reply's
 * rendered Markdown lives in <message-content> .markdown.
 */
import type { ChatCount, Conversation, Message, Role } from './conversation';

/** Message elements, in page order. */
export const GEMINI_MESSAGE_SELECTOR = 'user-query, model-response';

const SKIP_TAGS = new Set([
  'script',
  'style',
  'button',
  'mat-icon',
  'svg',
  'source-footnote',
  'sources-carousel-inline',
  'response-element-actions',
]);

function inlineText(node: Node): string {
  return (node.textContent ?? '').replace(/\s+/g, ' ');
}

/** Language of a code block: its language class, or the block's own label. */
function codeLanguage(pre: Element): string {
  const code = pre.querySelector('code');
  const fromClass = /(?:^|\s)language-([\w+#-]+)/.exec(code?.className ?? '')?.[1];
  if (fromClass) return fromClass;
  const label = pre.closest('code-block')?.querySelector('.code-block-decoration > span');
  const text = label?.textContent?.trim().toLowerCase() ?? '';
  return /^[\w+#-]{1,20}$/.test(text) ? text : '';
}

function fenced(body: string, lang: string): string {
  const longest = Math.max(2, ...[...body.matchAll(/`+/g)].map((m) => m[0].length));
  const ticks = '`'.repeat(longest + 1);
  return `${ticks}${lang}\n${body.replace(/\n$/, '')}\n${ticks}`;
}

function table(el: Element): string {
  const rows = [...el.querySelectorAll('tr')].map((tr) =>
    [...tr.children].map((c) => inline(c).replace(/\|/g, '\\|').replace(/\n+/g, ' ').trim()),
  );
  if (!rows.length) return '';
  const width = Math.max(...rows.map((r) => r.length));
  const line = (r: string[]) => `| ${Array.from({ length: width }, (_, i) => r[i] ?? '').join(' | ')} |`;
  return [line(rows[0]!), line(Array(width).fill('---')), ...rows.slice(1).map(line)].join('\n');
}

/** Inline content of an element, as Markdown. */
function inline(el: Node): string {
  let out = '';
  for (const n of el.childNodes) {
    if (n.nodeType === 3) {
      out += inlineText(n);
      continue;
    }
    if (n.nodeType !== 1) continue;
    const e = n as Element;
    const tag = e.tagName.toLowerCase();
    if (SKIP_TAGS.has(tag)) continue;
    const math = e.getAttribute('data-math');
    if (math) {
      out += e.classList.contains('math-block') ? `\n\n$$\n${math}\n$$\n\n` : `$${math}$`;
      continue;
    }
    if (tag === 'br') out += '\n';
    else if (tag === 'strong' || tag === 'b') out += `**${inline(e).trim()}**`;
    else if (tag === 'em' || tag === 'i') out += `*${inline(e).trim()}*`;
    else if (tag === 'code') out += `\`${(e.textContent ?? '').replace(/`/g, "'")}\``;
    else if (tag === 'a') {
      const text = inline(e).trim();
      const href = e.getAttribute('href');
      out += href && text ? `[${text}](${href})` : text;
    } else if (tag === 'pre' || /^(h[1-6]|p|ul|ol|table|blockquote|hr)$/.test(tag) || tag === 'code-block') {
      out += `\n\n${block(e, 0)}\n\n`;
    } else out += inline(e);
  }
  return out;
}

function list(el: Element, depth: number): string {
  const ordered = el.tagName.toLowerCase() === 'ol';
  const start = Number(el.getAttribute('start')) || 1;
  const pad = '   '.repeat(depth);
  return [...el.children]
    .filter((c) => c.tagName.toLowerCase() === 'li')
    .map((li, i) => {
      const marker = ordered ? `${start + i}.` : '-';
      // Text of the item, then its nested lists.
      const parts: string[] = [];
      let text = '';
      for (const n of li.childNodes) {
        const tag = n.nodeType === 1 ? (n as Element).tagName.toLowerCase() : '';
        if (tag === 'ul' || tag === 'ol') {
          parts.push(list(n as Element, depth + 1));
        } else if (tag === 'pre' || tag === 'code-block') {
          parts.push(
            block(n as Element, depth + 1)
              .split('\n')
              .map((l) => `${pad}   ${l}`)
              .join('\n'),
          );
        } else text += n.nodeType === 3 ? inlineText(n) : inline({ childNodes: [n] } as unknown as Node);
      }
      return [`${pad}${marker} ${text.trim()}`, ...parts].join('\n');
    })
    .join('\n');
}

/** A block element (or a container of blocks), as Markdown. */
function block(el: Element, depth: number): string {
  const tag = el.tagName.toLowerCase();
  if (SKIP_TAGS.has(tag)) return '';
  if (tag === 'pre') return fenced(el.textContent ?? '', codeLanguage(el));
  if (tag === 'code-block') {
    const pre = el.querySelector('pre');
    return pre ? block(pre, depth) : '';
  }
  if (/^h[1-6]$/.test(tag)) return `${'#'.repeat(Number(tag[1]))} ${inline(el).trim()}`;
  if (tag === 'ul' || tag === 'ol') return list(el, depth);
  if (tag === 'hr') return '---';
  if (tag === 'table') return table(el);
  if (tag === 'blockquote') {
    return block2(el)
      .split('\n')
      .map((l) => `> ${l}`.trimEnd())
      .join('\n');
  }
  if (tag === 'p') return inline(el).trim();
  return block2(el);
}

/** Children of a container: blocks stay apart, loose inline runs are grouped. */
export function block2(el: Element): string {
  const parts: string[] = [];
  let run: Node[] = [];
  const flush = () => {
    if (!run.length) return;
    const text = inline({ childNodes: run } as unknown as Node).trim();
    if (text) parts.push(text);
    run = [];
  };
  for (const n of el.childNodes) {
    const tag = n.nodeType === 1 ? (n as Element).tagName.toLowerCase() : '';
    const isBlock =
      /^(h[1-6]|p|ul|ol|pre|table|blockquote|hr|div|section|code-block|message-content)$/.test(tag) &&
      !(n as Element).getAttribute('data-math');
    if (isBlock) {
      flush();
      const md = block(n as Element, 0).trim();
      if (md) parts.push(md);
    } else run.push(n);
  }
  flush();
  return parts.join('\n\n');
}

/** Markdown of a reply, from its rendered HTML. */
export function replyMarkdown(el: Element): string {
  const root = el.querySelector('message-content .markdown, .markdown') ?? el.querySelector('message-content') ?? el;
  return block2(root).replace(/\n{3,}/g, '\n\n').trim();
}

/** Text of a question: the lines the person typed. */
export function queryText(el: Element): string {
  const lines = [...el.querySelectorAll('.query-text-line, .query-text p')];
  if (lines.length) return lines.map((l) => (l.textContent ?? '').trim()).join('\n').trim();
  const box = el.querySelector('.query-text') ?? el;
  return (box.textContent ?? '').replace(/^\s*You said\s*/i, '').trim();
}

/** Converts the loaded page into a Conversation (a single branch: Gemini shows one). */
export function parseGeminiPage(doc: Document, url: string, title: string): Conversation {
  const messages: Message[] = [];
  const total: ChatCount = { messages: 0, chars: 0 };
  for (const el of doc.querySelectorAll(GEMINI_MESSAGE_SELECTOR)) {
    const role: Role = el.tagName.toLowerCase() === 'user-query' ? 'user' : 'assistant';
    const text = role === 'user' ? queryText(el) : replyMarkdown(el);
    if (!text) continue;
    messages.push({ role, text });
    total.messages += 1;
    total.chars += text.length;
  }
  if (!messages.length) throw new Error('no messages on the page');
  return {
    title,
    url,
    assistantName: 'Gemini',
    messages,
    size: { total, branch: { ...total } },
    branchTail: messages.slice(-8).map(({ role, text }) => ({ role, text })),
  };
}
