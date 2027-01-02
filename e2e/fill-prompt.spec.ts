// SPDX-License-Identifier: GPL-3.0-only
/**
 * fillPrompt on a plain page: it refills a box the site wipes while starting up,
 * but never refills one the person emptied by sending the message.
 */
import { expect, test } from '@playwright/test';
import { fillPrompt } from '../src/lib/migrate/fill';

const html = `<div id="box" contenteditable="true" role="textbox" style="min-height:30px"></div>
<script>
  box.addEventListener('paste', (e) => { e.preventDefault(); box.textContent += e.clipboardData.getData('text/plain'); });
  // Enter sends: the message leaves the box, as on the real sites.
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); box.textContent = ''; } });
</script>`;

const run = (src: string, args: unknown[]) => `(${src})(...${JSON.stringify(args)})`;

test('does not fill again after the person sends the message', async ({ page }) => {
  await page.setContent(html);
  const filling = page.evaluate(run(fillPrompt.toString(), [['#box'], 'the request', 3000]));
  await expect(page.locator('#box')).toHaveText('the request');
  await page.waitForTimeout(800); // a person needs a moment: the fill has finished
  await page.locator('#box').press('Enter'); // a real key press, like sending
  const result = (await filling) as { ok: boolean };
  expect(result.ok).toBe(true);
  await page.waitForTimeout(1500);
  await expect(page.locator('#box')).toHaveText('');
});

test('fills only once when asked not to watch', async ({ page }) => {
  await page.setContent(html);
  const filling = page.evaluate(run(fillPrompt.toString(), [['#box'], 'the request', 3000, 0]));
  await expect(page.locator('#box')).toHaveText('the request');
  expect(((await filling) as { ok: boolean }).ok).toBe(true);
});
