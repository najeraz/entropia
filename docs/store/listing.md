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

1. Organize your chats in folders: the panel on ChatGPT, with the folder tree, the search box and the open chat's card.
2. Search from the toolbar, on any tab: the toolbar icon menu over its soft background, with the saved chats found by title and the list of AIs under Settings.
3. One set of folders for five AIs: the same panel, dark, on Grok, with chats from the other sites labeled.
4. Prepare a new chat on another AI: where to (Claude, ChatGPT, Gemini, Copilot, Grok) and what to take along.
5. Search inside every saved chat: titles first, then the matches inside the chats, with the words marked.

Store name (from the manifest, key `extStoreName`; the panel keeps saying "Entropía"): EN "Entropía: folders for AI chats", ES "Entropía: carpetas para chats de IA".

## English

**Summary (manifest, 116 characters)**

> Organize your Claude, ChatGPT, Gemini, Copilot and Grok chats in folders. Search and export. No accounts or servers.

**Detailed description**

```text
Organize your AI chats and find the one you need later.

Entropía adds a floating panel to Claude, ChatGPT, Gemini, Copilot and Grok to keep your conversations in folders and subfolders, search them by title and export them. It works inside the sites you already use. Open it with the E button in the bottom-right corner.

ORGANIZE YOUR CHATS
• Create, rename and delete folders and subfolders. Deleting a folder does not delete its chats: they move up one level.
• Save the open chat in a folder with one click, or move it to another one.
• Drag conversations from the site's own chat list straight into a folder, and move chats and folders between levels.

FIND AND EXPORT
• Search your saved conversations by title, from the panel or from the Entropía icon on any tab.
• Press the sheet icon of a chat to save it, and then search the text inside every chat you saved, on Claude, ChatGPT and Gemini. Copies stay on your device and a chat is only read when you press the icon.
• Expand the panel into a full-height column on the right, drag its left edge to set the width, and open the Help page from the toolbar icon.
• Export any chat to Markdown or PDF.
• Export and import your folders as a JSON file, as a backup.

THE SAME FOLDERS ON FIVE SITES
• Claude, ChatGPT, Gemini, Copilot and Grok share one set of folders. A chat from another site is labeled and opens in a new tab. A switch in the panel lists only the chats of the site you are on.
• Claude and ChatGPT work as soon as you install the extension. To use it on Gemini, Copilot or Grok, choose "Enable" for that site and allow it once in Chrome's prompt. You can pause any site from the toolbar icon.
• On Gemini, Copilot and Grok, a chat is read from the page, so a saved chat can be exported once it is open. The long-chat indicator is for Claude only.

A CALMER LOOK
• The toolbar icon opens a menu with a soft animated background. It tells you whether Entropía is active on the site you are on, and lets you pause it there and choose which AIs it works on.
• The panel follows the light or dark look of the page, and the word Entropía plays a short animation when you click it. You can turn animations off.

PREPARE A NEW CHAT ON ANOTHER AI
• On Claude, an indicator tells you when a conversation is getting long.
• Choose to copy the full text or the latest messages into a new chat on Claude, ChatGPT, Gemini, Copilot or Grok. Entropía opens the destination site with the text in the message box.
• The history is not transferred and nothing is sent automatically: you review it and decide whether to send it.
• Chrome asks for permission for Gemini, Copilot and Grok the first time you choose one of them.

YOUR FOLDERS ARE SAVED IN YOUR BROWSER
• How your chats are organized is saved locally in the browser. Entropía needs no account and uses no servers of its own, no analytics and no trackers.
• When you prepare a new chat, the chosen text goes only to the message box of the destination site; Entropía does not send it.
• Free and open source (GPL-3.0). Available in English, Spanish, Portuguese (Brazil), Japanese and German.

Entropía is an independent project and is not affiliated with, endorsed by or sponsored by Anthropic, OpenAI, Google, Microsoft or xAI. Claude is a trademark of Anthropic; ChatGPT is a trademark of OpenAI; Gemini is a trademark of Google; Copilot is a trademark of Microsoft; Grok is a trademark of xAI.

Privacy policy: https://najeraz.github.io/entropia/privacy
Source code and issues: https://github.com/najeraz/entropia
```

## Español

**Resumen (manifest, 118 caracteres)**

> Organiza tus chats de Claude, ChatGPT, Gemini, Copilot y Grok en carpetas. Busca y exporta. Sin cuentas ni servidores.

**Descripción detallada**

```text
Organiza tus chats de IA y encuentra después el que necesitas.

Entropía añade un panel flotante a Claude, ChatGPT, Gemini, Copilot y Grok para guardar tus conversaciones en carpetas y subcarpetas, buscarlas por título y exportarlas. Funciona dentro de los sitios que ya usas. Ábrelo con el botón E de la esquina inferior derecha.

ORGANIZA TUS CHATS
• Crea, renombra y elimina carpetas y subcarpetas. Eliminar una carpeta no elimina sus chats: pasan al nivel superior.
• Guarda el chat abierto en una carpeta con un clic o muévelo a otra.
• Arrastra conversaciones desde la lista de chats del sitio directo a una carpeta, y mueve chats y carpetas entre niveles.

ENCUENTRA Y EXPORTA
• Busca por título entre tus conversaciones guardadas, desde el panel o desde el icono de Entropía en cualquier pestaña.
• Pulsa la hojita de un chat para guardarlo y busca después el texto dentro de todos los chats guardados, en Claude, ChatGPT y Gemini. Las copias se quedan en tu equipo y un chat solo se lee cuando pulsas el icono.
• Expande el panel en una columna de alto completo a la derecha, arrastra su borde izquierdo para ajustar el ancho y abre la página de Ayuda desde el icono de la barra.
• Exporta cualquier chat a Markdown o PDF.
• Exporta e importa tus carpetas en un archivo JSON como copia de seguridad.

LAS MISMAS CARPETAS EN CINCO SITIOS
• Claude, ChatGPT, Gemini, Copilot y Grok comparten un solo juego de carpetas. Un chat de otro sitio aparece identificado y se abre en una pestaña nueva. Un interruptor del panel muestra solo los chats del sitio donde estás.
• Claude y ChatGPT funcionan desde que instalas la extensión. Para usarla en Gemini, Copilot o Grok, elige «Activar» en ese sitio y permítelo una vez en el aviso de Chrome. Desde el icono de la barra puedes pausar cualquier sitio.
• En Gemini, Copilot y Grok el chat se lee desde la página, así que un chat guardado se puede exportar cuando está abierto. El indicador de chat largo es solo para Claude.

UN ASPECTO MÁS CALMADO
• El icono de la barra abre un menú con un fondo animado suave. Te dice si Entropía está activa en el sitio donde estás, te deja pausarla ahí y elegir en qué IAs funciona.
• El panel sigue el aspecto claro u oscuro de la página, y la palabra Entropía muestra una animación breve al hacer clic. Puedes apagar las animaciones.

PREPARA UN CHAT NUEVO EN OTRA IA
• En Claude, un indicador te avisa cuando una conversación se está alargando.
• Elige copiar el texto completo o los últimos mensajes a un chat nuevo en Claude, ChatGPT, Gemini, Copilot o Grok. Entropía abre el sitio de destino con el texto en la caja de mensaje.
• No se transfiere el historial y no se envía nada automáticamente: tú revisas y decides si enviarlo.
• Chrome pide permiso para Gemini, Copilot y Grok la primera vez que eliges uno de ellos.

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
