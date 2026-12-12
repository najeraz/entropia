// SPDX-License-Identifier: GPL-3.0-only
/**
 * Markdown → HTML for the print page (PDF). Kept apart from export.ts so
 * `marked` doesn't end up in the claude.ai content script.
 */
import { Marked, type Tokens } from 'marked';

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const md = new Marked({
  gfm: true,
  breaks: false,
  renderer: {
    // Raw HTML in the chat is shown as text, never interpreted.
    html({ text }: Tokens.HTML | Tokens.Tag) {
      return escapeHtml(text);
    },
    // Only http(s) and mailto links; anything else stays as text.
    link({ href, title, tokens }: Tokens.Link) {
      const text = this.parser.parseInline(tokens);
      if (!/^(https?:|mailto:)/i.test(href)) return text;
      const t = title ? ` title="${escapeHtml(title)}"` : '';
      return `<a href="${escapeHtml(href)}"${t}>${text}</a>`;
    },
    // Images are not downloaded (nothing leaves the browser): keep the link.
    image({ href, text }: Tokens.Image) {
      return escapeHtml(text ? `[${text}](${href})` : href);
    },
  },
});

/** Markdown → safe HTML (no raw HTML) for the print page. */
export function renderMarkdown(text: string): string {
  return md.parse(text, { async: false }) as string;
}

