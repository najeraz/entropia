# Chrome Web Store listing: Entropía Bulk Download

Texts for the dashboard of the companion extension (a separate store item, id
`jhpbikgenbambpfmckabamnadojoiamo`; test builds use another one). Entropía itself is listed in
[listing.md](listing.md). Build the zip with `npm run bulk:zip:store`
(set the same `BUILD_ID` for both extensions only in test builds; a store build
leaves it empty).

| Field | Value |
| --- | --- |
| Name | Entropía Bulk Download (manifest) |
| Category | Productivity › Tools |
| Languages | English (default), Spanish |
| Icon | `companions/bulk-download/public/icon/128.png` |
| Homepage URL | <https://entropia.javiernajera.com/bulk-download> (live once the site is published) |
| Support URL | <https://github.com/najeraz/entropia/issues> |
| Privacy policy | <https://najeraz.github.io/entropia/privacy> |
| Screenshots (1280x800) | `assets/bulk-screenshot-{1,2}-{en,es}.png`, made with `node scripts/bulk-assets.mjs` (needs `npm run build` and `npm run bulk:build`) |

## English

**Summary (manifest):** Companion of Entropía: save the chats of one folder, or of all your folders, inside Entropía.

```text
Entropía Bulk Download is a companion of the Entropía extension (required: it does nothing on its own). It saves or updates, in one go, the chats of one Entropía folder, or of all your folders, inside Entropía, where they become searchable.

HOW IT WORKS
• After installing, reload your open Claude and ChatGPT tabs.
• Open claude.ai or chatgpt.com, open the ⋯ menu of a folder in Entropía's panel and choose "Update chats", or the panel's top menu and "Update all chats".
• It reads the chats one by one from the page you are on, at a slow fixed pace, at most 50 per run, and stops at the first sign of trouble. You can cancel at any time.
• Chats are saved on your device, inside Entropía. There is no zip, no server and no account.

BEFORE YOU USE IT
• Right after installing, it shows a notice about the sites' terms of use. Read it: automatic reading of chats may be restricted by the AI service you use, and using this tool is your decision and responsibility.
• Works on Claude and ChatGPT. Gemini chats are left out.

Entropía Bulk Download is an independent project, not affiliated with, endorsed by or sponsored by Anthropic or OpenAI. Free and open source (GPL-3.0). Source: https://github.com/najeraz/entropia
```

## Español

**Resumen (manifest):** Compañera de Entropía: guarda dentro de Entropía los chats de una carpeta, o de todas tus carpetas.

```text
Entropía Bulk Download es una compañera de la extensión Entropía (necesaria: sola no hace nada). Guarda o actualiza de una vez los chats de una carpeta de Entropía, o de todas tus carpetas, dentro de Entropía, donde pasan a ser buscables.

CÓMO FUNCIONA
• Tras instalarla, recarga tus pestañas abiertas de Claude y ChatGPT.
• Abre claude.ai o chatgpt.com, abre el menú ⋯ de una carpeta en el panel de Entropía y elige «Actualizar chats», o el menú de arriba del panel y «Actualizar todos los chats».
• Lee los chats uno por uno desde la página donde estás, a un ritmo lento y fijo, hasta 50 por corrida, y se detiene a la primera señal de problema. Puedes cancelar cuando quieras.
• Los chats se guardan en tu equipo, dentro de Entropía. Sin zip, sin servidor y sin cuenta.

ANTES DE USARLA
• Al instalarla muestra un aviso sobre los términos de uso de los sitios. Léelo: el servicio de IA que usas puede restringir la lectura automática de chats, y usar esta herramienta es decisión y responsabilidad tuya.
• Funciona en Claude y ChatGPT. Los chats de Gemini quedan fuera.

Entropía Bulk Download es un proyecto independiente, sin afiliación, respaldo ni patrocinio de Anthropic ni de OpenAI. Gratuita y de código abierto (GPL-3.0). Código: https://github.com/najeraz/entropia
```

## Single purpose

```text
Save or update, from Entropía's panel, the chats of the user's Entropía folders inside Entropía's local store of saved chats.
```

## Permission justifications

**storage**

```text
Remembers that the user accepted the notice about the sites' terms (and its version), Entropía's extension id, and, in session storage until the browser closes, the progress of the current run (titles of the chats still pending). Nothing is synced or sent anywhere.
```

**scripting**

```text
Puts the reader into a claude.ai or chatgpt.com tab that was already open when the extension was installed, so it works without reloading the tab. It injects only the extension's own file.
```

**Host permissions: https://claude.ai/\* and https://chatgpt.com/\***

```text
Only when the user starts "Update chats" in Entropía's panel, it reads the chats being saved from the site's own API with the user's existing session, one at a time, and hands each one to the Entropía extension on the device. On chatgpt.com it first requests the site's own short-lived access token to call that API; the token is held in memory for that request only and is never stored or sent elsewhere. Chat text is not sent to any server.
```

## Privacy practices

Same answers as Entropía ([privacy-practices.md](privacy-practices.md)). Check
these data types: **Website content** (chat titles and text read from the
site), **Personal communications** (the messages of the chats, kept only on the
device inside Entropía) and **Authentication information** (the ChatGPT access
token, in memory for the request only). Tick the three certifications. No
collection, no sale, no remote code: neither extension transmits user data.
