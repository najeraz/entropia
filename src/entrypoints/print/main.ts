// SPDX-License-Identifier: GPL-3.0-only
/**
 * Print page: shows the exported chat styled as a document and opens
 * Chrome's print dialog, where the user picks "Save as PDF". The document
 * title is the chat's title, so Chrome suggests it as the file name.
 */
import { browser } from '#imports';
import type { Conversation } from '@/lib/conversation';
import { exportLabels } from '@/lib/export-labels';
import { escapeHtml, renderMarkdown } from '@/lib/render';
import { takePrintJob } from '@/lib/print';
import { t } from '@/lib/i18n';

function render(conv: Conversation): string {
  const labels = exportLabels(conv);
  const title = escapeHtml(conv.title || labels.untitled);
  const turns = conv.messages
    .map(
      (m) => `${m.branch ? `<p class="branch">${escapeHtml(labels.branch(m.branch.n, m.branch.total))}</p>` : ''}<section class="turn ${m.role}">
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
  // Give the browser a moment to lay out the page before opening the dialog.
  setTimeout(() => window.print(), 300);
}

main();
