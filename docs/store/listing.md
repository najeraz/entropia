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
| Homepage URL | <https://entropia.javiernajera.com> |
| Support URL | <https://github.com/najeraz/entropia/issues> |
| Promo video (optional) | YouTube link; see [Demo video](#demo-video) |
| Mature content | No |

The summary under the name comes from the manifest description
(`extDescription` in `public/_locales/*/messages.json`, at most 132
characters), so it is translated automatically.

Screenshot captions, in order:

1. Folders and subfolders for your chats, with the open chat already filed.
2. The long-chat light after measuring (yellow: the chat is getting long).
3. Migrate chat: continue in a new chat on Claude, ChatGPT, Gemini, Copilot or Grok.
4. The same folders on Gemini, with the menu of a saved chat (Export, Remove from folder).
5. The toolbar icon menu: search every saved chat by title from any tab.

## English

**Summary (manifest, 118 characters)**

> Folders, search and Markdown/PDF export for your Claude, ChatGPT and Gemini chats.
> Everything stays in your browser.

**Detailed description**

```text
Your AI chats pile up fast. Entropía gives them folders.

Entropía adds a small floating panel to claude.ai, chatgpt.com and gemini.google.com where you organize your conversations the way you want, without touching the sites' own interface. Open it with the E button in the bottom-right corner.

WHAT YOU CAN DO
• Create folders and subfolders, rename them and delete them (deleting a folder never deletes a chat; its content moves up one level).
• Put the chat you have open in a folder with one click, or move it to another one.
• Drag a chat from the site's own chat list straight into a folder, or drag chats between folders and folders into other folders.
• Search all your saved chats by title, also from the toolbar icon on any tab.
• Export any chat to Markdown or PDF, with every branch of the conversation.
• Back up your folders to a JSON file and restore them anywhere.
• See how long a chat is with a small light (Claude). When it gets too long, continue it in a new chat on Claude, ChatGPT, Gemini, Copilot or Grok: Entropía opens the new chat with a copy of the text already in the box. The conversation is not transferred, and Entropía never sends the message for you.
• Use one set of folders on Claude, ChatGPT and Gemini: a chat from another site is labeled and opens in a new tab.
• Switch off the features you do not use from the ? button in the panel.

PRIVATE BY DESIGN
• Your folders are saved in your browser. Entropía has no accounts, no servers of its own, no analytics and no tracking.
• Runs on claude.ai and chatgpt.com, and on Gemini once you choose "Use Entropía on Gemini". To continue a chat on Copilot or Grok, Chrome asks for that site's permission the first time, and only then.
• When you continue a chat, the text goes only to the new chat you choose. Entropía does not send it to any server of its own.
• Free and open source (GPL-3.0).

Available in English and Spanish.

Entropía is an independent project and is not affiliated with, endorsed by or sponsored by Anthropic, OpenAI, Google, Microsoft or xAI. Claude is a trademark of Anthropic; ChatGPT is a trademark of OpenAI; Gemini is a trademark of Google; Copilot is a trademark of Microsoft; Grok is a trademark of xAI.

Privacy policy: https://najeraz.github.io/entropia/privacy
Source code and issues: https://github.com/najeraz/entropia
```

## Español

**Resumen (manifest, 122 caracteres)**

> Carpetas, búsqueda y exportación a Markdown/PDF para tus chats de Claude,
> ChatGPT y Gemini. Todo se queda en tu navegador.

**Descripción detallada**

```text
Tus chats de IA se acumulan rápido. Entropía les da carpetas.

Entropía añade un pequeño panel flotante a claude.ai, chatgpt.com y gemini.google.com donde organizas tus conversaciones como quieras, sin tocar la interfaz de esos sitios. Ábrelo con el botón E de la esquina inferior derecha.

QUÉ PUEDES HACER
• Crear carpetas y subcarpetas, renombrarlas y borrarlas (borrar una carpeta nunca borra un chat: su contenido sube un nivel).
• Guardar el chat que tienes abierto en una carpeta con un clic, o moverlo a otra.
• Arrastrar un chat desde la lista de chats del propio sitio directo a una carpeta, o arrastrar chats entre carpetas y carpetas dentro de otras.
• Buscar entre todos tus chats guardados por título, también desde el icono de la barra en cualquier pestaña.
• Exportar cualquier chat a Markdown o PDF, con todas las ramas de la conversación.
• Respaldar tus carpetas en un archivo JSON y restaurarlas donde quieras.
• Ver qué tan largo es un chat con una lucecita (Claude). Cuando se alarga demasiado, continúalo en un chat nuevo en Claude, ChatGPT, Gemini, Copilot o Grok: Entropía abre el chat nuevo con una copia del texto ya en la caja. La conversación no se transfiere y Entropía nunca envía el mensaje por ti.
• Usar las mismas carpetas en Claude, ChatGPT y Gemini: un chat de otro sitio aparece etiquetado y se abre en una pestaña nueva.
• Apagar las funciones que no uses desde el botón ? del panel.

PRIVADA POR DISEÑO
• Tus carpetas se guardan en tu navegador. Entropía no tiene cuentas, ni servidores propios, ni analíticas, ni rastreo.
• Funciona en claude.ai y chatgpt.com, y en Gemini cuando eliges "Usar Entropía en Gemini". Para continuar un chat en Copilot o Grok, Chrome pide el permiso de ese sitio la primera vez, y solo entonces.
• Cuando continúas un chat, el texto va solo al chat nuevo que eliges. Entropía no lo envía a ningún servidor propio.
• Gratuita y de código abierto (GPL-3.0).

Disponible en español e inglés.

Entropía es un proyecto independiente y no está afiliado, respaldado ni patrocinado por Anthropic, OpenAI, Google, Microsoft ni xAI. Claude es una marca de Anthropic; ChatGPT es una marca de OpenAI; Gemini es una marca de Google; Copilot es una marca de Microsoft; Grok es una marca de xAI.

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
