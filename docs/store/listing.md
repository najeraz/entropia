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

Screenshots, in order. Each carries one short caption in a strip at the top:

1. Organize your chats in folders: the panel on ChatGPT, with the folder tree and the search box.
2. Find any saved chat: the toolbar icon menu searching every saved chat by title.
3. The same folders on Gemini, with chats from the other sites labeled.
4. Prepare a new chat on another AI: where to (Claude, ChatGPT, Gemini, Copilot, Grok) and what to take along.
5. Search inside every saved chat: titles first, then the matches inside the chats, with the words marked.

Store name (from the manifest, key `extStoreName`; the panel keeps saying "Entropía"): EN "Entropía: folders for AI chats", ES "Entropía: carpetas para chats de IA".

## English

**Summary (manifest, 117 characters)**

> Organize your ChatGPT, Claude and Gemini chats in folders. Search and export them. No accounts or servers of its own.

**Detailed description**

```text
Organize your AI chats and find the one you need later.

Entropía adds a floating panel to Claude, ChatGPT and Gemini to keep your conversations in folders and subfolders, search them by title and export them. It works inside the sites you already use. Open it with the E button in the bottom-right corner.

ORGANIZE YOUR CHATS
• Create, rename and delete folders and subfolders. Deleting a folder does not delete its chats: they move up one level.
• Save the open chat in a folder with one click, or move it to another one.
• Drag conversations from the site's own chat list straight into a folder, and move chats and folders between levels.

FIND AND EXPORT
• Search your saved conversations by title, from the panel or from the Entropía icon on any tab.
• Press the sheet icon of a chat to save it, and then search the text inside every chat you saved, on all three sites. Copies stay on your device and a chat is only read when you press the icon.
• Expand the panel into a full-height column on the right, and open the Help page from the toolbar icon.
• Export any chat to Markdown or PDF.
• Export and import your folders as a JSON file, as a backup.

THE SAME FOLDERS ON THREE SITES
• Claude, ChatGPT and Gemini share one set of folders. A chat from another site is labeled and opens in a new tab.
• Claude and ChatGPT work as soon as you install the extension. To use it on Gemini, choose "Enable Gemini".

PREPARE A NEW CHAT ON ANOTHER AI
• On Claude, an indicator tells you when a conversation is getting long.
• Choose to copy the full text or the latest messages into a new chat on Claude, ChatGPT, Gemini, Copilot or Grok. Entropía opens the destination site with the text in the message box.
• The history is not transferred and nothing is sent automatically: you review it and decide whether to send it.
• Copilot and Grok are destinations only: they have no folders or panel. Chrome asks for permission for those sites the first time you choose them.

YOUR FOLDERS ARE SAVED IN YOUR BROWSER
• How your chats are organized is saved locally in the browser. Entropía needs no account and uses no servers of its own, no analytics and no trackers.
• When you prepare a new chat, the chosen text goes only to the message box of the destination site; Entropía does not send it.
• Free and open source (GPL-3.0). Available in English, Spanish, Portuguese (Brazil), Japanese and German.

Entropía is an independent project and is not affiliated with, endorsed by or sponsored by Anthropic, OpenAI, Google, Microsoft or xAI. Claude is a trademark of Anthropic; ChatGPT is a trademark of OpenAI; Gemini is a trademark of Google; Copilot is a trademark of Microsoft; Grok is a trademark of xAI.

Privacy policy: https://najeraz.github.io/entropia/privacy
Source code and issues: https://github.com/najeraz/entropia
```

## Español

**Resumen (manifest, 129 caracteres)**

> Organiza tus chats de ChatGPT, Claude y Gemini en carpetas. Busca conversaciones y expórtalas. Sin cuentas ni servidores propios.

**Descripción detallada**

```text
Organiza tus chats de IA y encuentra después el que necesitas.

Entropía añade un panel flotante a Claude, ChatGPT y Gemini para guardar tus conversaciones en carpetas y subcarpetas, buscarlas por título y exportarlas. Funciona dentro de los sitios que ya usas. Ábrelo con el botón E de la esquina inferior derecha.

ORGANIZA TUS CHATS
• Crea, renombra y elimina carpetas y subcarpetas. Eliminar una carpeta no elimina sus chats: pasan al nivel superior.
• Guarda el chat abierto en una carpeta con un clic o muévelo a otra.
• Arrastra conversaciones desde la lista de chats del sitio directo a una carpeta, y mueve chats y carpetas entre niveles.

ENCUENTRA Y EXPORTA
• Busca por título entre tus conversaciones guardadas, desde el panel o desde el icono de Entropía en cualquier pestaña.
• Pulsa la hojita de un chat para guardarlo y busca después el texto dentro de todos los chats guardados, en los tres sitios. Las copias se quedan en tu equipo y un chat solo se lee cuando pulsas el icono.
• Expande el panel en una columna de alto completo a la derecha y abre la página de Ayuda desde el icono de la barra.
• Exporta cualquier chat a Markdown o PDF.
• Exporta e importa tus carpetas en un archivo JSON como copia de seguridad.

LAS MISMAS CARPETAS EN TRES SITIOS
• Claude, ChatGPT y Gemini comparten un solo juego de carpetas. Un chat de otro sitio aparece identificado y se abre en una pestaña nueva.
• Claude y ChatGPT funcionan desde que instalas la extensión. Para usarla en Gemini, elige «Activar Gemini».

PREPARA UN CHAT NUEVO EN OTRA IA
• En Claude, un indicador te avisa cuando una conversación se está alargando.
• Elige copiar el texto completo o los últimos mensajes a un chat nuevo en Claude, ChatGPT, Gemini, Copilot o Grok. Entropía abre el sitio de destino con el texto en la caja de mensaje.
• No se transfiere el historial y no se envía nada automáticamente: tú revisas y decides si enviarlo.
• Copilot y Grok son solo destinos: no tienen carpetas ni panel. Chrome pide permiso para esos sitios la primera vez que los eliges.

TUS CARPETAS SE GUARDAN EN TU NAVEGADOR
• La organización de tus chats se guarda localmente en el navegador. Entropía no requiere cuenta y no usa servidores propios, analíticas ni rastreadores.
• Al preparar un chat nuevo, el texto elegido va solo a la caja de mensaje del sitio de destino; Entropía no lo envía.
• Gratuita y de código abierto (GPL-3.0). Disponible en español, inglés, portugués (Brasil), japonés y alemán.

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
