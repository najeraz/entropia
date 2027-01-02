// SPDX-License-Identifier: GPL-3.0-only
/**
 * Generates the Chrome Web Store assets in docs/store/assets/:
 * screenshots (1280x800) in English and Spanish and the small promo tile
 * (440x280). It also renders the extension icons in public/icon/ from
 * design/logo/icon/2d/icon.svg. The tile uses the flat wordmark in
 * design/logo/wordmark/2d/ (see WORDMARK_FILE).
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
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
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
  gemini: ['c1d2e3f4a5b6c7d8', 'd2e3f4a5b6c7d8e9', 'e3f4a5b6c7d8e9f0'],
  grok: ['3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b', '4a3c9d2f-0b5e-4f70-9c8b-2d3e4f5a6b7c'],
  copilot: ['8d7c6b5a-4e3f-4a21-b098-7f6e5d4c3b2a'],
};

export const TEXT = {
  en: {
    folders: { work: 'Work', clients: 'Clients', research: 'Research', personal: 'Personal', recipes: 'Recipes', learning: 'Learning' },
    chats: {
      claude: ['Quarterly report outline', 'Pricing page copy', 'Literature review: sleep and memory', 'Weeknight pasta ideas'],
      chatgpt: ['Client onboarding email', 'Spanish verb drills', 'Survey results report'],
      gemini: ['Trip ideas for Oaxaca', 'Explain photosynthesis simply', 'Meal plan for the week'],
      grok: ['Compare two laptops for travel', 'Birthday party checklist'],
      copilot: ['Slides for the team meeting'],
    },
    openClaude: 'Quarterly report outline',
    openChatgpt: 'Client onboarding email',
    openGemini: 'Trip ideas for Oaxaca',
    openGrok: 'Compare two laptops for travel',
    query: 'report',
    insideQuery: 'revenue',
    insideTexts: ['The quarterly report needs revenue by region, revenue against plan and the margin bridge.', 'Pricing page copy: keep the revenue promise short, one line under the plan name.', 'Survey results report: link the answers to revenue per customer segment.'],
    conv: {
      claude: [
        ['user', 'Can you help me outline the quarterly report for the board? We need revenue, hiring and the product roadmap.'],
        ['ai', 'Sure. Here is a structure that keeps it to ten slides:\n\n1. Highlights of the quarter\n2. Revenue and margins against plan\n3. Hiring and product roadmap'],
        ['user', 'Yes, start with the highlights.'],
      ],
      gemini: [
        ['user', 'Plan three days in Oaxaca for two people who love food and markets.'],
        ['ai', 'Here is a relaxed plan:\n\nDay 1: Zócalo, the Benito Juárez market and a mole tasting.\n\nDay 2: Monte Albán in the morning, mezcal tour in the afternoon.\n\nDay 3: Hierve el Agua, then lunch in Teotitlán del Valle.'],
      ],
      chatgpt: [
        ['user', 'Write a short welcome email for new clients that explains the first week.'],
        ['ai', 'Subject: Welcome aboard!\n\nHi there,\n\nThanks for choosing us. During your first week we will set up your account, schedule a kickoff call and share a short plan with dates.\n\nIf anything comes up, just reply to this email.\n\nBest regards'],
      ],
      grok: [
        ['user', 'Compare two light laptops for travelling: battery life, weight and price.'],
        ['ai', 'Here is a quick comparison:\n\nLaptop A: 1.1 kg, about 14 hours of battery, mid price.\n\nLaptop B: 1.3 kg, about 11 hours of battery, lower price.\n\nIf you travel a lot, A wins on weight and battery; B is the better value.'],
      ],
    },
    input: 'Write a message…',
    tile: ['Folders for your AI chats', 'Claude, ChatGPT, Gemini, Copilot and Grok'],
    captions: ['Organize your chats in folders', 'Search from the toolbar, on any tab', 'One set of folders for five AIs', 'Prepare a new chat on another AI', 'Search inside every saved chat'],
  },
  es: {
    folders: { work: 'Trabajo', clients: 'Clientes', research: 'Investigación', personal: 'Personal', recipes: 'Recetas', learning: 'Aprendizaje' },
    chats: {
      claude: ['Esquema del informe trimestral', 'Textos de la página de precios', 'Revisión de literatura: sueño y memoria', 'Ideas de pasta para entre semana'],
      chatgpt: ['Correo de bienvenida a clientes', 'Práctica de verbos en inglés', 'Informe de resultados de la encuesta'],
      gemini: ['Ideas de viaje a Oaxaca', 'Explica la fotosíntesis fácil', 'Menú semanal'],
      grok: ['Compara dos laptops para viajar', 'Lista para la fiesta de cumpleaños'],
      copilot: ['Diapositivas para la junta del equipo'],
    },
    openClaude: 'Esquema del informe trimestral',
    openChatgpt: 'Correo de bienvenida a clientes',
    openGemini: 'Ideas de viaje a Oaxaca',
    openGrok: 'Compara dos laptops para viajar',
    query: 'informe',
    insideQuery: 'ingresos',
    insideTexts: ['El informe trimestral necesita ingresos por región, ingresos contra el plan y el puente de margen.', 'Texto de la página de precios: la promesa de ingresos en una línea bajo el nombre del plan.', 'Informe de resultados: relaciona las respuestas con los ingresos por segmento de cliente.'],
    conv: {
      claude: [
        ['user', '¿Me ayudas a armar el esquema del informe trimestral para el consejo? Necesitamos ingresos, contrataciones y la hoja de ruta del producto.'],
        ['ai', 'Claro. Esta estructura cabe en diez diapositivas:\n\n1. Lo más destacado del trimestre\n2. Ingresos y márgenes frente al plan\n3. Contrataciones y hoja de ruta'],
        ['user', 'Sí, empieza por lo más destacado.'],
      ],
      gemini: [
        ['user', 'Planea tres días en Oaxaca para dos personas que aman la comida y los mercados.'],
        ['ai', 'Este es un plan tranquilo:\n\nDía 1: Zócalo, mercado Benito Juárez y cata de mole.\n\nDía 2: Monte Albán por la mañana, ruta de mezcal por la tarde.\n\nDía 3: Hierve el Agua y comida en Teotitlán del Valle.'],
      ],
      chatgpt: [
        ['user', 'Escribe un correo corto de bienvenida para clientes nuevos que explique la primera semana.'],
        ['ai', 'Asunto: ¡Bienvenido!\n\nHola:\n\nGracias por elegirnos. Durante la primera semana configuraremos tu cuenta, agendaremos una llamada inicial y te enviaremos un plan breve con fechas.\n\nSi surge cualquier cosa, responde a este correo.\n\nUn saludo'],
      ],
      grok: [
        ['user', 'Compara dos laptops ligeras para viajar: batería, peso y precio.'],
        ['ai', 'Esta es una comparación rápida:\n\nLaptop A: 1.1 kg, unas 14 horas de batería, precio medio.\n\nLaptop B: 1.3 kg, unas 11 horas de batería, precio menor.\n\nSi viajas mucho, A gana en peso y batería; B es la mejor compra.'],
      ],
    },
    input: 'Escribe un mensaje…',
    tile: ['Carpetas para tus chats de IA', 'Claude, ChatGPT, Gemini, Copilot y Grok'],
    captions: ['Organiza tus chats en carpetas', 'Busca desde la barra, en cualquier pestaña', 'Un solo juego de carpetas para cinco IAs', 'Prepara un chat nuevo en otra IA', 'Busca dentro de todos los chats guardados'],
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
  const place = { claude: ['work', 'work', 'research', 'recipes'], chatgpt: ['clients', 'learning', 'research'], gemini: ['personal', 'learning', 'recipes'], grok: ['work', 'personal'], copilot: ['clients'] };
  const items = {};
  const urls = { claude: 'https://claude.ai/chat/', chatgpt: 'https://chatgpt.com/c/', gemini: 'https://gemini.google.com/app/', grok: 'https://grok.com/c/', copilot: 'https://copilot.com/chat/conversation/' };
  for (const platform of ['claude', 'chatgpt', 'gemini', 'grok', 'copilot']) {
    ID[platform].forEach((externalId, i) => {
      const id = `${platform}-${i}`;
      items[id] = {
        id, kind: 'chat', platform, externalId,
        url: urls[platform] + externalId,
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

/** Neutral Gemini page in the markup the extension reads (side list, user-query, model-response). */
export function mockGeminiPage({ title, sidebar, ids, conv, input }) {
  const turns = conv.map(([who, text]) => who === 'user'
    ? `<user-query><div class="query-text"><p class="query-text-line">${esc(text)}</p></div></user-query>`
    : `<model-response><message-content><div class="markdown">${para(text)}</div></message-content></model-response>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>Google Gemini</title><style>
  *{box-sizing:border-box}body{margin:0;height:100vh;display:flex;font:15px/1.55 system-ui,sans-serif;background:#fff;color:#1f1f1f}
  nav{width:260px;background:#f0f4f9;padding:16px 12px;display:flex;flex-direction:column;gap:4px}
  .site{font-weight:600;padding:6px 10px 14px;color:#5f6368;font-size:13px}
  .new{border-radius:18px;background:#dde3ea;padding:8px 14px;margin-bottom:10px;width:fit-content}
  conversations-list{display:flex;flex-direction:column;gap:2px}
  a.conversation{display:block;text-decoration:none;color:inherit;padding:7px 12px;border-radius:18px;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  a.selected{background:#d3e3fd}
  main{flex:1;display:flex;flex-direction:column;align-items:center}
  .top{align-self:stretch;padding:14px 24px;font-size:18px;color:#444}
  .conv{flex:1;width:100%;max-width:720px;padding:20px 24px;overflow:hidden}
  user-query{display:flex;justify-content:flex-end;margin:0 0 22px}
  .query-text{background:#e9eef6;border-radius:20px;padding:10px 18px 2px;max-width:80%}
  model-response{display:block;margin:0 0 22px}.markdown p{margin:0 0 10px}
  .inp{width:100%;max-width:720px;margin:0 24px 28px;border-radius:28px;background:#f0f4f9;padding:16px 22px;color:#5f6368}
  </style></head><body><nav><div class="site">gemini.google.com</div><div class="new">+</div><conversations-list>
  ${sidebar.map((t, i) => `<a data-test-id="conversation" class="conversation${i === 0 ? ' selected' : ''}" href="${ids[i]}" data-chat="${i}" draggable="false"><div class="conversation-title">${esc(t)}</div></a>`).join('')}
  </conversations-list></nav><main><div class="top">${esc(sidebar[0])}</div><infinite-scroller class="conv">${turns}</infinite-scroller><div class="inp">${esc(input)}</div></main></body></html>`;
}

/** Neutral Grok page in the markup the extension reads (user-message / assistant-message turns, buttons in the list). */
export function mockGrokPage({ title, sidebar, ids, conv, input }) {
  const turns = conv.map(([who, text], i) => who === 'user'
    ? `<div id="response-${i}"><div data-user-message-row=""><div><div role="article" data-testid="user-message" data-message-bubble=""><h2 data-no-copy="true">You</h2><span data-bubble-text="">${para(text)}</span></div></div></div></div>`
    : `<div id="response-${i}"><div role="article" data-testid="assistant-message" data-message-bubble=""><h2 data-no-copy="true">Grok</h2><div>${para(text)}</div></div></div>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>
  *{box-sizing:border-box}body{margin:0;height:100vh;display:flex;font:15px/1.55 system-ui,sans-serif;background:#0b0b0c;color:#e8e8e8}
  nav{width:260px;background:#101012;padding:16px 12px;display:flex;flex-direction:column;gap:4px;border-right:1px solid #ffffff14}
  .site{font-weight:600;padding:6px 10px 14px;color:#9a9a9f;font-size:13px}
  .new{border:1px solid #ffffff22;border-radius:10px;padding:8px 12px;margin-bottom:10px;width:fit-content}
  nav button.row{all:unset;display:block;cursor:pointer;padding:7px 12px;border-radius:10px;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  nav button.row.on{background:#ffffff14}
  main{flex:1;display:flex;flex-direction:column;align-items:center}
  .top{align-self:stretch;padding:14px 24px;font-weight:600;border-bottom:1px solid #ffffff12}
  .conv{flex:1;width:100%;max-width:720px;padding:28px 24px;overflow:hidden}
  [data-testid=user-message]{background:#1d1d20;border-radius:16px;padding:10px 16px 2px;margin:0 0 22px 20%}
  [data-testid=assistant-message]{margin:0 0 22px}[data-testid=assistant-message] p{margin:0 0 10px}h2{display:none}
  .inp{width:100%;max-width:720px;margin:0 24px 28px;border:1px solid #ffffff22;border-radius:22px;padding:16px 20px;color:#8c8c92}
  </style></head><body><nav><div class="site">grok.com</div><div class="new">+</div>
  ${sidebar.map((t, i) => `<button class="row${i === 0 ? ' on' : ''}" type="button" draggable="true" data-id="${ids[i]}">${esc(t)}</button>`).join('')}</nav>
  <main><div class="top">${esc(sidebar[0])}</div><div class="conv">${turns}</div><div class="inp">${esc(input)}</div></main>
  <script>
    // Grok's rows are draggable buttons with no link: the chat's id travels in the drag data, and Grok stops the event.
    for (const b of document.querySelectorAll('nav button.row')) b.addEventListener('dragstart', (e) => {
      e.dataTransfer.setData('application/x-grok-conversation-id', b.dataset.id);
      e.dataTransfer.effectAllowed = 'move';
      e.stopPropagation();
    });
  </script></body></html>`;
}

/**
 * A copy of the build for the store images: Gemini, Copilot and Grok are allowed (Chrome's
 * permission prompt cannot be answered here) and the toolbar menu page can be
 * framed by the mock toolbar. The extension code itself is untouched.
 */
export async function storeExtension() {
  const dir = await mkdtemp(join(tmpdir(), 'entropia-ext-'));
  await cp(extPath, dir, { recursive: true });
  const file = join(dir, 'manifest.json');
  const manifest = JSON.parse(readFileSync(file, 'utf8'));
  // The optional sites are allowed in this copy; the build itself still asks for them one by one.
  const optional = [['gemini', ['https://gemini.google.com/*']], ['copilot', ['https://copilot.microsoft.com/*', 'https://copilot.com/*']], ['grok', ['https://grok.com/*']]];
  for (const [name, matches] of optional) {
    manifest.host_permissions.push(...matches);
    manifest.content_scripts.push({ matches, js: [`content-scripts/${name}.js`] });
  }
  // The content scripts load their styles through web accessible resources: keep them for these sites too.
  const extra = optional.flatMap(([, m]) => m);
  manifest.web_accessible_resources = (manifest.web_accessible_resources ?? []).map((r) => ({ ...r, matches: [...(r.matches ?? []), ...extra] }));
  manifest.web_accessible_resources.push({ resources: ['popup.html', 'assets/*', 'chunks/*'], matches: ['<all_urls>'] });
  await writeFile(file, JSON.stringify(manifest));
  return dir;
}

/** A browser-like page with the toolbar menu open, for the screenshot of the toolbar icon. */
export function toolbarPage(extId, lang, bgHtml = '', popupImg = null) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>Toolbar</title><style>
  body{margin:0;height:100vh;background:#dfe3e8;font:14px system-ui,sans-serif}
  .bar{height:56px;background:#f1f3f4;border-bottom:1px solid #c7cacd;display:flex;align-items:center;padding:0 16px;gap:12px}
  .url{flex:1;background:#fff;border-radius:18px;height:34px;display:flex;align-items:center;padding:0 16px;color:#5f6368}
  .e{width:28px;height:28px;background:#0B0D11;border-radius:6px;color:#fff;font-weight:700;display:grid;place-items:center}
  iframe.bg{position:fixed;left:0;top:57px;width:100%;height:calc(100% - 57px)}
  iframe#popup{position:fixed;right:16px;top:58px;border:0;width:260px;height:185px;border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.35)}
  img#popup{position:fixed;right:16px;top:58px;border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.35)}
  </style></head><body><div class="bar"><div class="url">${lang === 'es' ? 'Nueva pestaña' : 'New tab'}</div><div class="e">E</div></div>
  <iframe class="bg" srcdoc="${bgHtml}"></iframe>
  ${popupImg ? `<img id="popup" src="${popupImg.src}" style="width:${popupImg.width}px">` : `<iframe id="popup" src="chrome-extension://${extId}/popup.html"></iframe>`}</body></html>`;
}

/** A blank browser tab with the toolbar menu open, for the screenshot of the toolbar icon (the menu is an image). */
export function blankTabPage(lang, popupImg) {
  return `<!doctype html><html><head><meta charset="utf-8"><title>Toolbar</title><style>
  body{margin:0;height:100vh;background:#fff;font:18px system-ui,sans-serif}
  .bar{margin-top:60px;height:64px;background:#f1f3f4;border-bottom:1px solid #c7cacd;display:flex;align-items:center;padding:0 20px;gap:14px}
  .url{flex:1;background:#fff;border-radius:22px;height:42px;display:flex;align-items:center;padding:0 20px;color:#5f6368}
  .e{width:38px;height:38px;background:#0B0D11;border-radius:8px;color:#fff;font-weight:700;display:grid;place-items:center;font-size:20px}
  img{position:fixed;right:24px;top:132px;border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.35)}
  </style></head><body><div class="bar"><div class="url">${lang === 'es' ? 'Nueva pestaña' : 'New tab'}</div><div class="e">E</div></div>
  <img src="${popupImg.src}" style="width:${popupImg.width}px"></body></html>`;
}

// The icon is the «E» from the wordmark, drawn flat (design/logo/icon/2d/icon.svg).
const ICON_SOURCE = readFileSync(join(root, 'design/logo/icon/2d/icon.svg'), 'utf8').replace(/<!--.*?-->\s*/s, '');
// Flat 2D wordmark, used as drawn, for the promo tile.
// Change this one name to use another wordmark from design/logo/wordmark/2d/.
const WORDMARK_FILE = 'linea-1.svg';
const WORDMARK = 'data:image/svg+xml;base64,' + readFileSync(join(root, 'design/logo/wordmark/2d', WORDMARK_FILE)).toString('base64');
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
  // The wordmark's own background is the tile's; the image is only moved up to leave room for the text.
  await page.setContent(`<html><body style="margin:0;width:440px;height:280px;position:relative;overflow:hidden;background:#0B0D11;color:#F7F9FB;font-family:system-ui,sans-serif;text-align:center">
    <img src="${WORDMARK}" style="position:absolute;left:0;top:-52px;width:440px">
    <div style="position:absolute;left:0;right:0;top:176px">
    <div style="font-size:17px;line-height:1.3;margin-bottom:10px;white-space:nowrap">${esc(title)}</div>
    <div style="font-size:14px;color:#3FE3EE">${esc(sub)}</div></div></body></html>`);
  await page.screenshot({ path: join(outDir, `promo-tile-440x280-${lang}.png`) });
  await page.close();
}

async function shoot(lang) {
  const tx = TEXT[lang];
  const profile = await mkdtemp(join(tmpdir(), 'entropia-shots-'));
  const ext = await storeExtension();
  const ctx = await chromium.launchPersistentContext(profile, {
    channel: 'chromium',
    viewport: { width: 1000, height: 625 },
    deviceScaleFactor: 1.28,
    locale: lang,
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, `--lang=${lang}`],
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
      body: mockPage({ title: tx.openChatgpt, site: 'chatgpt.com', accent: '#10a37f', sidebar: gptTitles, ids: ID.chatgpt.map((id) => `/c/${id}`), conv: tx.conv.chatgpt, input: tx.input, dark: false }),
    }));

    await ctx.route('https://gemini.google.com/**', (route) => route.fulfill({
      contentType: 'text/html',
      body: mockGeminiPage({ title: tx.openGemini, sidebar: tx.chats.gemini, ids: ID.gemini.map((id) => `/app/${id}`), conv: tx.conv.gemini, input: tx.input }),
    }));
    await ctx.route('https://grok.com/**', (route) => route.fulfill({
      contentType: 'text/html',
      body: mockGrokPage({ title: tx.openGrok, sidebar: tx.chats.grok, ids: ID.grok, conv: tx.conv.grok, input: tx.input }),
    }));
    let popupImg = null;
    await ctx.route('https://toolbar.example/**', (route) => route.fulfill({ contentType: 'text/html', body: popupImg ? blankTabPage(lang, popupImg) : toolbarPage(sw.url().split('/')[2], lang, mockPage({ title: tx.openClaude, site: 'claude.ai', accent: '#d97757', sidebar: tx.chats.claude, ids: ID.claude.map((id) => `/chat/${id}`), conv: tx.conv.claude, input: tx.input, dark: false }).replace(/&/g, '&amp;').replace(/"/g, '&quot;')) }));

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
    // One short caption per image, always in the same place; the mock page's own title bar is hidden under it.
    const shot = async (n, k = 1) => {
      await page.evaluate(({ text, k }) => {
        document.getElementById('store-caption')?.remove();
        const style = document.createElement('style');
        style.textContent = '.top{visibility:hidden}';
        const cap = document.createElement('div');
        cap.id = 'store-caption';
        cap.textContent = text;
        cap.style.cssText = `position:fixed;left:0;right:0;top:0;height:${60 * k}px;z-index:2147483647;background:#0B0D11;color:#F7F9FB;font:700 ${30 * k}px system-ui,sans-serif;display:flex;align-items:center;justify-content:center`;
        document.head.append(style);
        document.body.append(cap);
      }, { text: tx.captions[n - 1], k });
      await page.screenshot({ path: join(outDir, `screenshot-${n}-${lang}.png`) });
    };

    // 1. Folders on chatgpt.com: the tree and the search box are the protagonists.
    await open(`https://chatgpt.com/c/${ID.chatgpt[0]}`);
    await page.waitForTimeout(600);
    await shot(1);
    // Copies of three chats (as if saved with the sheet icon) so the panel can search inside them.
    const menu2 = await ctx.newPage();
    await menu2.goto(`chrome-extension://${sw.url().split('/')[2]}/popup.html`);
    const seeded = [['claude', ID.claude[0], tx.chats.claude[0], 'https://claude.ai/chat/'], ['claude', ID.claude[1], tx.chats.claude[1], 'https://claude.ai/chat/'], ['chatgpt', ID.chatgpt[2], tx.chats.chatgpt[2], 'https://chatgpt.com/c/']];
    for (const [i, [platform, id, title, base]] of seeded.entries()) {
      await menu2.evaluate((r) => chrome.runtime.sendMessage({ type: 'entropia:store', req: r }), { op: 'save', chat: { platform, externalId: id, title, url: base + id, savedAt: Date.now(), messages: [{ role: 'assistant', text: tx.insideTexts[i] }] } });
    }
    // 2. The toolbar icon menu, searching all saved chats from any tab. The menu is shot on its own
    //    page at the same zoom as the rest and placed under a mock toolbar.
    const menu = await ctx.newPage();
    await menu.goto(`chrome-extension://${sw.url().split('/')[2]}/popup.html`);
    await menu.evaluate(() => { document.documentElement.style.zoom = '2'; });
    await menu.locator('#q').fill(tx.query);
    await menu.waitForTimeout(500);
    const png = await menu.locator('body').screenshot();
    await menu.close();
    popupImg = { src: `data:image/png;base64,${png.toString('base64')}`, width: Math.round(png.readUInt32BE(16) / 1.28) };
    await page.goto('https://toolbar.example/');
    await page.waitForTimeout(500);
    await shot(2);
    // 3. The same folders on Grok, which is dark (the other sites' chats carry a label).
    await open(`https://grok.com/c/${ID.grok[0]}`);
    await shot(3);
    // 4. Prepare a new chat on another AI: where to, and what to take along.
    await open(`https://claude.ai/chat/${ID.claude[0]}`);
    await page.locator('.migrate .split-arrow').click();
    await page.locator('.migrate .menu').waitFor();
    await page.waitForTimeout(500);
    await shot(4);
    await page.locator('.migrate .split-arrow').click();
    // 5. Search inside the saved chats: titles first, then the matches inside, with the words marked.
    await menu2.close();
    await open(`https://chatgpt.com/c/${ID.chatgpt[0]}`);
    await page.locator('.panel .search-input').fill(tx.insideQuery);
    await page.locator('.panel .result-heading').first().waitFor();
    await page.waitForTimeout(600);
    await shot(5);
  } finally {
    await ctx.close();
    await rm(profile, { recursive: true, force: true });
    await rm(ext, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await mkdir(outDir, { recursive: true });
  const browser = await chromium.launch();
  await renderIcons(browser);
  for (const lang of ['en', 'es']) await renderTile(browser, lang);
  await browser.close();
  for (const lang of (process.env.STORE_LANGS ?? 'en,es').split(',')) await shoot(lang);
  console.log('Assets written to', outDir, 'and', iconDir);
}
