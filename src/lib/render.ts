// SPDX-License-Identifier: GPL-3.0-only
/**
 * Markdown → HTML para la página de impresión (PDF). Va aparte de export.ts
 * para que `marked` no entre en el content script de claude.ai.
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
    // El HTML crudo del chat se muestra como texto, nunca se interpreta.
    html({ text }: Tokens.HTML | Tokens.Tag) {
      return escapeHtml(text);
    },
    // Solo enlaces http(s) y mailto; el resto queda como texto.
    link({ href, title, tokens }: Tokens.Link) {
      const text = this.parser.parseInline(tokens);
      if (!/^(https?:|mailto:)/i.test(href)) return text;
      const t = title ? ` title="${escapeHtml(title)}"` : '';
      return `<a href="${escapeHtml(href)}"${t}>${text}</a>`;
    },
    // Las imágenes no se descargan (nada sale del navegador): se deja el enlace.
    image({ href, text }: Tokens.Image) {
      return escapeHtml(text ? `[${text}](${href})` : href);
    },
  },
});

/** Markdown → HTML seguro (sin HTML crudo) para la página de impresión. */
export function renderMarkdown(text: string): string {
  return md.parse(text, { async: false }) as string;
}

