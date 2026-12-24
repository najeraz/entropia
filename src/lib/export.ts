// SPDX-License-Identifier: GPL-3.0-only
/**
 * Conversation export: Markdown (direct download) and the HTML that the print
 * page turns into a PDF (render.ts). Pure functions, except download().
 */
import type { Conversation, Role } from './conversation';

export type ExportFormat = 'markdown' | 'pdf';

export interface ExportLabels {
  /** Heading for each turn, by speaker. */
  roles: Record<Role, string>;
  untitled: string;
  /** "Exported from <url> on <date>", already translated. */
  source: string;
  /** "Branch 2 of 5" note where a sibling branch starts. */
  branch: (n: number, total: number) => string;
}

/**
 * Chat as Markdown. Each turn is a level-2 heading and the model's content is
 * left as is (it is already Markdown, code blocks included).
 */
export function toMarkdown(conv: Conversation, labels: ExportLabels): string {
  const out = [`# ${conv.title || labels.untitled}`, '', `> ${labels.source}`, ''];
  for (const m of conv.messages) {
    if (m.branch) out.push(`> ${labels.branch(m.branch.n, m.branch.total)}`, '');
    out.push(`## ${labels.roles[m.role]}`, '', m.text, '');
  }
  return out.join('\n');
}

/** File name valid on Windows, macOS and Linux. */
export function fileName(title: string, ext: string, fallback = 'chat'): string {
  const base =
    title
      .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^\.+|\.+$/g, '')
      .slice(0, 100)
      .trim() || fallback;
  return `${base}.${ext}`;
}

/** Downloads a text as a file from the current page. */
export function download(name: string, text: string, type = 'text/markdown'): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.style.display = 'none';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
