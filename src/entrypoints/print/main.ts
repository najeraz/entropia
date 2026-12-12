// SPDX-License-Identifier: GPL-3.0-only
/**
 * Página de impresión: muestra el chat exportado con estilo de documento y
 * abre el diálogo de impresión de Chrome, donde se elige "Guardar como PDF".
 * El título del documento es el del chat, así Chrome lo propone como nombre
 * del archivo.
 */
import { browser } from '#imports';
import type { Conversation } from '@/lib/conversation';
import { exportLabels } from '@/lib/export-labels';
import { escapeHtml, renderMarkdown } from '@/lib/render';
import { takePrintJob } from '@/lib/print';
import { t } from '@/lib/i18n';

function render(conv: Conversation): string {
  const labels = exportLabels(conv.url);
  const title = escapeHtml(conv.title || labels.untitled);
  const turns = conv.messages
    .map(
      (m) => `<section class="turn ${m.role}">
  <h2>${escapeHtml(labels.roles[m.role])}</h2>
  <div class="body">${renderMarkdown(m.text)}</div>
</section>`,
    )
    .join('\n');
  return `<h1>${title}</h1>\n<p class="source">${escapeHtml(labels.source)}</p>\n${turns}`;
}

async function main() {
  document.documentElement.lang = browser.i18n.getUILanguage();
  const doc = document.getElementById('doc')!;
  const conv = await takePrintJob(location.hash.slice(1));
  if (!conv) {
    doc.innerHTML = `<p class="missing">${escapeHtml(t('printMissing'))}</p>`;
    return;
  }
  document.title = conv.title || t('untitledChat');
  doc.innerHTML = render(conv);
  document.getElementById('hint')!.textContent = t('printHint');
  const button = document.getElementById('print')!;
  button.textContent = t('printAgain');
  button.addEventListener('click', () => window.print());
  document.getElementById('toolbar')!.hidden = false;
  // Un respiro para que el navegador maquete antes de abrir el diálogo.
  setTimeout(() => window.print(), 300);
}

main();
