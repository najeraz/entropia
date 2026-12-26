export type Lang = 'en' | 'es';

export const STORE_URL =
  'https://chromewebstore.google.com/detail/entrop%C3%ADa/apkaiofappminddejeamejmdfemdcaco';
export const REPO_URL = 'https://github.com/najeraz/entropia';
export const PRIVACY_URL = 'https://najeraz.github.io/entropia/privacy';

interface Feature {
  title: string;
  text: string;
}

interface Content {
  htmlLang: string;
  title: string;
  description: string;
  nav: { features: string; privacy: string; faq: string; github: string };
  switchLabel: string;
  switchHref: string;
  hero: { kicker: string; h1: string; lead: string; cta: string; secondary: string; note: string };
  shots: { src: string; alt: string; caption: string }[];
  featuresTitle: string;
  features: Feature[];
  demoTitle: string;
  demoSrc: string;
  privacyTitle: string;
  privacyLead: string;
  privacyPoints: string[];
  faqTitle: string;
  faq: { q: string; a: string }[];
  finalTitle: string;
  footer: { disclaimer: string; privacy: string; source: string; issues: string; license: string };
}

export const content: Record<Lang, Content> = {
  en: {
    htmlLang: 'en',
    title: 'Entropía: folders for your Claude, ChatGPT and Gemini chats',
    description:
      'Chrome extension that adds folders, search, export and chat migration to your Claude, ChatGPT and Gemini chats. Free, open source, and everything stays in your browser.',
    nav: { features: 'Features', privacy: 'Privacy', faq: 'FAQ', github: 'GitHub' },
    switchLabel: 'Español',
    switchHref: '/es/',
    hero: {
      kicker: 'Chrome extension for Claude, ChatGPT and Gemini',
      h1: 'Your AI chats pile up fast. Give them folders.',
      lead: 'Entropía adds a small floating panel where you organize your conversations in folders and subfolders, search them, export them and carry them to a new chat. One set of folders for Claude, ChatGPT and Gemini.',
      cta: 'Add to Chrome',
      secondary: 'View source',
      note: 'Free and open source · No account · 100% local',
    },
    shots: [
      { src: '/img/screenshot-1-en.png', alt: 'Entropía panel with folders next to an open Claude chat', caption: 'Folders and subfolders, with the open chat already filed.' },
      { src: '/img/screenshot-2-en.png', alt: 'Searching saved chats by title', caption: 'Search every saved chat by title, on all your sites at once.' },
      { src: '/img/screenshot-3-en.png', alt: 'The same folders on chatgpt.com', caption: 'The same folders on chatgpt.com.' },
      { src: '/img/screenshot-4-en.png', alt: 'Dragging a chat from the site list into a folder', caption: 'Drag a chat from the site’s own list into a folder.' },
    ],
    featuresTitle: 'What you can do',
    features: [
      { title: 'Folders and subfolders', text: 'Create, rename and delete them from each folder’s ⋯ menu. Deleting a folder never deletes a chat: its content moves up one level.' },
      { title: 'One click to file a chat', text: 'Put the chat you have open in a folder, or move it to another one, from the panel.' },
      { title: 'Drag and drop', text: 'Drag chats from the site’s own list into a folder, between folders, and folders into other folders.' },
      { title: 'Search by title', text: 'Find any saved chat by its title across all your folders, from the panel or from the toolbar icon on any page.' },
      { title: 'Export the whole chat', text: 'Save a chat, complete, as Markdown or PDF to keep, share or print.' },
      { title: 'Claude, ChatGPT and Gemini together', text: 'One tree holds them all. A chat from another site is labeled and opens in a new tab. Gemini is optional: you switch it on with one click.' },
      { title: 'Migrate a chat', text: 'Continue a long chat in a new one on Claude, ChatGPT, Gemini, Copilot or Grok. Entropía fills the message box and you press Send.' },
      { title: 'Long-chat light', text: 'On Claude, click the light to measure how long the open chat is and start a new one before it gets too long.' },
      { title: 'Backup and help', text: 'Export your folders to a JSON file and import them anywhere. A help window lets you switch off the features you don’t use.' },
    ],
    demoTitle: 'See it in action',
    demoSrc: '/entropia-demo.mp4',
    privacyTitle: 'Private by design',
    privacyLead: 'Your conversations are yours. Entropía was built so that nothing about them leaves your computer.',
    privacyPoints: [
      'Your folders are saved in your browser and never leave your device.',
      'No accounts, no servers, no analytics, no tracking.',
      'Runs on claude.ai and chatgpt.com. Gemini, Copilot and Grok are asked for one by one, only if you use them.',
      'Free and open source under GPL-3.0: read every line on GitHub.',
    ],
    faqTitle: 'Questions',
    faq: [
      { q: 'Does it cost anything?', a: 'No. Entropía is free and open source.' },
      { q: 'Where is my data stored?', a: 'Only in your browser, on your device. There is no server to send it to.' },
      { q: 'Does it work in other browsers?', a: 'It is built for Chrome. Other Chromium-based browsers that install from the Chrome Web Store should work too, but they are not tested.' },
      { q: 'Does it change the sites?', a: 'No. It adds its own floating panel, opened with the E button in the bottom-right corner, and leaves the sites’ interfaces untouched.' },
      { q: 'Does it read or send my chats?', a: 'Only when you ask: to export a chat, to measure it with the light, or to migrate it. Nothing is sent to any server of ours, and Entropía never presses Send for you.' },
      { q: 'How do I use it on Gemini?', a: 'Pick “Use Entropía on Gemini” in the panel’s ⋯ menu on Claude or ChatGPT, or click the toolbar icon on a Gemini tab, and allow the site once.' },
      { q: 'What languages does it support?', a: 'English and Spanish.' },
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
    title: 'Entropía: carpetas para tus chats de Claude, ChatGPT y Gemini',
    description:
      'Extensión de Chrome que añade carpetas, búsqueda, exportación y migración de chats a tus chats de Claude, ChatGPT y Gemini. Gratis, de código abierto y todo se queda en tu navegador.',
    nav: { features: 'Funciones', privacy: 'Privacidad', faq: 'Preguntas', github: 'GitHub' },
    switchLabel: 'English',
    switchHref: '/',
    hero: {
      kicker: 'Extensión de Chrome para Claude, ChatGPT y Gemini',
      h1: 'Tus chats de IA se acumulan rápido. Dales carpetas.',
      lead: 'Entropía añade un pequeño panel flotante donde organizas tus conversaciones en carpetas y subcarpetas, las buscas, las exportas y las llevas a un chat nuevo. Un solo juego de carpetas para Claude, ChatGPT y Gemini.',
      cta: 'Añadir a Chrome',
      secondary: 'Ver el código',
      note: 'Gratis y de código abierto · Sin cuenta · 100 % local',
    },
    shots: [
      { src: '/img/screenshot-1-es.png', alt: 'Panel de Entropía con carpetas junto a un chat abierto de Claude', caption: 'Carpetas y subcarpetas, con el chat abierto ya guardado.' },
      { src: '/img/screenshot-2-es.png', alt: 'Búsqueda de chats guardados por título', caption: 'Busca entre todos tus chats por título, en todos tus sitios a la vez.' },
      { src: '/img/screenshot-3-es.png', alt: 'Las mismas carpetas en chatgpt.com', caption: 'Las mismas carpetas en chatgpt.com.' },
      { src: '/img/screenshot-4-es.png', alt: 'Arrastrar un chat de la lista del sitio a una carpeta', caption: 'Arrastra un chat de la lista del propio sitio a una carpeta.' },
    ],
    featuresTitle: 'Qué puedes hacer',
    features: [
      { title: 'Carpetas y subcarpetas', text: 'Créalas, renómbralas y bórralas desde el menú ⋯ de cada carpeta. Borrar una carpeta nunca borra un chat: su contenido sube un nivel.' },
      { title: 'Un clic para guardar un chat', text: 'Guarda el chat que tienes abierto en una carpeta, o muévelo a otra, desde el panel.' },
      { title: 'Arrastrar y soltar', text: 'Arrastra chats desde la lista del propio sitio a una carpeta, entre carpetas, y carpetas dentro de otras.' },
      { title: 'Búsqueda por título', text: 'Encuentra cualquier chat guardado por su título, en todas tus carpetas, desde el panel o desde el icono de la barra en cualquier página.' },
      { title: 'Exporta el chat completo', text: 'Guarda un chat, completo, como Markdown o PDF para conservarlo, compartirlo o imprimirlo.' },
      { title: 'Claude, ChatGPT y Gemini juntos', text: 'Un solo árbol lo contiene todo. Un chat de otro sitio lleva una etiqueta y se abre en una pestaña nueva. Gemini es opcional: lo activas con un clic.' },
      { title: 'Migra un chat', text: 'Sigue un chat largo en uno nuevo de Claude, ChatGPT, Gemini, Copilot o Grok. Entropía llena la caja de mensaje y tú pulsas Enviar.' },
      { title: 'Luz de chat largo', text: 'En Claude, pulsa la luz para medir qué tan largo es el chat abierto y empezar uno nuevo antes de que se alargue demasiado.' },
      { title: 'Respaldo y ayuda', text: 'Exporta tus carpetas a un archivo JSON e impórtalas donde quieras. Una ventana de ayuda te deja apagar las funciones que no usas.' },
    ],
    demoTitle: 'Míralo en acción',
    demoSrc: '/entropia-demo-es.mp4',
    privacyTitle: 'Privada por diseño',
    privacyLead: 'Tus conversaciones son tuyas. Entropía está hecha para que nada de ellas salga de tu computadora.',
    privacyPoints: [
      'Tus carpetas se guardan en tu navegador y nunca salen de tu dispositivo.',
      'Sin cuentas, sin servidores, sin analítica, sin rastreo.',
      'Funciona en claude.ai y chatgpt.com. Gemini, Copilot y Grok se piden uno por uno, solo si los usas.',
      'Gratis y de código abierto con GPL-3.0: lee cada línea en GitHub.',
    ],
    faqTitle: 'Preguntas',
    faq: [
      { q: '¿Cuesta algo?', a: 'No. Entropía es gratis y de código abierto.' },
      { q: '¿Dónde se guardan mis datos?', a: 'Solo en tu navegador, en tu dispositivo. No hay ningún servidor al que enviarlos.' },
      { q: '¿Funciona en otros navegadores?', a: 'Está hecha para Chrome. Otros navegadores basados en Chromium que instalen desde la Chrome Web Store deberían funcionar, pero no están probados.' },
      { q: '¿Modifica los sitios?', a: 'No. Añade su propio panel flotante, que se abre con el botón E de la esquina inferior derecha, y deja intacta la interfaz de los sitios.' },
      { q: '¿Lee o envía mis chats?', a: 'Solo cuando se lo pides: para exportar un chat, medirlo con la luz o migrarlo. No se envía nada a ningún servidor nuestro, y Entropía nunca pulsa Enviar por ti.' },
      { q: '¿Cómo la uso en Gemini?', a: 'Elige «Usar Entropía en Gemini» en el menú ⋯ del panel en Claude o ChatGPT, o pulsa el icono de la barra en una pestaña de Gemini, y permite el sitio una vez.' },
      { q: '¿En qué idiomas está?', a: 'Inglés y español.' },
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
