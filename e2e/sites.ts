// SPDX-License-Identifier: GPL-3.0-only
/**
 * Local copies of the sidebar of each site, reduced to what matters for
 * dragging chats, as seen on the real sites (2026-12):
 *
 * - chatgpt.com: links are draggable="false" with the title in a span. Its
 *   own pointer-based drag adds a fixed, pointer-events: none <div> to <body>
 *   with a copy of the row, at the top z-index.
 * - claude.ai: each chat is an <li> with the link and a "More options"
 *   button. Its own pointer-based drag cancels the native one and covers the
 *   whole page with a fixed layer marked data-drag-chrome, which draws the
 *   copy of the row and catches hit testing (elementFromPoint).
 *
 * Both drags only start after a few pixels of movement and end on release.
 */

export const CLAUDE_ID = 'cb27ee8a-c5a4-45c7-8692-b8d90ac16ef1';
export const CLAUDE_ID_2 = 'fdd00205-31e5-4bb4-9f98-f0731b9acb34';
export const CHATGPT_ID = '6b146698-fc98-83ea-99d6-8af2273774d5';

/** The site's own drag: shows `makePreview()` while the pointer moves. */
const siteDrag = (makePreview: string) => `
<script>
  let start = null, preview = null;
  addEventListener('pointerdown', (e) => {
    const a = e.target.closest('nav a');
    if (a) start = { x: e.clientX, y: e.clientY, title: a.innerText.trim() };
  });
  addEventListener('pointermove', (e) => {
    if (!start || !e.buttons) return;
    if (!preview && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 5) return;
    if (!preview) { preview = (${makePreview})(start.title); document.body.append(preview); }
    preview.move(e.clientX, e.clientY);
  });
  addEventListener('pointerup', () => { start = null; preview?.remove(); preview = null; });
</script>`;

export const chatgptPage = siteDrag(`(title) => {
  const layer = document.createElement('div');
  layer.id = 'site-preview';
  layer.style.cssText = 'position:fixed;top:0;left:0;z-index:2147483647;pointer-events:none';
  layer.innerHTML = '<div aria-hidden="true" inert><div class="sidebar-item" style="width:240px;height:36px">' + title + '</div></div>';
  layer.move = (x, y) => (layer.style.transform = 'translate(' + x + 'px,' + y + 'px)');
  return layer;
}`).concat(`
<nav style="position:fixed;left:0;top:0;width:260px">
  <div class="group"><a id="chat" draggable="false" href="/c/${CHATGPT_ID}"><span data-thread-title="true" draggable="false">Best iPads Under 1000</span></a></div>
  <div class="group"><a id="project" draggable="false" href="/g/g-p-6760aa-trips/project">Trips</a></div>
</nav>`);

export const claudePage = siteDrag(`(title) => {
  const layer = document.createElement('div');
  layer.setAttribute('data-drag-chrome', '');
  layer.setAttribute('aria-hidden', 'true');
  layer.style.cssText = 'position:fixed;inset:0;z-index:50';
  const row = document.createElement('div');
  row.id = 'site-preview';
  row.style.cssText = 'position:absolute;width:240px;height:32px';
  row.textContent = title;
  layer.append(row);
  layer.move = (x, y) => (row.style.transform = 'translate(' + x + 'px,' + y + 'px)');
  return layer;
}`).concat(`
<script>addEventListener('dragstart', (e) => e.target.closest?.('nav') && e.preventDefault());</script>
<nav style="position:fixed;left:0;top:0;width:260px"><ul>
  <li id="row"><a id="chat" href="/chat/${CLAUDE_ID}"><div>Sony WH-1000XM4 replacement ear pads</div></a><button aria-label="More options">…</button></li>
  <li><a id="chat2" href="/chat/${CLAUDE_ID_2}"><div>Gibberish input</div></a><button aria-label="More options">…</button></li>
</ul></nav>`);

/** A site with plain links that the browser drags natively (HTML5). */
export const nativeLinkPage = `
<nav style="position:fixed;left:0;top:0;width:260px">
  <a id="chat" href="/chat/${CLAUDE_ID}"><div>Native drag chat</div><div>2 hours ago</div></a>
</nav>`;
