import { isLive } from './release';
import { more } from './content-more';

export type Lang = 'en' | 'es' | 'pt-br' | 'ja' | 'de';

/** Path of each language's page. */
export const langPath: Record<Lang, string> = { en: '/', es: '/es/', 'pt-br': '/pt-br/', ja: '/ja/', de: '/de/' };
/** Name of each language in its own language, for the language menu. */
export const langName: Record<Lang, string> = { en: 'English', es: 'Español', 'pt-br': 'Português (Brasil)', ja: '日本語', de: 'Deutsch' };

export const STORE_URL =
  'https://chromewebstore.google.com/detail/entrop%C3%ADa/apkaiofappminddejeamejmdfemdcaco';
export const REPO_URL = 'https://github.com/najeraz/entropia';
/** Store link tagged so the Chrome Web Store dashboard can attribute listing views to the website. */
export const storeUrl = (medium: 'hero' | 'demo' | 'final', lang: Lang) =>
  `${STORE_URL}?utm_source=website&utm_medium=${medium}&utm_campaign=landing-${lang}`;
export const PRIVACY_URL = 'https://najeraz.github.io/entropia/privacy';

/** Text that only shows once Entropía 1.1.0 is live in the store (see release.ts). */
export interface News {
  features: Feature[];
  /** Photos from the 1.1.0 store listing: [0] replaces the hero image, [1..4] replace the gallery. */
  shots: { src: string; panel: string; alt: string; caption: string }[];
  /** Hero text, the line under the button, and the demo video, for 1.1.0. */
  lead: string;
  note: string;
  demoSrc: string;
  demoPoster: string;
  /** Replaces privacyPoints[1] (what it reads and when). */
  privacyReads: string;
  /** Replaces faq[4].a (does it read or send my chats). */
  faqReads: string;
  /** Appended to faq[2].a (uninstall or change computer). */
  faqBackupExtra: string;
  /** The "add-ons" section: separate extensions for Entropía. Today only Bulk Download; shown only when Bulk is live. Cards are in the order of `addonLinks` in Landing.astro. */
  addons: { name: string; intro: string; cards: { title: string; text: string; cta: string }[] };
}

interface Feature {
  title: string;
  text: string;
  /** Index into `shots`, shown next to the card when set. */
  shot?: number;
}

export interface Content {
  news: News;
  htmlLang: string;
  title: string;
  description: string;
  nav: { features: string; privacy: string; faq: string; github: string };
  hero: { kicker: string; h1: string; lead: string; cta: string; ctaMobile: string; code: string; desktop: string; note: string };
  shots: { src: string; panel: string; alt: string; caption: string }[];
  demoTitle: string;
  demoCaption: string;
  demoSrc: string;
  demoPoster: string;
  featuresTitle: string;
  features: Feature[];
  /** Labels of the screenshot carousel (screen readers and buttons). */
  carousel: { label: string; prev: string; next: string; goTo: string };
  compat: { title: string; cols: [string, string, string, string]; rows: [string, string, string, string][]; note: string };
  privacyTitle: string;
  privacyLead: string;
  privacyPoints: string[];
  faqTitle: string;
  faq: { q: string; a: string }[];
  finalTitle: string;
  footer: { disclaimer: string; privacy: string; source: string; issues: string; license: string };
}

const base: Record<'en' | 'es', Content> = {
  en: {
    htmlLang: 'en',
    news: {
      features: [
        { title: 'Search inside your saved chats', text: 'Type a word and Entropía also looks inside the chats you saved, on Claude, ChatGPT and Gemini at once. Each match shows its words marked and the folder it is in, and you can narrow it by site or folder.' },
        { title: 'Save a chat with one click', text: 'Press the sheet icon next to a chat, or “Save this chat” in the menu, to make its text searchable. Entropía reads a chat only when you click, and only chats that are in a folder. The copies stay in your browser.' },
        { title: 'Clearer menus', text: 'The panel and toolbar menus now have titled sections, and the toolbar menu always has its search box. The menu of each folder and chat is tidier, with Delete folder set apart in red.' },
        { title: 'Expand the panel', text: 'The ⇤ button in the panel’s header turns it into a full-height column on the right, with more room for search results. The page narrows beside it when there is space, and ⇥ makes it small again.' },
      ],
      shots: [
        { src: '/img/news-save-en.png', panel: '/img/news-save-panel-en.png', alt: 'Entropía panel with folders next to an open ChatGPT chat; the sheet icon marks saved chats', caption: 'Folders and subfolders; the sheet icon marks the chats saved for searching.' },
        { src: '/img/news-toolbar-en.png', panel: '/img/news-toolbar-panel-en.png', alt: 'Toolbar menu searching every saved chat by title', caption: 'Find any saved chat from the toolbar icon, on any tab.' },
        { src: '/img/news-gemini-en.png', panel: '/img/news-gemini-panel-en.png', alt: 'The same folders on Gemini, with chats from the other sites labeled', caption: 'The same folders on Gemini, with chats from the other sites labeled.' },
        { src: '/img/news-prepare-en.png', panel: '/img/news-prepare-panel-en.png', alt: 'Choosing where to continue a chat and what to take along', caption: 'Prepare a new chat on another AI: you choose where and what to take, and you press Send.' },
        { src: '/img/news-search-en.png', panel: '/img/news-search-panel-en.png', alt: 'Searching “revenue” inside saved chats, with the matching words marked', caption: 'Search inside every saved chat: the words are marked and the folder is shown.' },
      ],
      lead: 'Organize your Claude, ChatGPT and Gemini conversations from one panel. Save chats in folders, search inside them and export them when you need to.',
      note: 'Free and open source · No account · In English, Spanish, Portuguese, Japanese and German',
      demoSrc: '/entropia-demo-110.mp4',
      demoPoster: '/img/demo-poster-110-en.jpg',
      privacyReads: 'It reads a chat only when you ask: to export it, measure it, continue it elsewhere or save it so you can search inside it. It never presses Send.',
      faqReads: 'Only when you ask: to export a chat, to measure it, to continue it in another AI or to save it so you can search inside it. Saved copies stay in your browser. Nothing goes to any server of ours.',
      faqBackupExtra: ' The backup file also includes the chats you saved for searching.',
      addons: { name: 'Add-ons', intro: 'Extra modules for Entropía, installed separately. Entropía reads one chat per click; reading many chats at once is left to a separate extension that you choose to install, because the terms of Claude and ChatGPT restrict automated reading.', cards: [{ title: 'Bulk Download', text: 'Save or update in one go the chats of a folder, or of all your folders, so you can search their text. It works only on Claude and ChatGPT, and you use it from Entropía.', cta: 'Learn about Bulk Download' }] },
    },
    title: 'Entropía: folders for your Claude, ChatGPT and Gemini chats',
    description:
      'Chrome extension that adds folders to Claude, ChatGPT and Gemini. Save, find, export and continue your chats elsewhere. Free, open source, and everything stays in your browser.',
    nav: { features: 'Features', privacy: 'Privacy', faq: 'FAQ', github: 'GitHub' },
    hero: {
      kicker: 'Chrome extension for Claude, ChatGPT and Gemini',
      h1: 'Your AI chats pile up fast. Give them folders.',
      lead: 'Organize your Claude, ChatGPT and Gemini conversations from one panel. Save chats in folders, find them by title and export them when you need to.',
      cta: 'Add to Chrome',
      ctaMobile: 'View in Chrome Web Store',
      code: 'Code on GitHub',
      desktop: 'Available for Chrome on a computer.',
      note: 'Free and open source · No account',
    },
    shots: [
      { src: '/img/screenshot-1-en.png', panel: '/img/panel-1-en.png', alt: 'Entropía panel with folders next to an open Claude chat', caption: 'Folders and subfolders, with the open chat already filed.' },
      { src: '/img/screenshot-2-en.png', panel: '/img/panel-2-en.png', alt: 'Searching saved chats by title', caption: 'Search every saved chat by title, on all your sites at once.' },
      { src: '/img/screenshot-3-en.png', panel: '/img/panel-3-en.png', alt: 'The same folders on chatgpt.com', caption: 'The same folders on chatgpt.com, with each chat labeled by its site.' },
      { src: '/img/screenshot-4-en.png', panel: '/img/panel-4-en.png', alt: 'Dragging a chat from the site list into a folder', caption: 'Drag a chat from the site’s own list into a folder.' },
    ],
    demoTitle: 'See it in action',
    demoCaption: 'Quick demo, 1 minute.',
    demoSrc: '/entropia-demo.mp4',
    demoPoster: '/img/demo-poster-en.jpg',
    featuresTitle: 'What you can do',
    features: [
      { title: 'Folders for all your chats', text: 'Create folders and subfolders. Save the open chat with one click, or drag it from the site’s own list.', shot: 0 },
      { title: 'Claude, ChatGPT and Gemini together', text: 'The same folders on all three sites. Each chat is labeled with its site and opens in a new tab. Gemini is optional: you turn it on with one click.', shot: 2 },
      { title: 'Search by title', text: 'Find any saved chat from the panel, or from the toolbar icon on any page.', shot: 1 },
      { title: 'Export to Markdown and PDF', text: 'Save the text and code of a conversation to keep, share or print. Attachments and images are not included.' },
      { title: 'Continue in a new chat', text: 'Prepare a conversation’s text in a new chat on Claude, ChatGPT, Gemini, Copilot or Grok. Entropía fills in the message box and you decide when to send it. It does not transfer the chat: the new one starts from that text.' },
    ],
    carousel: { label: 'Screenshots', prev: 'Previous screenshot', next: 'Next screenshot', goTo: 'Go to screenshot' },
    compat: {
      title: 'What works where',
      cols: ['Site', 'Folders and search', 'Continue a chat from here', 'Continue a chat into here'],
      rows: [
        ['Claude', 'Yes', 'Yes', 'Yes'],
        ['ChatGPT', 'Yes', 'Yes', 'Yes'],
        ['Gemini', 'Yes (optional, one click)', 'Yes', 'Yes'],
        ['Copilot', '—', '—', 'Yes'],
        ['Grok', '—', '—', 'Yes'],
      ],
      note: 'The long-chat indicator works on Claude only.',
    },
    privacyTitle: 'Private by design',
    privacyLead: 'Entropía has no servers of its own, no accounts and no tracking.',
    privacyPoints: [
      'Your folders are saved in your browser.',
      'It reads a chat only when you ask: to export it, measure it or continue it elsewhere. It never presses Send.',
      'Gemini, Copilot and Grok are asked for one by one, only if you use them.',
      'Open source (GPL-3.0): anyone can check what it does.',
    ],
    faqTitle: 'Questions',
    faq: [
      { q: 'Does it cost anything?', a: 'No. It is free and open source.' },
      { q: 'Where is my data stored?', a: 'In your browser, on your device. There is no server to send it to.' },
      { q: 'What if I uninstall it or change computers?', a: 'Removing the extension deletes its folders from that browser. Before that, use the backup option in the panel’s ⋯ menu to save your folders as a JSON file and import it wherever you need. Your chats themselves always stay on Claude, ChatGPT or Gemini.' },
      { q: 'What if Claude, ChatGPT or Gemini change their design?', a: 'Your chats stay on the site, and your folders are not lost. Entropía depends on how each page is built, so a feature such as dragging or exporting may stop working until it is updated.' },
      { q: 'Does it read or send my chats?', a: 'Only when you ask: to export a chat, to measure it or to continue it in another AI. Nothing goes to any server of ours.' },
      { q: 'What happens when I continue a chat in another AI?', a: 'Entropía opens a new chat on the site you pick and puts the text of the conversation in the message box: the whole branch, or the latest messages if it is too long. You review it and press Send; Entropía never sends it. The old chat stays as it is, and the new one starts from that text, not from the original chat’s internal state.' },
      { q: 'How do I use it on Gemini?', a: `Pick “${isLive('1.1.0') ? 'Enable Gemini' : 'Use Entropía on Gemini'}” in the panel’s ⋯ menu on Claude or ChatGPT, or click the toolbar icon on a Gemini tab, and allow the site once.` },
      { q: 'What is the long-chat indicator?', a: 'On Claude, a light next to the export buttons. Click it to measure how long the open chat has grown, so you can start a new one in time. It reads the chat only when you click.' },
      { q: 'Does it work in other browsers?', a: 'It is built for Chrome. Other Chromium-based browsers that install from the Chrome Web Store should work too, but they are not tested.' },
    ],
    finalTitle: 'Bring order to your chats',
    footer: {
      disclaimer: 'Entropía is an independent project and is not affiliated with, endorsed by or sponsored by Anthropic, OpenAI, Google, Microsoft or xAI. Claude is a trademark of Anthropic; ChatGPT is a trademark of OpenAI; Gemini is a trademark of Google; Copilot is a trademark of Microsoft; Grok is a trademark of xAI.',
      privacy: 'Privacy policy',
      source: 'Source code',
      issues: 'Support',
      license: 'GPL-3.0',
    },
  },
  es: {
    htmlLang: 'es',
    news: {
      features: [
        { title: 'Busca dentro de tus chats guardados', text: 'Escribe una palabra y Entropía también busca dentro de los chats que guardaste, en Claude, ChatGPT y Gemini a la vez. Cada resultado muestra las palabras marcadas y la carpeta donde está, y puedes acotar por sitio o por carpeta.' },
        { title: 'Guarda un chat con un clic', text: 'Pulsa la hojita junto a un chat, o «Guardar este chat» en el menú, para que se pueda buscar en su texto. Entropía lee un chat solo cuando haces clic, y solo los que están en una carpeta. Las copias se quedan en tu navegador.' },
        { title: 'Menús más claros', text: 'Los menús del panel y de la barra ahora tienen secciones con título, y el de la barra siempre trae su buscador. El menú de cada carpeta y de cada chat está más ordenado, con Borrar carpeta aparte, en rojo.' },
        { title: 'Panel expandido', text: 'El botón ⇤ de la cabecera del panel lo convierte en una columna a la derecha, de arriba abajo, con más espacio para los resultados. La página se angosta a su lado cuando hay espacio, y ⇥ lo vuelve pequeño.' },
      ],
      shots: [
        { src: '/img/news-save-es.png', panel: '/img/news-save-panel-es.png', alt: 'Panel de Entropía con carpetas junto a un chat abierto de ChatGPT; la hojita marca los chats guardados', caption: 'Carpetas y subcarpetas; la hojita marca los chats guardados para buscar.' },
        { src: '/img/news-toolbar-es.png', panel: '/img/news-toolbar-panel-es.png', alt: 'Menú de la barra buscando entre todos los chats guardados por título', caption: 'Encuentra cualquier chat guardado desde el icono de la barra, en cualquier pestaña.' },
        { src: '/img/news-gemini-es.png', panel: '/img/news-gemini-panel-es.png', alt: 'Las mismas carpetas en Gemini, con los chats de los otros sitios marcados', caption: 'Las mismas carpetas en Gemini, con los chats de los otros sitios marcados.' },
        { src: '/img/news-prepare-es.png', panel: '/img/news-prepare-panel-es.png', alt: 'Elegir dónde continuar un chat y qué llevarse', caption: 'Prepara un chat nuevo en otra IA: eliges dónde y qué llevarte, y tú pulsas Enviar.' },
        { src: '/img/news-search-es.png', panel: '/img/news-search-panel-es.png', alt: 'Búsqueda de «revenue» dentro de los chats guardados, con las palabras marcadas', caption: 'Busca dentro de cada chat guardado: las palabras salen marcadas y se ve la carpeta.' },
      ],
      lead: 'Organiza tus conversaciones de Claude, ChatGPT y Gemini desde un mismo panel. Guarda chats en carpetas, busca dentro de ellos y expórtalos cuando los necesites.',
      note: 'Gratis y de código abierto · Sin cuenta · En español, inglés, portugués, japonés y alemán',
      demoSrc: '/entropia-demo-110-es.mp4',
      demoPoster: '/img/demo-poster-110-es.jpg',
      privacyReads: 'Solo lee un chat cuando se lo pides: para exportarlo, medirlo, continuarlo en otra IA o guardarlo para buscar dentro de él. Nunca pulsa Enviar.',
      faqReads: 'Solo cuando se lo pides: para exportar un chat, medirlo, continuarlo en otra IA o guardarlo para buscar dentro de él. Las copias guardadas se quedan en tu navegador. No se envía nada a ningún servidor nuestro.',
      faqBackupExtra: ' El archivo de respaldo también incluye los chats que guardaste para buscar.',
      addons: { name: 'Complementos', intro: 'Módulos extra de Entropía, que se instalan aparte. Entropía lee un chat por clic; leer muchos de una vez queda en una extensión aparte que tú decides instalar, porque los términos de Claude y ChatGPT limitan la lectura automática.', cards: [{ title: 'Bulk Download', text: 'Guarda o actualiza de una vez los chats de una carpeta, o de todas tus carpetas, para poder buscar en su texto. Funciona solo en Claude y ChatGPT, y se usa desde Entropía.', cta: 'Conoce Bulk Download' }] },
    },
    title: 'Entropía: carpetas para tus chats de Claude, ChatGPT y Gemini',
    description:
      'Extensión de Chrome que añade carpetas a Claude, ChatGPT y Gemini. Guarda, encuentra, exporta y continúa tus chats en otra IA. Gratis, de código abierto y todo se queda en tu navegador.',
    nav: { features: 'Funciones', privacy: 'Privacidad', faq: 'Preguntas', github: 'GitHub' },
    hero: {
      kicker: 'Extensión de Chrome para Claude, ChatGPT y Gemini',
      h1: 'Tus chats de IA se acumulan rápido. Dales carpetas.',
      lead: 'Organiza tus conversaciones de Claude, ChatGPT y Gemini desde un mismo panel. Guarda chats en carpetas, encuéntralos por título y expórtalos cuando los necesites.',
      cta: 'Añadir a Chrome',
      ctaMobile: 'Ver en Chrome Web Store',
      code: 'Código en GitHub',
      desktop: 'Disponible en Chrome para computadora.',
      note: 'Gratis y de código abierto · Sin cuenta',
    },
    shots: [
      { src: '/img/screenshot-1-es.png', panel: '/img/panel-1-es.png', alt: 'Panel de Entropía con carpetas junto a un chat abierto de Claude', caption: 'Carpetas y subcarpetas, con el chat abierto ya guardado.' },
      { src: '/img/screenshot-2-es.png', panel: '/img/panel-2-es.png', alt: 'Búsqueda de chats guardados por título', caption: 'Busca entre todos tus chats por título, en todos tus sitios a la vez.' },
      { src: '/img/screenshot-3-es.png', panel: '/img/panel-3-es.png', alt: 'Las mismas carpetas en chatgpt.com', caption: 'Las mismas carpetas en chatgpt.com, con cada chat marcado con su sitio.' },
      { src: '/img/screenshot-4-es.png', panel: '/img/panel-4-es.png', alt: 'Arrastrar un chat de la lista del sitio a una carpeta', caption: 'Arrastra un chat de la lista del propio sitio a una carpeta.' },
    ],
    demoTitle: 'Míralo en acción',
    demoCaption: 'Demo rápida, 1 minuto.',
    demoSrc: '/entropia-demo-es.mp4',
    demoPoster: '/img/demo-poster-es.jpg',
    featuresTitle: 'Qué puedes hacer',
    features: [
      { title: 'Carpetas para todos tus chats', text: 'Crea carpetas y subcarpetas. Guarda el chat abierto con un clic, o arrástralo desde la lista del propio sitio.', shot: 0 },
      { title: 'Claude, ChatGPT y Gemini juntos', text: 'Las mismas carpetas en los tres sitios. Cada chat lleva la etiqueta de su sitio y se abre en una pestaña nueva. Gemini es opcional: lo activas con un clic.', shot: 2 },
      { title: 'Búsqueda por título', text: 'Encuentra cualquier chat guardado desde el panel, o desde el icono de la barra en cualquier página.', shot: 1 },
      { title: 'Exporta a Markdown y PDF', text: 'Guarda el texto y el código de una conversación para conservarla, compartirla o imprimirla. Los archivos adjuntos y las imágenes no se incluyen.' },
      { title: 'Continúa en un chat nuevo', text: 'Prepara el texto de una conversación en un chat nuevo de Claude, ChatGPT, Gemini, Copilot o Grok. Entropía rellena la caja de mensaje y tú decides cuándo enviarlo. No transfiere el chat: el nuevo empieza desde ese texto.' },
    ],
    carousel: { label: 'Capturas de pantalla', prev: 'Captura anterior', next: 'Captura siguiente', goTo: 'Ir a la captura' },
    compat: {
      title: 'Qué funciona dónde',
      cols: ['Sitio', 'Carpetas y búsqueda', 'Continuar un chat desde aquí', 'Continuar un chat hacia aquí'],
      rows: [
        ['Claude', 'Sí', 'Sí', 'Sí'],
        ['ChatGPT', 'Sí', 'Sí', 'Sí'],
        ['Gemini', 'Sí (opcional, un clic)', 'Sí', 'Sí'],
        ['Copilot', '—', '—', 'Sí'],
        ['Grok', '—', '—', 'Sí'],
      ],
      note: 'El indicador de chat largo funciona solo en Claude.',
    },
    privacyTitle: 'Privada por diseño',
    privacyLead: 'Entropía no tiene servidores propios, ni cuentas, ni rastreo.',
    privacyPoints: [
      'Tus carpetas se guardan en tu navegador.',
      'Solo lee un chat cuando se lo pides: para exportarlo, medirlo o continuarlo en otra IA. Nunca pulsa Enviar.',
      'Gemini, Copilot y Grok se piden uno por uno, solo si los usas.',
      'Código abierto (GPL-3.0): cualquiera puede revisar lo que hace.',
    ],
    faqTitle: 'Preguntas',
    faq: [
      { q: '¿Cuesta algo?', a: 'No. Es gratis y de código abierto.' },
      { q: '¿Dónde se guardan mis datos?', a: 'En tu navegador, en tu dispositivo. No hay ningún servidor al que enviarlos.' },
      { q: '¿Qué pasa si la desinstalo o cambio de computadora?', a: 'Al quitar la extensión se borran sus carpetas de ese navegador. Antes, usa la opción de respaldo del menú ⋯ del panel para guardar tus carpetas en un archivo JSON e impórtalo donde lo necesites. Tus chats siguen siempre en Claude, ChatGPT o Gemini.' },
      { q: '¿Y si Claude, ChatGPT o Gemini cambian su diseño?', a: 'Tus chats siguen en el sitio y tus carpetas no se pierden. Entropía depende de cómo está hecha cada página, así que una función como arrastrar o exportar puede dejar de funcionar hasta que se actualice.' },
      { q: '¿Lee o envía mis chats?', a: 'Solo cuando se lo pides: para exportar un chat, medirlo o continuarlo en otra IA. No se envía nada a ningún servidor nuestro.' },
      { q: '¿Qué pasa cuando continúo un chat en otra IA?', a: 'Entropía abre un chat nuevo en el sitio que elijas y pone el texto de la conversación en la caja de mensaje: la rama completa, o los últimos mensajes si es demasiado larga. Tú lo revisas y pulsas Enviar; Entropía nunca lo envía. El chat anterior se queda como está, y el nuevo empieza desde ese texto, no desde el estado interno del chat original.' },
      { q: '¿Cómo la uso en Gemini?', a: `Elige «${isLive('1.1.0') ? 'Activar Gemini' : 'Usar Entropía en Gemini'}» en el menú ⋯ del panel en Claude o ChatGPT, o pulsa el icono de la barra en una pestaña de Gemini, y permite el sitio una vez.` },
      { q: '¿Qué es el indicador de chat largo?', a: 'En Claude, una luz junto a los botones de exportar. Púlsala para medir qué tan largo se ha hecho el chat abierto y empezar uno nuevo a tiempo. Solo lee el chat cuando haces clic.' },
      { q: '¿Funciona en otros navegadores?', a: 'Está hecha para Chrome. Otros navegadores basados en Chromium que instalen desde la Chrome Web Store deberían funcionar, pero no están probados.' },
    ],
    finalTitle: 'Pon orden en tus chats',
    footer: {
      disclaimer: 'Entropía es un proyecto independiente y no está afiliado, respaldado ni patrocinado por Anthropic, OpenAI, Google, Microsoft ni xAI. Claude es una marca de Anthropic; ChatGPT es una marca de OpenAI; Gemini es una marca de Google; Copilot es una marca de Microsoft; Grok es una marca de xAI.',
      privacy: 'Política de privacidad',
      source: 'Código fuente',
      issues: 'Soporte',
      license: 'GPL-3.0',
    },
  },
};

export const content: Record<Lang, Content> = { ...base, ...more };
