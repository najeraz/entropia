// SPDX-License-Identifier: GPL-3.0-only
/**
 * Exportación de una conversación: Markdown (descarga directa) y el HTML que
 * la página de impresión convierte en PDF (render.ts). Funciones puras, salvo
 * download().
 */
import type { Conversation, Role } from './conversation';

export type ExportFormat = 'markdown' | 'pdf';

export interface ExportLabels {
  /** Encabezado de cada turno según quién habla. */
  roles: Record<Role, string>;
  untitled: string;
  /** "Exported from <url> on <date>" ya traducido. */
  source: string;
}

/**
 * Markdown del chat. Cada turno es un encabezado de nivel 2 y el contenido del
 * modelo se deja tal cual (ya es Markdown: bloques de código incluidos).
 */
export function toMarkdown(conv: Conversation, labels: ExportLabels): string {
  const out = [`# ${conv.title || labels.untitled}`, '', `> ${labels.source}`, ''];
  for (const m of conv.messages) {
    out.push(`## ${labels.roles[m.role]}`, '', m.text, '');
  }
  return out.join('\n');
}

/** Nombre de archivo válido en Windows, macOS y Linux. */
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

/** Descarga un texto como archivo desde la página actual. */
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
