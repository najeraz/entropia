// SPDX-License-Identifier: GPL-3.0-only
/**
 * Generates the Chrome Web Store assets in docs/store/assets/:
 * screenshots (1280x800) in English and Spanish and the small promo tile
 * (440x280). It also renders the extension icons in public/icon/ from
 * design/logo/icon/2d/icon.svg. The tile uses the wordmark render
 * design/logo/wordmark/concept-2/wordmark-color-a.png.
 *
 * The extension runs for real (built from this repo); claude.ai and
 * chatgpt.com are replaced by neutral mock pages, so no account is needed and
 * no real data appears.
 *
 * Usage: npm run build && node scripts/store-assets.mjs
 * (scripts/demo-video.mjs imports the mock pages from here.)
 * Requires Playwright with Chromium (not a project dependency).
 */
import { createRequire } from 'node:module';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Playwright is resolved like require() so a globally installed copy works too.
const { chromium } = createRequire(import.meta.url)('playwright');

const root = resolve(import.meta.dirname, '..');
const extPath = join(root, '.output/chrome-mv3');
const outDir = join(root, 'docs/store/assets');
const iconDir = join(root, 'public/icon');

// Fixed ids so the mock URLs and the seeded data match.
export const ID = {
  claude: ['3f1c2a9e-8b7d-4c6e-9a1b-2d3e4f5a6b7c', '7a8b9c0d-1e2f-4a3b-8c4d-5e6f7a8b9c0d', 'b1c2d3e4-f5a6-4b7c-8d9e-0f1a2b3c4d5e', 'c9d8e7f6-a5b4-4c3d-9e2f-1a0b9c8d7e6f'],
  chatgpt: ['5e4d3c2b-1a09-4f8e-b7d6-c5b4a3928170', '6f5e4d3c-2b1a-4098-8f7e-d6c5b4a39281', '0a1b2c3d-4e5f-4a6b-9c7d-8e9f0a1b2c3d'],
};

export const TEXT = {
  en: {
    folders: { work: 'Work', clients: 'Clients', research: 'Research', personal: 'Personal', recipes: 'Recipes', learning: 'Learning' },
    chats: {
      claude: ['Quarterly report outline', 'Pricing page copy', 'Literature review: sleep and memory', 'Weeknight pasta ideas'],
      chatgpt: ['Client onboarding email', 'Spanish verb drills', 'Survey results report'],
    },
    openClaude: 'Quarterly report outline',
    openChatgpt: 'Client onboarding email',
    query: 'report',
    conv: {
      claude: [
        ['user', 'Can you help me outline the quarterly report for the board? We need revenue, hiring and the product roadmap.'],
        ['ai', 'Sure. Here is a structure that keeps it to ten slides:\n\n1. Highlights of the quarter\n2. Revenue and margins against plan\n3. Hiring: roles filled and open\n4. Product roadmap: shipped, in progress, next\n5. Risks and asks for the board\n\nWould you like me to draft the highlights first?'],
        ['user', 'Yes, start with the highlights.'],
      ],
      chatgpt: [
        ['user', 'Write a short welcome email for new clients that explains the first week.'],
        ['ai', 'Subject: Welcome aboard!\n\nHi there,\n\nThanks for choosing us. During your first week we will set up your account, schedule a kickoff call and share a short plan with dates.\n\nIf anything comes up, just reply to this email.\n\nBest regards'],
      ],
    },
    input: 'Write a message…',
    tile: ['Folders for your AI chats', 'Claude and ChatGPT · 100% local'],
  },
  es: {
    folders: { work: 'Trabajo', clients: 'Clientes', research: 'Investigación', personal: 'Personal', recipes: 'Recetas', learning: 'Aprendizaje' },
    chats: {
      claude: ['Esquema del informe trimestral', 'Textos de la página de precios', 'Revisión de literatura: sueño y memoria', 'Ideas de pasta para entre semana'],
      chatgpt: ['Correo de bienvenida a clientes', 'Práctica de verbos en inglés', 'Informe de resultados de la encuesta'],
    },
    openClaude: 'Esquema del informe trimestral',
    openChatgpt: 'Correo de bienvenida a clientes',
    query: 'informe',
    conv: {
      claude: [
        ['user', '¿Me ayudas a armar el esquema del informe trimestral para el consejo? Necesitamos ingresos, contrataciones y la hoja de ruta del producto.'],
        ['ai', 'Claro. Esta estructura cabe en diez diapositivas:\n\n1. Lo más destacado del trimestre\n2. Ingresos y márgenes frente al plan\n3. Contrataciones: puestos cubiertos y abiertos\n4. Hoja de ruta: lanzado, en curso, siguiente\n5. Riesgos y peticiones al consejo\n\n¿Quieres que redacte primero lo más destacado?'],
        ['user', 'Sí, empieza por lo más destacado.'],
      ],
      chatgpt: [
        ['user', 'Escribe un correo corto de bienvenida para clientes nuevos que explique la primera semana.'],
        ['ai', 'Asunto: ¡Bienvenido!\n\nHola:\n\nGracias por elegirnos. Durante la primera semana configuraremos tu cuenta, agendaremos una llamada inicial y te enviaremos un plan breve con fechas.\n\nSi surge cualquier cosa, responde a este correo.\n\nUn saludo'],
      ],
    },
    input: 'Escribe un mensaje…',
    tile: ['Carpetas para tus chats de IA', 'Claude y ChatGPT · 100% local'],
  },
};

/**
 * A long linear conversation in the shape of claude.ai's API (about 420,000
 * characters, so the long-chat light reads yellow). Served to the mock page
 * when the person measures the chat; the text itself is never shown.
 */
export function longConversation(title) {
  const root = '00000000-0000-4000-8000-000000000000';
  const filler = 'Notes on the quarter: revenue, hiring and the roadmap, discussed in detail. '.repeat(70);
  const messages = Array.from({ length: 80 }, (_, i) => ({
    uuid: `m${i}`,
    parent_message_uuid: i === 0 ? root : `m${i - 1}`,
    sender: i % 2 === 0 ? 'human' : 'assistant',
    created_at: new Date(Date.UTC(2026, 11, 1, 10, i)).toISOString(),
    content: [{ type: 'text', text: filler.slice(0, 5200 + (i % 5) * 40) }],
  }));
  return { name: title, current_leaf_message_uuid: 'm79', chat_messages: messages };
}

export function seedData(tx) {
  const now = Date.now();
  const f = (id, name, parentId, order) => ({ id, name, parentId, order, createdAt: now, updatedAt: now });
  const folders = {
    work: f('work', tx.folders.work, null, 0),
    clients: f('clients', tx.folders.clients, 'work', 0),
    research: f('research', tx.folders.research, null, 1),
    learning: f('learning', tx.folders.learning, null, 2),
    personal: f('personal', tx.folders.personal, null, 3),
    recipes: f('recipes', tx.folders.recipes, 'personal', 0),
  };
  const place = { claude: ['work', 'work', 'research', 'recipes'], chatgpt: ['clients', 'learning', 'research'] };
  const items = {};
  for (const platform of ['claude', 'chatgpt']) {
    ID[platform].forEach((externalId, i) => {
      const id = `${platform}-${i}`;
      items[id] = {
        id, kind: 'chat', platform, externalId,
        url: platform === 'claude' ? `https://claude.ai/chat/${externalId}` : `https://chatgpt.com/c/${externalId}`,
        folderId: place[platform][i], order: i, title: tx.chats[platform][i], createdAt: now, updatedAt: now,
      };
    });
  }
  return { schemaVersion: 1, folders, items };
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const para = (s) => esc(s).split('\n\n').map((p) => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');

/** Neutral chat page: sidebar, conversation and input. No logos or brand art. */
export function mockPage({ title, site, accent, sidebar, ids, conv, input, dark }) {
  const bg = dark ? '#212121' : '#f7f6f2';
  const side = dark ? '#171717' : '#efede6';
  const fg = dark ? '#ececec' : '#2b2a27';
  const muted = dark ? '#9b9b9b' : '#7a776f';
  const bubble = dark ? '#303030' : '#e8e5dc';
  const msgs = conv.map(([who, text]) => who === 'user'
    ? `<div class="msg user"><div class="bubble">${para(text)}</div></div>`
    : `<div class="msg ai">${para(text)}</div>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
  *{box-sizing:border-box}body{margin:0;height:100vh;display:flex;font:15px/1.55 system-ui,sans-serif;background:${bg};color:${fg}}
  aside{width:260px;background:${side};padding:16px 12px;display:flex;flex-direction:column;gap:4px}
  .site{font-weight:600;padding:6px 10px 14px;color:${muted};font-size:13px;letter-spacing:.02em}
  .new{border:1px solid ${muted}55;border-radius:8px;padding:8px 10px;margin-bottom:10px}
  .s{display:block;text-decoration:none;padding:7px 10px;border-radius:8px;color:${fg};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14px}
  .s.on{background:${bubble}}
  main{flex:1;display:flex;flex-direction:column;align-items:center}
  .top{align-self:stretch;padding:14px 24px;font-weight:600;border-bottom:1px solid ${muted}22}
  .conv{flex:1;width:100%;max-width:720px;padding:28px 24px;overflow:hidden}
  .msg{margin:0 0 22px}.msg p{margin:0 0 10px}.user{display:flex;justify-content:flex-end}
  .bubble{background:${bubble};border-radius:16px;padding:10px 16px 2px;max-width:80%}
  .inp{width:100%;max-width:720px;margin:0 24px 28px;border:1px solid ${muted}55;border-radius:18px;padding:16px 18px;color:${muted};display:flex;justify-content:space-between}
  .send{width:28px;height:28px;border-radius:50%;background:${accent}}
  </style></head><body><aside><div class="site">${esc(site)}</div><div class="new">+</div>
  ${sidebar.map((s, i) => `<a class="s${i === 0 ? ' on' : ''}" href="${ids[i]}" data-chat="${i}" draggable="false">${esc(s)}</a>`).join('')}</aside>
  <main><div class="top">${esc(sidebar[0])}</div><div class="conv">${msgs}</div><div class="inp"><span>${esc(input)}</span><span class="send"></span></div></main></body></html>`;
}

// The icon is the «E» from the wordmark, drawn flat (design/logo/icon/2d/icon.svg).
const ICON_SOURCE = readFileSync(join(root, 'design/logo/icon/2d/icon.svg'), 'utf8').replace(/<!--.*?-->\s*/s, '');
// Wordmark render (concept 2, colour A) for the promo tile.
const WORDMARK = 'data:image/png;base64,' + readFileSync(join(root, 'design/logo/wordmark/concept-2/wordmark-color-a.png')).toString('base64');
const ICON_SVG = (size) => ICON_SOURCE.replace(/width="\d+" height="\d+"/, `width="${size}" height="${size}"`);

async function renderIcons(browser) {
  await mkdir(iconDir, { recursive: true });
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const size of [16, 32, 48, 128]) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<html><body style="margin:0;background:transparent">${ICON_SVG(size)}</body></html>`);
    await page.screenshot({ path: join(iconDir, `${size}.png`), omitBackground: true });
  }
  await page.close();
}

async function renderTile(browser, lang) {
  const [title, sub] = TEXT[lang].tile;
  const page = await browser.newPage({ viewport: { width: 440, height: 280 }, deviceScaleFactor: 1 });
  await page.setContent(`<html><body style="margin:0;width:440px;height:280px;display:flex;flex-direction:column;align-items:center;justify-content:center;background:#0B0D11;color:#F7F9FB;font-family:system-ui,sans-serif;text-align:center">
    <img src="${WORDMARK}" style="width:340px;margin-bottom:18px"><div>
    <div style="font-size:17px;line-height:1.3;margin-bottom:10px;white-space:nowrap">${esc(title)}</div>
    <div style="font-size:14px;color:#3FE3EE">${esc(sub)}</div></div></body></html>`);
  await page.screenshot({ path: join(outDir, `promo-tile-440x280-${lang}.png`) });
  await page.close();
}

async function shoot(lang) {
  const tx = TEXT[lang];
  const profile = await mkdtemp(join(tmpdir(), 'entropia-shots-'));
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    locale: lang,
    args: [`--disable-extensions-except=${extPath}`, `--load-extension=${extPath}`, `--lang=${lang}`],
  });
  try {
    let [sw] = ctx.serviceWorkers();
    if (!sw) sw = await ctx.waitForEvent('serviceworker');
    // Let onInstalled write its empty document first, so it cannot overwrite the seed.
    await new Promise((r) => setTimeout(r, 1500));
    await sw.evaluate((data) => chrome.storage.local.set({ entropia: data, entropia$: { v: 1 } }), seedData(tx));

    const claudeTitles = tx.chats.claude;
    const gptTitles = tx.chats.chatgpt;
    await ctx.route('https://claude.ai/**', (route) => route.request().url().includes('/api/')
      ? route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify(route.request().url().includes('/chat_conversations/') ? longConversation(tx.openClaude) : [{ uuid: 'org-1' }]),
      })
      : route.fulfill({
      contentType: 'text/html',
      body: mockPage({ title: `${tx.openClaude} - Claude`, site: 'claude.ai', accent: '#d97757', sidebar: claudeTitles, ids: ID.claude.map((id) => `/chat/${id}`), conv: tx.conv.claude, input: tx.input, dark: false }),
    }));
    await ctx.route('https://chatgpt.com/**', (route) => route.fulfill({
      contentType: 'text/html',
      body: mockPage({ title: tx.openChatgpt, site: 'chatgpt.com', accent: '#ececec', sidebar: gptTitles, ids: ID.chatgpt.map((id) => `/c/${id}`), conv: tx.conv.chatgpt, input: tx.input, dark: true }),
    }));

    const page = ctx.pages()[0] ?? (await ctx.newPage());
    const open = async (url) => {
      await page.goto(url);
      // The panel remembers it was open, so only press the button when it is closed.
      await page.locator('button.toggle').waitFor();
      await page.waitForTimeout(600);
      if (!(await page.locator('section.panel').count())) await page.locator('button.toggle').click();
      await page.locator('section.panel').waitFor();
      await page.waitForTimeout(300);
    };
    const shot = (n) => page.screenshot({ path: join(outDir, `screenshot-${n}-${lang}.png`) });

    // 1. Folders on claude.ai, with the open chat in a folder.
    await open(`https://claude.ai/chat/${ID.claude[0]}`);
    await shot(1);
    // 2. Long chat measured: yellow light and the button to continue in a new chat.
    await page.locator('.long-chat').click();
    await page.locator('.long-chat[data-detail*="~"]').waitFor();
    await page.waitForTimeout(500);
    await shot(2);
    // 3. The migrate menu: where to continue and what to take along.
    await page.locator('.migrate .split-arrow').click();
    await page.locator('.migrate .menu').waitFor();
    await page.waitForTimeout(500);
    await shot(3);
    await page.locator('.migrate .split-arrow').click();
    // 4. Same folders on chatgpt.com, with the current chat's actions.
    await open(`https://chatgpt.com/c/${ID.chatgpt[0]}`);
    await shot(4);
    // 5. Dragging a chat from the site's own sidebar onto a folder.
    await open(`https://claude.ai/chat/${ID.claude[0]}`);
    const from = await page.locator('aside a[data-chat="1"]').boundingBox();
    const to = await page.locator('.panel .row', { hasText: tx.folders.research }).first().boundingBox();
    await page.mouse.move(from.x + 60, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x + 60, to.y + to.height / 2, { steps: 25 });
    await page.waitForTimeout(400);
    await shot(5);
    await page.mouse.up();
  } finally {
    await ctx.close();
    await rm(profile, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await mkdir(outDir, { recursive: true });
  const browser = await chromium.launch();
  await renderIcons(browser);
  for (const lang of ['en', 'es']) await renderTile(browser, lang);
  await browser.close();
  for (const lang of ['en', 'es']) await shoot(lang);
  console.log('Assets written to', outDir, 'and', iconDir);
}
