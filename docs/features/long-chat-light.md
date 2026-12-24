# Long-chat light

- **Jira:** KAN-33 (usage lights epic)
- **Version:** 0.7.2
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

It never reads the chat by itself: the full read happens only on a click,
because Anthropic's terms restrict automated access. Nothing is stored or sent
anywhere. Session and weekly usage are not included.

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
- **Data:** nothing is stored.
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
- The current branch is found from the platform's current leaf; if it is
  missing, the whole chat counts as the current branch.
- If the response has a message whose parent is missing, the reading says it
  may not hold the whole chat.
- ChatGPT has no selector yet, so its light is gray.

## Tests

`tests/long-chat.test.ts` covers the formula, the levels and the branch vs
whole-chat figures on the real chat structure. `e2e/long-chat.spec.ts` checks
the gray light, that nothing is requested before a click, and the two figures
after it. By hand: open a long
chat on claude.ai and compare the number with how long the chat feels.
