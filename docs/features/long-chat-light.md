# Long-chat light

- **Jira:** KAN-33 (usage lights epic)
- **Version:** 0.7.0
- **Status:** In progress (Claude only; needs a check on a real claude.ai chat)

## What it does

A small light in the panel footer shows how big the open chat is, so you can
start a new one before it gets expensive. Green is short, yellow is getting
long, red is very long. It turns gray when the size cannot be read.

It reads only the text the page already shows. It makes no request to the
site and sends nothing anywhere. Session and weekly usage are not included.

## How to use it

1. Open a chat on claude.ai and open the Entropía panel.
2. Look at the light above the folder picker.

## How it works

- **Key files:** `src/lib/long-chat.ts` (estimate and levels),
  `src/lib/platforms/claude.ts` (`messageSelector`), `src/ui/App.tsx`
  (`LongChatLight`, re-reads every 3 seconds).
- **Formula:** tokens = characters of all messages / 3.5. Yellow from 100K,
  red from 200K. The 3.5 is a middle value (about 4 in English, less in
  Spanish and code). The thresholds are our own choice, because every message
  resends the whole history and Claude summarizes old messages near the limit.
  Expect an error of 30-40%. See [long-chat-formula-watch.md](long-chat-formula-watch.md)
  for the official facts it rests on.
- **Data:** nothing is stored.
- **Strings:** `longChatShort`, `longChatMedium`, `longChatLong`,
  `longChatUnknown` (es and en).

## Rules and edge cases

- Messages are found with `[data-testid="user-message"], .font-claude-response,
  .font-claude-message`. These are claude.ai's own markup, not a documented
  API: if they change, no message is found and the light is gray.
- Messages the page has not loaded are not counted, and images and attached
  files are not counted. The estimate can be low.
- ChatGPT has no selector yet, so its light is gray.

## Tests

`tests/long-chat.test.ts` covers the formula and levels. By hand: open a long
chat on claude.ai and compare the number with how long the chat feels.
