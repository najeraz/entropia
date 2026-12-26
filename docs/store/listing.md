# Chrome Web Store listing

Texts for the **Store listing** tab of the Chrome Web Store developer
dashboard, in English (default locale) and Spanish. The images are in
[assets/](assets/); regenerate them with `npm run store-assets` (see
[README.md](README.md)).

## Common fields

| Field | Value |
| --- | --- |
| Name | Entropía (taken from the manifest, `extName`) |
| Category | Productivity › Tools (alternative: Productivity › Workflow & Planning) |
| Language | English (default); add Spanish as a second listing language |
| Store icon (128x128) | [`public/icon/128.png`](https://github.com/najeraz/entropia/blob/main/public/icon/128.png) |
| Small promo tile (440x280) | [`assets/promo-tile-440x280-en.png`](assets/promo-tile-440x280-en.png) / [`-es`](assets/promo-tile-440x280-es.png) |
| Screenshots (1280x800) | `assets/screenshot-{1,2,3,4,5}-{en,es}.png` |
| Homepage URL | <https://github.com/najeraz/entropia> (or the landing page, KAN-25) |
| Support URL | <https://github.com/najeraz/entropia/issues> |
| Promo video (optional) | YouTube link; see [Demo video](#demo-video) |
| Mature content | No |

The summary under the name comes from the manifest description
(`extDescription` in `public/_locales/*/messages.json`, at most 132
characters), so it is translated automatically.

Screenshot captions, in order:

1. Folders and subfolders for your chats, with the open chat already filed.
2. Search every saved chat by title, on Claude and ChatGPT at once.
3. The same folders on chatgpt.com: one set shared by both sites.
4. Dragging a chat from the site's own chat list straight into a folder.

## English

**Summary (manifest, 108 characters)**

> Folders, search and Markdown/PDF export for your Claude and ChatGPT chats.
> Everything stays in your browser.

**Detailed description**

```text
Your AI chats pile up fast. Entropía gives them folders.

Entropía adds a small floating panel to claude.ai and chatgpt.com where you organize your conversations the way you want, without touching the sites' own interface. Open it with the E button in the bottom-right corner.

WHAT YOU CAN DO
• Create folders and subfolders, rename them and delete them (deleting a folder never deletes a chat; its content moves up one level).
• Put the chat you have open in a folder with one click, or move it to another one.
• Drag a chat from the site's own chat list straight into a folder, or drag chats between folders and folders into other folders.
• Search all your saved chats by title.
• Export any chat to Markdown or PDF.
• See how long a chat is with a small light (Claude), and when it gets too long, continue it in a new chat on Claude, ChatGPT, Gemini, Copilot or Grok: Entropía opens the new chat with the text already in the box. It never sends it for you.
• Use one set of folders for both Claude and ChatGPT: a chat from the other site is labeled and opens in a new tab.

PRIVATE BY DESIGN
• 100% local: your folders are saved in your browser and never leave your device.
• No accounts, no servers, no analytics, no tracking.
• Runs on claude.ai and chatgpt.com, and on Gemini once you choose "Use Entropía on Gemini". To continue a chat on Copilot or Grok, Chrome asks for that site's permission the first time, and only then.
• Your chat text goes only to the new chat you choose, and is never sent to any server of ours.
• Free and open source (GPL-3.0).

Available in English and Spanish.

Entropía is an independent project and is not affiliated with, endorsed by or sponsored by Anthropic or OpenAI. Claude is a trademark of Anthropic; ChatGPT is a trademark of OpenAI.

Privacy policy: https://najeraz.github.io/entropia/privacy
Source code and issues: https://github.com/najeraz/entropia
```

## Español

**Resumen (manifest, 114 caracteres)**

> Carpetas, búsqueda y exportación a Markdown/PDF para tus chats de Claude y
> ChatGPT. Todo se queda en tu navegador.

**Descripción detallada**

```text
Tus chats de IA se acumulan rápido. Entropía les da carpetas.

Entropía añade un pequeño panel flotante a claude.ai y chatgpt.com donde organizas tus conversaciones como quieras, sin tocar la interfaz de esos sitios. Ábrelo con el botón E de la esquina inferior derecha.

QUÉ PUEDES HACER
• Crear carpetas y subcarpetas, renombrarlas y borrarlas (borrar una carpeta nunca borra un chat: su contenido sube un nivel).
• Guardar el chat que tienes abierto en una carpeta con un clic, o moverlo a otra.
• Arrastrar un chat desde la lista de chats del propio sitio directo a una carpeta, o arrastrar chats entre carpetas y carpetas dentro de otras.
• Buscar entre todos tus chats guardados por título.
• Exportar cualquier chat a Markdown o PDF.
• Ver qué tan largo es un chat con una lucecita (Claude) y, cuando se alarga demasiado, continuarlo en un chat nuevo en Claude, ChatGPT, Gemini, Copilot o Grok: Entropía abre el chat nuevo con el texto ya en la caja. Nunca lo envía por ti.
• Usar las mismas carpetas en Claude y en ChatGPT: un chat del otro sitio aparece etiquetado y se abre en una pestaña nueva.

PRIVADA POR DISEÑO
• 100% local: tus carpetas se guardan en tu navegador y nunca salen de tu dispositivo.
• Sin cuentas, sin servidores, sin analíticas, sin rastreo.
• Funciona en claude.ai y chatgpt.com, y en Gemini cuando eliges "Usar Entropía en Gemini". Para continuar un chat en Copilot o Grok, Chrome pide el permiso de ese sitio la primera vez, y solo entonces.
• El texto de tus chats solo va al chat nuevo que eliges y nunca se envía a ningún servidor nuestro.
• Gratuita y de código abierto (GPL-3.0).

Disponible en español e inglés.

Entropía es un proyecto independiente y no está afiliado, respaldado ni patrocinado por Anthropic ni por OpenAI. Claude es una marca de Anthropic; ChatGPT es una marca de OpenAI.

Política de privacidad: https://najeraz.github.io/entropia/privacy
Código fuente e incidencias: https://github.com/najeraz/entropia
```

## Demo video

Optional promo video: the store takes a YouTube link, so upload
`entropia-demo.mp4` (English) or `entropia-demo-es.mp4` (Spanish; about 40 s, no audio) to YouTube as *Unlisted* or
*Public* and paste the link in the **Promo video** field. Regenerate it with
`npm run build && node scripts/demo-video.mjs [en|es]`; it films the real extension on
the same mock pages as the screenshots, including the long-chat light and the
migrate menu.
