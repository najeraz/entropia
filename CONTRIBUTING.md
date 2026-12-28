# Contributing to Entropía

Thank you for your interest. Entropía is open source (GPL-3.0).

## What is accepted today

At this stage the project does not accept code from outside contributors.
Issues are welcome: bug reports, feature ideas and questions. Open one on
GitHub and say what you expected and what happened. If this changes, a
contributor license agreement will be asked for before a first pull request is
merged, and this file will say so.

## Conventions

These apply to the maintainers now and to contributions if they open up.
The full flow is in [docs/branching.md](docs/branching.md) and
[docs/releasing.md](docs/releasing.md).

- **Branches:** pull requests target `develop`, never `main`. Name branches
  after the change: `feat/migrate-chat`, `fix/chatgpt-light`.
- **Commits:** [Conventional Commits](https://www.conventionalcommits.org/),
  one logical change per commit, with the tests and docs that belong to it.
- **Tickets:** every commit ends with a `Refs:` footer. The maintainers use
  Jira (`Refs: KAN-39`); a change that starts from a GitHub issue uses the
  issue number (`Refs: #123` or `Fixes: #123`).
- **Merging:** pull requests are merged with a merge commit, not squashed, so
  the commit history stays. That is why each commit must be descriptive.
- **Checks:** `npm run compile`, `npm test` and `npm run e2e` pass before a
  pull request is opened; CI runs them again.
- **Language:** code, comments, commits and documentation are in English.
  Only user interface strings are in Spanish and English, in
  `public/_locales`.
- **Hooks:** run `git config core.hooksPath .githooks` once per clone. The
  `commit-msg` hook checks the Conventional Commit subject, the `Refs:` footer
  and that no conversation link slipped in.
- **AI assistants:** [CLAUDE.md](CLAUDE.md) loads [docs/canon.md](docs/canon.md),
  the rules an AI follows in every session.
