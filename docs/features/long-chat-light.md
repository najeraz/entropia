# Long-chat light

- **Jira:** KAN-33 (usage lights epic)
- **Version:** 0.8.7
- **Status:** In progress (Claude only; needs a check on a real claude.ai chat)

## What it does

A small light in the panel footer shows how big the open chat is, so you can
start a new one before it gets expensive.

- **Gray, "unknown"**: the page only holds the messages Claude has loaded, so
  until the whole chat is read the size is not known. The light is never green
  at this point.
- **Yellow or red without a click**: if the messages already on the page pass
  the threshold, that colour is true (what is visible is a minimum).
- **Click the light** to read the whole chat once, the same way export does.
  Then it shows two figures, the current branch and the whole chat, for example
  "~2.5K tokens in this branch, ~17K in the whole chat (245 messages)". The
  colour comes from the current branch, which is what Claude most likely has in
  context (inferred, not confirmed in Anthropic's documentation).

- **After a read, it grows by itself.** New questions and replies that appear
  on the page are added to the figure, with no new request. A chat watched from
  its very first message (opened from a blank page) is counted from the start
  without a click. The last figure of each chat is kept in local storage
  (numbers and hashes only, no text) so a reload does not lose it; it is
  checked against the page and marked "may be out of date" until it lines up.

It never reads the chat by itself: the full read happens only on a click,
because Anthropic's terms restrict automated access. Nothing is stored or sent
anywhere. Session and weekly usage are not included.

## Where it shows

Only on Claude. On ChatGPT the panel has no light at all (there is nothing to
measure yet); it returns when ChatGPT gets its own measurement. The migrate
button works the same without it.

## What is shown

Only the light and one word (Measure, Short, Long, Very long). The tooltip says
what it means and, when gray, that a click measures it. The figures (tokens,
messages) show only in the debugging build (`VITE_ENTROPIA_DEBUG=1`) and in the
button's `data-detail` attribute, which the tests read. The button next to it
(see [migrate-chat.md](migrate-chat.md)) changes emphasis with the colour.

## How to use it

1. Open a chat on claude.ai and open the Entropía panel.
2. Look at the light above the folder picker. If it is gray, click it.

## How it works

- **Key files:** `src/lib/long-chat.ts` (estimate and levels),
  `src/lib/conversation.ts` (`Conversation.size`: chars and messages for the
  whole chat and for the current branch), `src/lib/platforms/claude.ts`
  (`messageSelector`), `src/ui/App.tsx` (`LongChatLight`).
- **Formula:** tokens = characters of all messages / 3.5. Yellow from 100K,
  red from 200K. The 3.5 is a middle value (about 4 in English, less in
  Spanish and code). The thresholds are our own choice, because every message
  resends the whole history and Claude summarizes old messages near the limit.
  Expect an error of 30-40%. See [long-chat-formula-watch.md](long-chat-formula-watch.md)
  for the official facts it rests on.
- **Data:** per chat, the last figure: characters, message counts and hashes
  of the last messages (`local:longChat`, at most 100 chats). No chat text.
- **Growing:** `src/lib/long-chat-live.ts`. claude.ai pages have no message
  ids, so a message is recognised by the hash of its first and last 40 letters
  and digits (markdown and punctuation ignored). The last 8 messages read are
  aligned with the messages on the page and only what comes after the last one
  recognised is added. Messages the site loads or drops while scrolling are
  never counted twice; a reply is added once it stops changing (and is not
  flagged `data-is-streaming="true"`); scrolled up with no known message on
  the page, the figure is kept as it is.
- **Strings:** the `longChat*` keys (es and en).

## Rules and edge cases

- Messages are found with `[data-testid="user-message"], .font-claude-response,
  .font-claude-message`. These are claude.ai's own markup, not a documented
  API: if they change, no message is found and the light is gray.
- Claude removes messages that are off screen from the page, so the count of
  the page alone goes up and down while scrolling: it is only a minimum. The
  highest estimate seen for the chat is kept, so the light does not flicker
  from yellow back to gray; it resets when the chat changes.
- Images and attached files are not counted, so the estimate can be low.
- **Baseline from the page.** The page and the API describe messages
  differently (attachment names, tool summaries, a reply after a reply, two
  user messages in a row, another branch on screen). So right after a click,
  whatever the page shows once it is calm (nothing streaming, two polls) is
  taken as already counted, whether or not it matches the API text, and only
  messages that appear below it are added.
- **A change needs positive evidence**: the user message right after a message
  already read is a different one (an edit). Anything else that does not line
  up (different replies, other rendering, nothing recognisable on the page)
  keeps the figure and its colour. A retry is not noticed. After an edit the
  light goes back to "unknown" and asks for a click.
- If the page shows a message that belongs to the chat but not to Claude's
  current branch, the light says so: the branch figure is for Claude's current
  branch, not for what is on screen.
- Debug build (`VITE_ENTROPIA_DEBUG=1 npm run zip`): the light also prints which
  check ran, with positions and lengths only, no chat text.
- `[data-testid="user-message"]` and `.font-claude-response` are also used by
  other open userscripts; `data-is-streaming` is not confirmed, so a reply
  also has to keep the same length for two polls (6 seconds) before it counts.
- The current branch is found from the platform's current leaf; if it is
  missing, the whole chat counts as the current branch.
- If the response has a message whose parent is missing, the reading says it
  may not hold the whole chat.
- ChatGPT has no selector yet, so its light is gray.

## Tests

`tests/long-chat.test.ts` covers the formula, the levels and the branch vs
whole-chat figures on the real chat structure. `e2e/long-chat.spec.ts` checks
the gray light, that nothing is requested before a click, the two figures
after it, growth with rendered markdown, streaming, scrolling that loads and
drops messages, an edit, a reload and a chat counted from its first message. By hand: open a long
chat on claude.ai and compare the number with how long the chat feels.
