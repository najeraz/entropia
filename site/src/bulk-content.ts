/**
 * Entropía Bulk Download: the companion extension's page.
 *
 * Its store link shows only once the Bulk Download release is published (see release.ts); until
 * then the button says "Coming soon". The address lives here, and only here.
 */
import { BULK_LIVE } from './release';

export const BULK_STORE_URL: string | null = BULK_LIVE
  ? 'https://chromewebstore.google.com/detail/jhpbikgenbambpfmckabamnadojoiamo'
  : null;

export type BulkLang = 'en' | 'es';

export interface BulkContent {
  htmlLang: string;
  title: string;
  description: string;
  back: string;
  switchLabel: string;
  kicker: string;
  h1: string;
  lead: string;
  cta: string;
  ctaSoon: string;
  needs: string;
  whatTitle: string;
  what: { title: string; text: string }[];
  whyTitle: string;
  why: string[];
  stepsTitle: string;
  steps: string[];
  riskTitle: string;
  riskLead: string;
  risk: string[];
  privacyTitle: string;
  privacy: string[];
  faqTitle: string;
  faq: { q: string; a: string }[];
  footer: string;
}

export const bulk: Record<BulkLang, BulkContent> = {
  en: {
    htmlLang: 'en',
    title: 'Entropía Bulk Download: save the chats of your folders at once',
    description:
      'A companion extension for Entropía. Save or update, in one go, every Claude and ChatGPT chat in a folder inside Entropía, so you can search their text. Slow on purpose, up to 50 chats per run.',
    back: 'Entropía',
    switchLabel: 'Español',
    kicker: 'Companion extension for Entropía',
    h1: 'Save the chats of your folders at once.',
    lead: 'Entropía Bulk Download saves or updates, in one go, the chats of a folder (or of all your folders) inside Entropía, so you can search their text instead of only their titles.',
    cta: 'Add to Chrome',
    ctaSoon: 'Coming soon to the Chrome Web Store',
    needs: 'It needs Entropía installed and works on Claude and ChatGPT.',
    whatTitle: 'What it does',
    what: [
      { title: 'A folder in one click', text: 'Open a folder’s ⋯ menu in Entropía and choose Update chats. Its chats, and those in its subfolders, are saved inside Entropía, as if you had saved them one by one.' },
      { title: 'Or all your folders', text: 'Update all chats, in the panel’s top ⋯ menu, does the same for every folder. At most 50 chats per run: press it again for the rest, the ones not saved yet go first.' },
      { title: 'Search their text', text: 'Saved chats can be searched by their content from Entropía, across Claude and ChatGPT at once. Without this extension, Entropía still saves one chat at a time, with the page-shaped mark next to each chat, which is also a button to save or update just that chat.' },
    ],
    whyTitle: 'Why is it a separate extension?',
    why: [
      'Entropía never reads your chats by itself: it reads a chat only when you click on that one chat. Saving a whole folder in one go is different, because it reads many chats in a row, and the terms of Claude and ChatGPT restrict automated reading of your chats.',
      'So that part lives in its own extension. Installing it is a separate decision of yours, and you must accept a notice before its first use. Entropía stays as it was: if you never install it, or remove it, Entropía keeps saving one chat at a time and nothing else changes.',
    ],
    stepsTitle: 'How to use it',
    steps: [
      'Install Entropía and Entropía Bulk Download.',
      'Reload your open Claude and ChatGPT tabs, so they find the new extension.',
      'Go to Claude or ChatGPT, signed in, and use Entropía from there. Each run reads only the chats of the site you are on; the chats of the other site are left out and Entropía tells you, so run it again from that site.',
      'In Entropía’s panel, open a folder’s ⋯ menu and choose Update chats. The first time, read and accept the notice that opens.',
      'Watch the progress next to the panel’s name, or cancel whenever you want. What was saved before a cancel stays saved.',
    ],
    riskTitle: 'Read this first',
    riskLead: 'The terms of Claude and ChatGPT restrict automated reading of your chats. Using this extension is your decision, and your account could be affected. To be careful, it:',
    risk: [
      'asks you to accept a notice before the first use;',
      'starts only when you click, and runs one save at a time;',
      'waits 3 seconds between chats and saves at most 50 per run;',
      'skips a chat that is empty or cannot be read, tells you which one, and goes on;',
      'stops at an error from the site, such as a rate limit, or after 3 such chats in a row, and lets you cancel at any moment.',
    ],
    privacyTitle: 'Everything stays in your browser',
    privacy: [
      'It has no servers, no accounts and no tracking. It reads the chats through the site tab you are on and hands each one to Entropía.',
      'Its permissions are storage (to remember the accepted notice), scripting, and access to claude.ai and chatgpt.com.',
      'Open source (GPL-3.0), in the same repository as Entropía.',
    ],
    faqTitle: 'Questions',
    faq: [
      { q: 'Why is it a separate extension?', a: 'Entropía reads a chat only when you click on it. Saving a whole folder reads many chats in a row, which the terms of Claude and ChatGPT restrict, so it lives in its own extension that you install on purpose and that asks you to accept a notice. Entropía does not depend on it.' },
      { q: 'Does it work without Entropía?', a: 'No. It has no panel of its own: you use it from Entropía, which only shows these actions when the extension is installed.' },
      { q: 'Does it work on Gemini?', a: 'No. Gemini chats can only be read from the open page, so they are left out.' },
      { q: 'Does it export files?', a: 'No. The chats are saved inside Entropía to search them. Exporting a single chat to Markdown or PDF works as before.' },
      { q: 'What if Entropía is removed?', a: 'Entropía does not depend on this extension. Without it, it keeps saving one chat at a time.' },
      { q: 'Does it update the chats by itself?', a: 'No. A chat is read only when you press Update chats (or the page-shaped mark next to it). Pressing it again brings the saved chats up to date: each new copy replaces the earlier one.' },
      { q: 'What if it stops halfway?', a: 'A notice in the panel says how many chats were saved and which were not, with the reason, and a Details button. What was saved stays saved. Press Update chats again to go on: the chats not saved yet go first.' },
      { q: 'The panel says to reload both extensions. Why?', a: 'Entropía and Bulk Download talk to each other and must be the same generation. If one was updated and the other not, reload or update both in chrome://extensions.' },
      { q: 'Will my chat change on Claude or ChatGPT?', a: 'No. It only reads them and never sends anything to those sites.' },
    ],
    footer: 'Entropía is an independent project and is not affiliated with, endorsed by or sponsored by Anthropic or OpenAI. Claude is a trademark of Anthropic; ChatGPT is a trademark of OpenAI.',
  },
  es: {
    htmlLang: 'es',
    title: 'Entropía Bulk Download: guarda de una vez los chats de tus carpetas',
    description:
      'Extensión compañera de Entropía. Guarda o actualiza de una vez todos los chats de Claude y ChatGPT de una carpeta dentro de Entropía, para buscar en su texto. Va despacio a propósito, hasta 50 chats por vez.',
    back: 'Entropía',
    switchLabel: 'English',
    kicker: 'Extensión compañera de Entropía',
    h1: 'Guarda de una vez los chats de tus carpetas.',
    lead: 'Entropía Bulk Download guarda o actualiza de una vez los chats de una carpeta (o de todas tus carpetas) dentro de Entropía, para que puedas buscar en su texto y no solo en sus títulos.',
    cta: 'Añadir a Chrome',
    ctaSoon: 'Próximamente en la Chrome Web Store',
    needs: 'Necesita Entropía instalada y funciona en Claude y ChatGPT.',
    whatTitle: 'Qué hace',
    what: [
      { title: 'Una carpeta con un clic', text: 'Abre el menú ⋯ de una carpeta en Entropía y elige Actualizar chats. Sus chats, y los de sus subcarpetas, se guardan dentro de Entropía, igual que si los guardaras uno por uno.' },
      { title: 'O todas tus carpetas', text: 'Actualizar todos los chats, en el menú ⋯ de arriba del panel, hace lo mismo con todas las carpetas. Hasta 50 chats por vez: púlsalo otra vez para el resto, primero van los que aún no están guardados.' },
      { title: 'Busca en su texto', text: 'Los chats guardados se pueden buscar por su contenido desde Entropía, en Claude y ChatGPT a la vez. Sin esta extensión, Entropía sigue guardando un chat a la vez, con la hojita junto a cada chat, que también es un botón para guardar o actualizar solo ese chat.' },
    ],
    whyTitle: '¿Por qué es una extensión aparte?',
    why: [
      'Entropía nunca lee tus chats por su cuenta: lee un chat solo cuando haces clic en ese chat. Guardar una carpeta entera de una vez es distinto, porque lee muchos chats seguidos, y los términos de Claude y ChatGPT limitan la lectura automática de tus chats.',
      'Por eso esa parte vive en su propia extensión. Instalarla es una decisión aparte tuya, y debes aceptar un aviso antes del primer uso. Entropía se queda como estaba: si no la instalas, o la quitas, Entropía sigue guardando un chat a la vez y nada más cambia.',
    ],
    stepsTitle: 'Cómo se usa',
    steps: [
      'Instala Entropía y Entropía Bulk Download.',
      'Recarga tus pestañas abiertas de Claude y ChatGPT, para que encuentren la extensión nueva.',
      'Entra a Claude o ChatGPT, con tu sesión iniciada, y usa Entropía desde ahí. Cada corrida lee solo los chats del sitio donde estás; los del otro sitio se quedan fuera y Entropía te lo avisa, así que vuelve a correrlo desde ese sitio.',
      'En el panel de Entropía, abre el menú ⋯ de una carpeta y elige Actualizar chats. La primera vez, lee y acepta el aviso que se abre.',
      'Mira el avance junto al nombre del panel, o cancela cuando quieras. Lo que se guardó antes de cancelar se queda guardado.',
    ],
    riskTitle: 'Lee esto primero',
    riskLead: 'Los términos de Claude y ChatGPT limitan la lectura automática de tus chats. Usar esta extensión es decisión tuya, y tu cuenta podría verse afectada. Para ir con cuidado, la extensión:',
    risk: [
      'te pide aceptar un aviso antes del primer uso;',
      'empieza solo cuando tú pulsas y hace un guardado a la vez;',
      'espera 3 segundos entre chats y guarda como máximo 50 por vez;',
      'se salta un chat vacío o que no se puede leer, te dice cuál y sigue;',
      'se detiene ante un error del sitio, como un límite de peticiones, o tras 3 chats así seguidos, y te deja cancelar en cualquier momento.',
    ],
    privacyTitle: 'Todo se queda en tu navegador',
    privacy: [
      'No tiene servidores, ni cuentas, ni rastreo. Lee los chats a través de la pestaña del sitio donde estás y entrega cada uno a Entropía.',
      'Sus permisos son storage (para recordar el aviso aceptado), scripting, y acceso a claude.ai y chatgpt.com.',
      'Código abierto (GPL-3.0), en el mismo repositorio que Entropía.',
    ],
    faqTitle: 'Preguntas',
    faq: [
      { q: '¿Por qué es una extensión aparte?', a: 'Entropía lee un chat solo cuando haces clic en él. Guardar una carpeta entera lee muchos chats seguidos, y los términos de Claude y ChatGPT limitan eso, así que vive en su propia extensión, que instalas a propósito y que te pide aceptar un aviso. Entropía no depende de ella.' },
      { q: '¿Funciona sin Entropía?', a: 'No. No tiene panel propio: se usa desde Entropía, que solo muestra estas acciones cuando la extensión está instalada.' },
      { q: '¿Funciona en Gemini?', a: 'No. Los chats de Gemini solo se pueden leer desde la página abierta, así que se quedan fuera.' },
      { q: '¿Exporta archivos?', a: 'No. Los chats se guardan dentro de Entropía para buscar en ellos. Exportar un solo chat a Markdown o PDF funciona como antes.' },
      { q: '¿Y si quito Entropía?', a: 'Entropía no depende de esta extensión. Sin ella, sigue guardando un chat a la vez.' },
      { q: '¿Actualiza los chats por sí sola?', a: 'No. Un chat se lee solo cuando pulsas Actualizar chats (o la hojita junto a él). Si lo pulsas otra vez, los chats guardados se ponen al día: cada copia nueva reemplaza a la anterior.' },
      { q: '¿Y si se detiene a la mitad?', a: 'Un aviso en el panel dice cuántos chats se guardaron y cuáles no, con el motivo, y un botón Detalles. Lo que ya se guardó se queda guardado. Pulsa Actualizar chats otra vez para seguir: primero van los que aún no están guardados.' },
      { q: 'El panel dice que recargue las dos extensiones. ¿Por qué?', a: 'Entropía y Bulk Download se hablan entre sí y deben ser de la misma generación. Si una se actualizó y la otra no, recarga o actualiza las dos en chrome://extensions.' },
      { q: '¿Cambia mi chat en Claude o ChatGPT?', a: 'No. Solo los lee y nunca envía nada a esos sitios.' },
    ],
    footer: 'Entropía es un proyecto independiente y no está afiliado, respaldado ni patrocinado por Anthropic ni OpenAI. Claude es una marca de Anthropic; ChatGPT es una marca de OpenAI.',
  },
};
