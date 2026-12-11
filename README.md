# Entropía

Carpetas para tus chats de IA. Extensión de Chrome, 100% local: sin cuentas,
sin servidores, sin telemetría. Primera plataforma: [claude.ai](https://claude.ai).

*Folders for your AI chats. A Chrome extension that keeps everything in your
browser. First platform: claude.ai. English below.*

## Estado

Esqueleto funcional (v0.1.0). En claude.ai aparece un botón fijo abajo a la
derecha que abre y cierra un panel flotante propio (no se toca la interfaz de
Claude). El panel muestra las carpetas guardadas, o "Aún no hay carpetas", y el
ID del chat abierto, que se actualiza al cambiar de chat sin recargar. Crear y
organizar carpetas desde la interfaz llega en los siguientes pasos; el layout
definitivo se diseña aparte.

## Probarla en Chrome

1. `npm install` y `npm run build` (genera `.output/chrome-mv3`).
2. Abre `chrome://extensions` y activa "Modo de desarrollador" (arriba a la derecha).
3. Pulsa "Cargar descomprimida" y elige la carpeta `.output/chrome-mv3`.
4. Abre o recarga [claude.ai](https://claude.ai) y pulsa el botón **E** de la esquina.

Tras cada `npm run build`, pulsa el icono de recargar de la extensión en
`chrome://extensions` y recarga claude.ai. Con `npm run dev` esto es automático.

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

Permisos: solo `storage` y acceso a `https://claude.ai/*`.

## Estructura

```
src/
  entrypoints/claude.content/  content script de claude.ai (Preact en Shadow DOM)
  entrypoints/background.ts    service worker mínimo
  lib/chat-tracker.ts          sigue el chat abierto a partir de la URL (SPA)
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
To try it: run `npm run build`, open `chrome://extensions`, enable Developer
mode, click "Load unpacked" and pick `.output/chrome-mv3`, then open claude.ai
and click the **E** button in the bottom-right corner.
See the structure above. Pull requests are not accepted yet; please open an
issue for bugs or ideas. Licensed under GPL-3.0-only.
