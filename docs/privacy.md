---
title: Entropía privacy policy
---

# Entropía privacy policy

[English](#english) · [Español](#español)

Last updated: [PUBLICATION DATE: set it on the day this version goes live]

## English

Entropía is a browser extension that adds folders, search, export and chat
migration to your chats on claude.ai, chatgpt.com and (if you allow them) gemini.google.com, copilot.microsoft.com (also copilot.com) and grok.com. It is free, open source (GPL-3.0) and runs
entirely in your browser.

### Short version

Entropía does not collect, send, sell or share any of your data. Everything it
saves stays in your browser, on your device. There are no accounts, no servers,
no analytics and no tracking.

### What Entropía stores, and where

To show your folders, Entropía saves in your browser's local extension storage
(`chrome.storage.local`):

- The folders you create (their names and order).
- For each chat you put in a folder: its title, its address (URL), the site it
  belongs to (Claude, ChatGPT, Gemini, Copilot or Grok) and when it was added.
- Small settings: which sites you paused and whether animations are on.
- **Copies for searching inside chats (only the chats you save).** When you
  press "Save this chat" or "Save for searching", Entropía keeps a copy of that
  chat in this browser so you can search inside it: its messages (text, who
  wrote it and when), in a local database in the browser's private file system.
  Opening a chat or putting it in a folder never takes a copy. If a chat is
  already saved, its copy is updated when you press "Update this chat" or click
  to read the whole chat for something else (measure its size, export it,
  continue it in a new chat). You can delete every copy from the help window at
  any time. A copy is also deleted when its chat leaves your folders. If you
  export your folders, the file includes these copies, so keep it as private as
  the chats themselves.

- **Migrating a chat.** When you carry a chat to a new one, the text is kept
  in the same storage for at most five minutes, until the new tab picks it
  up, and is deleted then. For Gemini, Copilot and Grok it is kept in the
  browser's session memory instead. It is never sent anywhere by Entropía.

This data never leaves your device. It is not synced to your Google account and
is not sent to the developer or to anyone else. You can delete it at any time
by removing the extension (this deletes the copies too: export a backup first).

### What Entropía reads from the sites it supports

Entropía runs on `https://claude.ai/*` and `https://chatgpt.com/*`, and on
`https://gemini.google.com/*`, `https://copilot.microsoft.com/*`,
`https://copilot.com/*` and `https://grok.com/*` only if you allow that site.

- **The open chat.** It reads the page address and title to know which chat is
  open and to name it in your folders.
- **The length of the chat.** On claude.ai the panel shows a light that
  estimates how long the open chat is. It counts the text the page already
  shows; reading the whole chat happens only when you click it, the same way
  as exporting.
- **Exporting or migrating a chat.** When you click Markdown or PDF, or choose
  to continue a chat in a new one, Entropía asks the same
  site (claude.ai or chatgpt.com) for that chat's messages, using the session
  you already have open there, as the site's own page does. On chatgpt.com this
  includes requesting the short-lived access token that the site uses for its
  own requests; the token is used only for that request and is never saved.
  On Gemini, Copilot and Grok (if you allowed them) there is no such request:
  Entropía reads the chat from the page itself, scrolling it up so older messages load,
  and then puts the view back.
  The messages are turned into a file on your device (a Markdown download or a
  print page for "Save as PDF", or the text to continue in a new chat). For
  the PDF, the chat is kept in the browser's
  session memory only until the print page opens, and then deleted. When you
  migrate, Entropía also writes that text in the message box of a new chat
  (Claude, ChatGPT, or Gemini, Copilot or Grok if you allow them). It never
  presses send, and it does not read anything from the destination site.

Entropía does not send this content anywhere else, does not keep a copy of your
messages unless you save a chat for searching (above) and does not read any
other site.

### Bulk Download (optional companion extension)

Entropía Bulk Download is a separate, optional extension. It only works with
Entropía, on claude.ai and chatgpt.com, and only when you press "Update chats"
in Entropía's panel. It reads the chats of your folders one by one through the
tab you are on, with the session you already have open, and hands each one to
Entropía, which keeps it in the same local copies described above, as if you had
saved it yourself. Entropía accepts chats only from this companion. The
companion keeps no text of your chats: it stores only that you accepted its
notice, Entropía's extension id, and, until you close the browser, the progress
of the current run (the titles of the chats still pending). It has no servers, no accounts, no analytics and sends
nothing anywhere. Its permissions are `storage` (to remember those items), `scripting` (to read the chat in a tab that was already open when it
was installed) and access to `https://claude.ai/*` and `https://chatgpt.com/*`.
The terms of those sites restrict automated reading, which the companion tells
you before first use.

### What Entropía does not do

- No analytics, telemetry, ads or tracking of any kind.
- No remote code: all of its code ships inside the extension package.
- No selling, sharing or transferring of user data to third parties.
- No use of data for purposes unrelated to the extension's single purpose
  (organizing your AI chats and continuing them in a new chat), and no use for creditworthiness or lending.

### This website

The extension never measures anything. The website (entropia.javiernajera.com)
uses Cloudflare Web Analytics to count visits (pages, country and where the
visit came from). It sets no cookies and does not identify visitors or track
them across sites. Links from the website to the Chrome Web Store carry
`utm_` tags so the store can show how many visits come from the website.

### Permissions

- `storage`: to save your folders in the browser.
- `offscreen` and `unlimitedStorage`: to keep the local database of chat copies
  (for searching inside chats) in the browser and to let it grow beyond the
  default storage limit. It never leaves your device.
- Access to `https://claude.ai/*` and `https://chatgpt.com/*`: to show the
  Entropía panel on those sites, detect the open chat and export it when you
  ask.
- Optional access to `https://gemini.google.com/*`,
  `https://copilot.microsoft.com/*`, `https://copilot.com/*` and
  `https://grok.com/*`: asked only when you choose that site as the place to
  continue a chat or turn Entropía on there, and used only to show the Entropía
  panel, to read the chat you export, save or continue, and to put the text you
  chose in a message box. Entropía never presses send. Declining it does not
  affect anything else. Turning a site off in the toolbar menu pauses Entropía
  there; you can take the permission back at any time in the browser's
  extension settings.
- `scripting`: to put that text in the message box of Gemini, Copilot or Grok,
  and to show the panel on those sites once you allow them.
- `activeTab`: so that clicking the toolbar icon on a Gemini, Copilot or Grok
  tab can offer to allow that site. It reads nothing else.

### Children

Entropía is not directed at children and collects no data from anyone.

### Changes

If this policy changes, the new version will be published at this same address
with a new date. The full history is public in the extension's source
repository.

### Contact

Questions about privacy: open an issue at
<https://github.com/najeraz/entropia/issues> or use the contact email shown on
the extension's Chrome Web Store page.

## Español

Entropía es una extensión del navegador que añade carpetas, búsqueda,
exportación y migración de chats a tus chats de claude.ai, chatgpt.com y (si los permites) gemini.google.com, copilot.microsoft.com (también copilot.com) y grok.com. Es gratuita, de código
abierto (GPL-3.0) y funciona por completo en tu navegador.

### En resumen

Entropía no recoge, envía, vende ni comparte ninguno de tus datos. Todo lo que
guarda se queda en tu navegador, en tu dispositivo. No hay cuentas, servidores,
analíticas ni rastreo.

### Qué guarda Entropía y dónde

Para mostrar tus carpetas, Entropía guarda en el almacenamiento local de
extensiones de tu navegador (`chrome.storage.local`):

- Las carpetas que creas (sus nombres y su orden).
- Por cada chat que pones en una carpeta: su título, su dirección (URL), el
  sitio al que pertenece (Claude, ChatGPT, Gemini, Copilot o Grok) y cuándo se añadió.
- Ajustes pequeños: qué sitios pausaste y si las animaciones están activas.

- **Migrar un chat.** Cuando llevas un chat a uno nuevo, el texto se guarda en
  el mismo almacenamiento como máximo cinco minutos, hasta que la pestaña nueva
  lo recoge, y entonces se borra. Para Gemini, Copilot y Grok se guarda en su
  lugar en la memoria de sesión del navegador. Entropía nunca lo envía a ningún
  lado.
- **Copias para buscar dentro de los chats (solo los que guardas).** Cuando
  pulsas "Guardar este chat" o "Guardar para buscar", Entropía guarda una copia
  de ese chat en este navegador para poder buscar dentro de él: sus mensajes
  (texto, quién lo escribió y cuándo), en una base de datos local en el sistema
  de archivos privado del navegador. Abrir un chat o ponerlo en una carpeta
  nunca toma una copia. Si el chat ya está guardado, su copia se actualiza
  cuando pulsas "Actualizar este chat" o haces clic para leerlo completo con
  otro fin (medir su tamaño, exportarlo, seguirlo en un chat nuevo). Puedes
  borrar todas las copias desde la ventana de ayuda cuando quieras. La copia
  también se borra cuando su chat sale de tus carpetas. Si exportas tus
  carpetas, el archivo incluye estas copias: cuídalo igual que tus chats.

Estos datos nunca salen de tu dispositivo. No se sincronizan con tu cuenta de
Google ni se envían al desarrollador ni a nadie más. Puedes borrarlos cuando
quieras quitando la extensión (esto borra también las copias: exporta antes una
copia de seguridad).

### Qué lee Entropía de los sitios que admite

Entropía funciona en `https://claude.ai/*` y `https://chatgpt.com/*`, y en
`https://gemini.google.com/*`, `https://copilot.microsoft.com/*`,
`https://copilot.com/*` y `https://grok.com/*` solo si permites ese sitio.

- **El chat abierto.** Lee la dirección y el título de la página para saber qué
  chat está abierto y nombrarlo en tus carpetas.
- **El largo del chat.** En claude.ai el panel muestra una luz que estima qué
  tan largo es el chat abierto. Cuenta el texto que la página ya muestra; leer
  el chat completo solo ocurre cuando le das clic, igual que al exportar.
- **Exportar o migrar un chat.** Cuando pulsas Markdown o PDF, o eliges
  continuar un chat en uno nuevo, Entropía pide al mismo
  sitio (claude.ai o chatgpt.com) los mensajes de ese chat, con la sesión que
  ya tienes abierta allí, igual que hace la propia página del sitio. En
  chatgpt.com esto incluye pedir el token de acceso temporal que el sitio usa
  para sus propias peticiones; el token solo se usa para esa petición y nunca
  se guarda. En Gemini, Copilot y Grok (si los permitiste) no hay esa petición:
  Entropía lee el chat de la propia página, desplazándola hacia arriba para que
  carguen los mensajes anteriores, y después deja la vista como estaba. Los mensajes se convierten en un archivo en tu dispositivo (una
  descarga Markdown, una página de impresión para "Guardar como PDF" o el
  texto para continuar en un chat nuevo). Para
  el PDF, el chat se guarda en la memoria de sesión del navegador solo hasta
  que se abre la página de impresión, y luego se borra. Al migrar, Entropía
  también escribe ese texto en la caja de mensaje de un chat nuevo (Claude,
  ChatGPT, o Gemini, Copilot o Grok si lo permites). Nunca pulsa enviar y no
  lee nada del sitio de destino.

Entropía no envía este contenido a ningún otro sitio, no guarda copia de tus
mensajes salvo que guardes un chat para buscar (arriba) y no lee ningún otro
sitio web.

### Bulk Download (extensión compañera opcional)

Entropía Bulk Download es una extensión aparte y opcional. Solo funciona con
Entropía, en claude.ai y chatgpt.com, y solo cuando pulsas «Actualizar chats»
en el panel de Entropía. Lee los chats de tus carpetas uno por uno a través de
la pestaña donde estás, con la sesión que ya tienes abierta, y entrega cada uno
a Entropía, que lo guarda en las mismas copias locales descritas arriba, como si
lo hubieras guardado tú. Entropía acepta chats solo de esta compañera. La
compañera no guarda el texto de tus chats: solo almacena que aceptaste su aviso,
el id de la extensión Entropía y, hasta que cierres el navegador, el avance de la
corrida actual (los títulos de los chats pendientes). No tiene servidores, ni cuentas, ni analíticas y no envía nada a ningún
lado. Sus permisos son `storage` (para recordar esos datos), `scripting`
(para leer el chat en una pestaña que ya estaba abierta al instalarla) y acceso a
`https://claude.ai/*` y `https://chatgpt.com/*`. Los términos de esos sitios
restringen la lectura automática, y la compañera te lo dice antes del primer
uso.

### Qué no hace Entropía

- Sin analíticas, telemetría, anuncios ni rastreo de ningún tipo.
- Sin código remoto: todo su código va dentro del paquete de la extensión.
- No vende, comparte ni transfiere datos de usuarios a terceros.
- No usa datos para fines ajenos a su único propósito (organizar tus chats de
  IA y continuarlos en un chat nuevo), ni para evaluar solvencia o conceder créditos.

### Este sitio web

La extensión nunca mide nada. El sitio web (entropia.javiernajera.com) usa
Cloudflare Web Analytics para contar visitas (páginas, país y de dónde llega la
visita). No usa cookies ni identifica a los visitantes ni los sigue entre
sitios. Los enlaces del sitio a la Chrome Web Store llevan etiquetas `utm_`
para que la tienda muestre cuántas visitas vienen del sitio.

### Permisos

- `storage`: para guardar tus carpetas en el navegador.
- `offscreen` y `unlimitedStorage`: para mantener en el navegador la base de
  datos local de copias de chats (para buscar dentro de ellos) y dejar que crezca
  más allá del límite de almacenamiento por defecto. Nunca sale de tu dispositivo.
- Acceso a `https://claude.ai/*` y `https://chatgpt.com/*`: para mostrar el
  panel de Entropía en esos sitios, detectar el chat abierto y exportarlo
  cuando lo pides.
- Acceso opcional a `https://gemini.google.com/*`,
  `https://copilot.microsoft.com/*`, `https://copilot.com/*` y
  `https://grok.com/*`: se pide solo cuando eliges ese sitio para continuar un
  chat o activar Entropía ahí, y se usa únicamente para mostrar el panel de
  Entropía, leer el chat que exportas, guardas o continúas, y dejar el texto que
  elegiste en una caja de mensaje. Entropía nunca pulsa enviar. Rechazarlo no
  afecta nada más, y desactivar un sitio en el menú de la barra devuelve el
  permiso al navegador.
- `scripting`: para dejar ese texto en la caja de mensaje de Gemini, Copilot o Grok,
  y para mostrar el panel en esos sitios cuando los permites.
- `activeTab`: para que, al hacer clic en el icono de la barra en una pestaña de
  Gemini, Copilot o Grok, Entropía ofrezca permitir ese sitio. No lee nada más.

### Menores

Entropía no está dirigida a menores y no recoge datos de nadie.

### Cambios

Si esta política cambia, la nueva versión se publicará en esta misma dirección
con una fecha nueva. El historial completo es público en el repositorio del
código fuente de la extensión.

### Contacto

Preguntas sobre privacidad: abre un issue en
<https://github.com/najeraz/entropia/issues> o usa el correo de contacto que
aparece en la página de la extensión en la Chrome Web Store.
