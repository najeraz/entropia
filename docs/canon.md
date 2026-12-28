# Canon

Rules the AI follows in every session. They apply to the maintainers' work with
AI assistants; the contribution flow itself is in
[CONTRIBUTING.md](https://github.com/najeraz/entropia/blob/main/CONTRIBUTING.md),
[branching.md](branching.md) and [releasing.md](releasing.md).

Adapted from the Symbiotic Intelligence framework, v0.1.0, without its prompt
trailers or document versioning.

This repository is public: never put private material in it (conversation
links, prompts, secrets, hosting or account details).

## Files and language

- Code, comments, identifiers, tests, scripts, commits, pull requests and docs
  are in English. Only user interface strings are in Spanish and English, in
  `public/_locales`.
- One document per feature under `docs/features/`, using `_template.md`.
- Before editing a document, read what it says it is for. If the change
  contradicts it, stop and ask the owner.

## Commits

- Conventional Commits, one logical change per commit, descriptive: say what
  changed and why. No "wip" or "fix again" commits.
- End each commit with `Refs: KAN-n` (Jira), `Refs: #n` (GitHub issue) or
  `Refs: none` when there is no ticket.
- Never include a conversation or session link in a commit, pull request,
  comment or file.
- Tidy your own branch before its pull request is opened for review.
- Never rewrite published history or force-push `main` or `develop` unless the
  owner asks.

## Branches and pull requests

- Name branches after the change: `feat/…`, `fix/…`, `docs/…`.
- Pull requests target `develop` and are merged with a merge commit, never
  squashed. Release branches and `main` follow [branching.md](branching.md).
- A pull request description explains the reason for the change so that it
  makes sense to anyone reading the public repository.

## Hooks

Once per clone, enable the commit-message check:

```sh
git config core.hooksPath .githooks
```

Never skip the hooks unless the owner asks.

## Save tokens

Do each task with the fewest tokens that give a good result.

- Read only what is necessary. Do not research again what is already settled.
- If there are several options or it is design work, describe them briefly
  first and build only the one the owner picks.
- Review the work once, properly, before delivering it. Group small changes.
- Keep answers short, with a single recommendation. Ask only when blocked.
