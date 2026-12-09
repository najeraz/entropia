# Entropía

Carpetas para tus chats de IA. Extensión de Chrome, 100% local: sin cuentas,
sin servidores, sin telemetría. Primera plataforma: [claude.ai](https://claude.ai).

*Folders for your AI chats. A Chrome extension that keeps everything in your
browser. First platform: claude.ai. English below.*

## Estado

Estructura base (v0.1.0). La interfaz es un placeholder; el layout se diseña aparte.

## Desarrollo

Requisitos: Node 20 o superior.

```bash
npm install
npm run dev      # abre Chrome con la extensión cargada y recarga en caliente
npm run build    # genera .output/chrome-mv3
npm run zip      # empaqueta para Chrome Web Store
npm test         # pruebas (Vitest)
npm run compile  # comprobación de tipos
```

Para cargarla a mano: `chrome://extensions` → Modo desarrollador →
"Cargar descomprimida" → `.output/chrome-mv3`.

## Estructura

```
src/
  entrypoints/claude.content/  content script de claude.ai (Preact en Shadow DOM)
  lib/model.ts                 tipos: Folder e Item (chat | link | note)
  lib/tree.ts                  operaciones puras: crear, mover, borrar, buscar
  lib/storage.ts               persistencia en chrome.storage.local, versionada
  lib/platforms/               un adaptador por plataforma (claude.ts; ChatGPT después)
  lib/i18n.ts                  acceso a los textos traducidos
public/_locales/{es,en}/       textos de la interfaz
tests/                         pruebas unitarias
```

**Datos.** Todo se guarda en `chrome.storage.local` bajo la clave `entropia`.
Borrar una carpeta nunca borra chats: su contenido sube a la carpeta padre.
El modelo ya admite links a documentos y notas, aunque la interfaz para ellos
llega en Core 1.1.

**Nueva plataforma.** Implementa `PlatformAdapter` en `src/lib/platforms/` y
crea su content script en `src/entrypoints/`.

## Contribuir

Por ahora no aceptamos pull requests. Abre un issue para reportar errores o
proponer ideas.

## Licencia

[GPL-3.0-only](LICENSE). © 2026 Javier.

---

## English

Entropía adds folders to your AI chats. Everything is stored locally in
`chrome.storage.local`; nothing leaves your browser.

Development: `npm install`, then `npm run dev`, `npm run build`, `npm test`.
See the structure above. Pull requests are not accepted yet; please open an
issue for bugs or ideas. Licensed under GPL-3.0-only.
