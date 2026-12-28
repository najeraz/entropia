import type { Lang } from './content';

export interface HelpContent {
  title: string;
  description: string;
  h1: string;
  lead: string;
  back: string;
  items: { q: string; a: string }[];
  reportTitle: string;
  reportText: string;
  reportLink: string;
}

/** Short answers for the help page, one set per site language. Only what ships in 1.1.0. */
export const help: Record<Lang, HelpContent> = {
  en: {
    title: 'Help · Entropía',
    description: 'Short answers on how to use Entropía: folders, search, export, continuing a chat, backups and privacy.',
    h1: 'Help',
    lead: 'Short answers about Entropía. Open the panel with the E button on Claude, ChatGPT or Gemini.',
    back: 'Back to the home page',
    items: [
      { q: 'How do I create folders and save chats?', a: 'Press “New folder” and nest folders with “+”. To file the open chat, use the footer of the panel. You can also drag any chat from the site’s own list onto a folder.' },
      { q: 'How do I find a saved chat?', a: 'Type in the search box of the panel, or click the Entropía icon in the toolbar on any page. It searches the titles of your saved chats on all sites at once.' },
      { q: 'How do I export a chat?', a: 'Open the chat’s ⋯ menu and choose Export, then Markdown or PDF. You get the text and code of the conversation; attachments and images are not included.' },
      { q: 'How do I continue a chat in a new one?', a: 'Use the “Continue in a new chat” button. Pick the site (Claude, ChatGPT, Gemini, Copilot or Grok) and whether to take the whole chat or only the latest messages. Entropía opens a new chat and fills in the message box; you review it and press Send. The old chat stays as it is.' },
      { q: 'What does the long-chat light mean?', a: 'On Claude, a light next to the export buttons tells you how long the open chat has grown. Click it to measure. Gray: not measured yet. Green: short. Yellow: long (from about 100K tokens), consider starting a new chat soon. Red: very long (from about 200K tokens), start a new one.' },
      { q: 'How do I back up or import my folders?', a: 'In the panel’s ⋯ menu, choose the backup option to save your folders as a JSON file, and the import option to load that file on this or another computer. Do it before uninstalling the extension: removing it deletes its folders from that browser.' },
      { q: 'How do I use it on Gemini?', a: 'Pick “Use Entropía on Gemini” in the panel’s ⋯ menu on Claude or ChatGPT, or click the toolbar icon on a Gemini tab, and allow the site once.' },
      { q: 'I don’t use a feature. Can I turn it off?', a: 'Yes. Press “?” in the panel to open its help window, which has one switch per feature. Your folders and chats are not deleted.' },
      { q: 'Where is my data?', a: 'In your browser, on your device. Entropía has no servers, no accounts and no tracking. It reads a chat only when you ask: to export it, measure it or continue it elsewhere.' },
    ],
    reportTitle: 'Something is wrong?',
    reportText: 'Tell us what happened and on which site.',
    reportLink: 'Report a problem on GitHub',
  },
  es: {
    title: 'Ayuda · Entropía',
    description: 'Respuestas cortas sobre cómo usar Entropía: carpetas, búsqueda, exportar, seguir un chat, copias de seguridad y privacidad.',
    h1: 'Ayuda',
    lead: 'Respuestas cortas sobre Entropía. Abre el panel con el botón E en Claude, ChatGPT o Gemini.',
    back: 'Volver al inicio',
    items: [
      { q: '¿Cómo creo carpetas y guardo chats?', a: 'Pulsa “Nueva carpeta” y anida carpetas con “+”. Para guardar el chat abierto, usa el pie del panel. También puedes arrastrar cualquier chat de la lista del propio sitio a una carpeta.' },
      { q: '¿Cómo encuentro un chat guardado?', a: 'Escribe en el buscador del panel, o haz clic en el icono de Entropía de la barra del navegador en cualquier página. Busca en los títulos de tus chats guardados, de todos los sitios a la vez.' },
      { q: '¿Cómo exporto un chat?', a: 'Abre el menú ⋯ del chat y elige Exportar, luego Markdown o PDF. Obtienes el texto y el código de la conversación; no incluye archivos adjuntos ni imágenes.' },
      { q: '¿Cómo sigo un chat en uno nuevo?', a: 'Usa el botón “Seguir en un chat nuevo”. Elige el sitio (Claude, ChatGPT, Gemini, Copilot o Grok) y si llevas todo el chat o solo los últimos mensajes. Entropía abre un chat nuevo y rellena el cuadro de mensaje; tú lo revisas y pulsas Enviar. El chat anterior queda como estaba.' },
      { q: '¿Qué significa la luz de chat largo?', a: 'En Claude, una luz junto a los botones de exportar indica cuánto ha crecido el chat abierto. Haz clic para medirlo. Gris: sin medir. Verde: corto. Amarillo: largo (desde unos 100K tokens), conviene empezar un chat nuevo pronto. Rojo: muy largo (desde unos 200K tokens), empieza uno nuevo.' },
      { q: '¿Cómo hago una copia de mis carpetas o las importo?', a: 'En el menú ⋯ del panel, elige la opción de copia para guardar tus carpetas como archivo JSON, y la de importar para cargarlo en este u otro equipo. Hazlo antes de desinstalar la extensión: al quitarla se borran sus carpetas de ese navegador.' },
      { q: '¿Cómo la uso en Gemini?', a: 'Elige “Usar Entropía en Gemini” en el menú ⋯ del panel en Claude o ChatGPT, o haz clic en el icono de la barra en una pestaña de Gemini, y permite el sitio una vez.' },
      { q: 'No uso una función. ¿Puedo apagarla?', a: 'Sí. Pulsa “?” en el panel para abrir su ventana de ayuda, con un interruptor por función. Tus carpetas y chats no se borran.' },
      { q: '¿Dónde están mis datos?', a: 'En tu navegador, en tu equipo. Entropía no tiene servidores, ni cuentas, ni rastreo. Solo lee un chat cuando lo pides: para exportarlo, medirlo o seguirlo en otro sitio.' },
    ],
    reportTitle: '¿Algo falla?',
    reportText: 'Cuéntanos qué pasó y en qué sitio.',
    reportLink: 'Reportar un problema en GitHub',
  },
  'pt-br': {
    title: 'Ajuda · Entropía',
    description: 'Respostas curtas sobre como usar a Entropía: pastas, busca, exportar, continuar um chat, backup e privacidade.',
    h1: 'Ajuda',
    lead: 'Respostas curtas sobre a Entropía. Abra o painel com o botão E no Claude, ChatGPT ou Gemini.',
    back: 'Voltar ao início',
    items: [
      { q: 'Como crio pastas e guardo chats?', a: 'Clique em “Nova pasta” e aninhe pastas com “+”. Para guardar o chat aberto, use o rodapé do painel. Você também pode arrastar qualquer chat da lista do próprio site para uma pasta.' },
      { q: 'Como encontro um chat guardado?', a: 'Digite na busca do painel ou clique no ícone da Entropía na barra do navegador, em qualquer página. A busca olha os títulos dos seus chats guardados, de todos os sites ao mesmo tempo.' },
      { q: 'Como exporto um chat?', a: 'Abra o menu ⋯ do chat e escolha Exportar, depois Markdown ou PDF. Você recebe o texto e o código da conversa; anexos e imagens não estão incluídos.' },
      { q: 'Como continuo um chat em um novo?', a: 'Use o botão “Continuar em um novo chat”. Escolha o site (Claude, ChatGPT, Gemini, Copilot ou Grok) e se leva o chat inteiro ou só as últimas mensagens. A Entropía abre um chat novo e preenche a caixa de mensagem; você revisa e clica em Enviar. O chat antigo continua como estava.' },
      { q: 'O que significa a luz de chat longo?', a: 'No Claude, uma luz ao lado dos botões de exportar mostra o quanto o chat aberto cresceu. Clique para medir. Cinza: ainda não medido. Verde: curto. Amarelo: longo (a partir de cerca de 100K tokens), vale começar um chat novo em breve. Vermelho: muito longo (a partir de cerca de 200K tokens), comece um novo.' },
      { q: 'Como faço backup das pastas ou importo?', a: 'No menu ⋯ do painel, escolha a opção de backup para salvar suas pastas como arquivo JSON e a de importar para carregá-lo neste ou em outro computador. Faça isso antes de desinstalar a extensão: removê-la apaga as pastas daquele navegador.' },
      { q: 'Como uso no Gemini?', a: 'Escolha “Usar o Entropía no Gemini” no menu ⋯ do painel no Claude ou ChatGPT, ou clique no ícone da barra em uma aba do Gemini, e permita o site uma vez.' },
      { q: 'Não uso um recurso. Posso desligá-lo?', a: 'Pode. Clique em “?” no painel para abrir a janela de ajuda, com uma chave por recurso. Suas pastas e chats não são apagados.' },
      { q: 'Onde estão meus dados?', a: 'No seu navegador, no seu dispositivo. A Entropía não tem servidores, contas nem rastreamento. Ela só lê um chat quando você pede: para exportar, medir ou continuar em outro lugar.' },
    ],
    reportTitle: 'Algo não funciona?',
    reportText: 'Conte o que aconteceu e em qual site.',
    reportLink: 'Relatar um problema no GitHub',
  },
  ja: {
    title: 'ヘルプ · Entropía',
    description: 'Entropíaの使い方の短い答え：フォルダ、検索、エクスポート、新しいチャットで続ける、バックアップ、プライバシー。',
    h1: 'ヘルプ',
    lead: 'Entropíaについての短い答えです。Claude、ChatGPT、Geminiで「E」ボタンからパネルを開きます。',
    back: 'ホームに戻る',
    items: [
      { q: 'フォルダの作り方とチャットの保存方法は？', a: '「新しいフォルダ」を押し、「+」でフォルダを入れ子にできます。開いているチャットはパネルの下部から保存します。サイト自身の一覧からチャットをフォルダへドラッグすることもできます。' },
      { q: '保存したチャットはどう探しますか？', a: 'パネルの検索欄に入力するか、どのページでもツールバーのEntropíaアイコンをクリックします。すべてのサイトの保存済みチャットのタイトルをまとめて検索します。' },
      { q: 'チャットをエクスポートするには？', a: 'チャットの「⋯」メニューから「エクスポート」を選び、MarkdownかPDFを選びます。会話のテキストとコードが保存されます。添付ファイルと画像は含まれません。' },
      { q: '新しいチャットで続けるには？', a: '「新しいチャットで続ける」ボタンを使います。サイト（Claude、ChatGPT、Gemini、Copilot、Grok）と、チャット全体か最新のメッセージだけかを選びます。Entropíaが新しいチャットを開いて入力欄に文章を入れるので、内容を確認して送信します。元のチャットはそのまま残ります。' },
      { q: '長いチャットのライトの意味は？', a: 'Claudeでは、エクスポートボタンの横のライトが開いているチャットの長さを示します。クリックで測定します。グレー：未測定。緑：短い。黄：長い（約10万トークンから）、そろそろ新しいチャットを。赤：とても長い（約20万トークンから）、新しいチャットを始めてください。' },
      { q: 'フォルダのバックアップと読み込みは？', a: 'パネルの「⋯」メニューでバックアップを選ぶとフォルダがJSONファイルとして保存され、読み込みを選ぶとこのパソコンや別のパソコンで復元できます。拡張機能を削除すると、そのブラウザのフォルダは消えるので、先に行ってください。' },
      { q: 'Geminiで使うには？', a: 'ClaudeまたはChatGPTのパネルの「⋯」メニューで「GeminiでEntropíaを使う」を選ぶか、Geminiのタブでツールバーのアイコンをクリックし、サイトを一度だけ許可します。' },
      { q: '使わない機能はオフにできますか？', a: 'できます。パネルの「?」を押すとヘルプ画面が開き、機能ごとにスイッチがあります。フォルダとチャットは削除されません。' },
      { q: 'データはどこにありますか？', a: 'お使いのブラウザ、お使いの端末の中です。Entropíaにはサーバーもアカウントも追跡もありません。チャットを読むのは、エクスポート、測定、別の場所で続けるなど、あなたが操作したときだけです。' },
    ],
    reportTitle: '問題がありますか？',
    reportText: '何が起きたか、どのサイトかを教えてください。',
    reportLink: 'GitHubで問題を報告する',
  },
  de: {
    title: 'Hilfe · Entropía',
    description: 'Kurze Antworten zur Nutzung von Entropía: Ordner, Suche, Export, Chat in neuem Chat fortsetzen, Backup und Datenschutz.',
    h1: 'Hilfe',
    lead: 'Kurze Antworten zu Entropía. Öffne das Panel mit dem E-Button bei Claude, ChatGPT oder Gemini.',
    back: 'Zurück zur Startseite',
    items: [
      { q: 'Wie lege ich Ordner an und speichere Chats?', a: 'Klicke auf „Neuer Ordner“ und verschachtele Ordner mit „+“. Den geöffneten Chat legst du über die Fußzeile des Panels ab. Du kannst auch einen Chat aus der Liste der Seite selbst auf einen Ordner ziehen.' },
      { q: 'Wie finde ich einen gespeicherten Chat?', a: 'Tippe in das Suchfeld des Panels oder klicke auf einer beliebigen Seite auf das Entropía-Symbol in der Symbolleiste. Gesucht wird in den Titeln deiner gespeicherten Chats, auf allen Seiten gleichzeitig.' },
      { q: 'Wie exportiere ich einen Chat?', a: 'Öffne das ⋯-Menü des Chats und wähle Exportieren, dann Markdown oder PDF. Du erhältst Text und Code der Unterhaltung; Anhänge und Bilder sind nicht enthalten.' },
      { q: 'Wie setze ich einen Chat in einem neuen fort?', a: 'Nutze die Schaltfläche „In neuem Chat fortsetzen“. Wähle die Seite (Claude, ChatGPT, Gemini, Copilot oder Grok) und ob der ganze Chat oder nur die letzten Nachrichten mitgenommen werden. Entropía öffnet einen neuen Chat und füllt das Nachrichtenfeld; du prüfst es und sendest selbst. Der alte Chat bleibt unverändert.' },
      { q: 'Was bedeutet die Lang-Chat-Ampel?', a: 'Bei Claude zeigt ein Licht neben den Export-Schaltflächen, wie lang der geöffnete Chat geworden ist. Klicke zum Messen. Grau: noch nicht gemessen. Grün: kurz. Gelb: lang (ab etwa 100K Tokens), bald einen neuen Chat beginnen. Rot: sehr lang (ab etwa 200K Tokens), beginne einen neuen.' },
      { q: 'Wie sichere oder importiere ich meine Ordner?', a: 'Wähle im ⋯-Menü des Panels die Option „Ordner exportieren (JSON)“, um deine Ordner als Datei zu speichern, und „Ordner importieren (JSON)“, um sie auf diesem oder einem anderen Computer zu laden. Tu das vor dem Deinstallieren: Beim Entfernen der Erweiterung werden ihre Ordner in diesem Browser gelöscht.' },
      { q: 'Wie nutze ich es in Gemini?', a: 'Wähle im ⋯-Menü des Panels bei Claude oder ChatGPT „Entropía in Gemini nutzen“ oder klicke in einem Gemini-Tab auf das Symbol der Symbolleiste, und erlaube die Seite einmal.' },
      { q: 'Ich brauche eine Funktion nicht. Kann ich sie ausschalten?', a: 'Ja. Klicke im Panel auf „?“, um das Hilfefenster zu öffnen, mit einem Schalter pro Funktion. Deine Ordner und Chats werden nicht gelöscht.' },
      { q: 'Wo sind meine Daten?', a: 'In deinem Browser, auf deinem Gerät. Entropía hat keine Server, keine Konten und kein Tracking. Ein Chat wird nur gelesen, wenn du es willst: zum Exportieren, Messen oder Fortsetzen woanders.' },
    ],
    reportTitle: 'Etwas stimmt nicht?',
    reportText: 'Erzähl uns, was passiert ist und auf welcher Seite.',
    reportLink: 'Problem auf GitHub melden',
  },
};
