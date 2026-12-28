# Branches and testing in two stages

`main` is what goes to the Chrome Web Store, so nothing lands there until it
has been tried in a real browser. Work is tested in two stages.

1. **Stage 1, automatic.** Every change is a pull request into `develop`.
   CI (types, unit tests, build, end-to-end tests on local copies of the sites)
   must be green before it is merged there. Stacked pull requests are merged
   in order, each one retargeted to `develop` after the one below it.
2. **Stage 2, by hand.** When `develop` holds what should ship, a release
   branch `release/x.y.z` is cut from it. Only fixes go into that branch, so
   `develop` can keep collecting work for the next version in parallel. One
   zip is built from the release branch (`npm run zip`) and tried in the real
   Chrome on the real sites. Only if it works, the release branch is merged
   into `main` with a merge commit, when the owner says so, and the Web Store
   upload is made from `main`. Every fix made on the release branch is merged
   back into `develop`.

Rules:

- Do not merge into `main` anything that has not passed stage 2.
- If stage 2 finds a problem, fix it with a pull request into the release
  branch, merge the fix back into `develop` and build a new zip; do not patch
  `main`.
- Hot fixes for the published version are the one exception: a pull request
  straight into `main`, then `main` is merged back into `develop` (and into any open release branch).
- Each release still ships its zip in the project files and bumps the version
  in `package.json`.

## Commits, branches and merging

A clean history is part of the flow, because the repository is public.

- **Branch names** say the change: `feat/migrate-chat`, `fix/chatgpt-light`,
  `docs/releasing`. Not session or tool names.
- **Commit messages** are [Conventional Commits](https://www.conventionalcommits.org/)
  (`feat:`, `fix:`, `docs:`, `test:`, `ci:`, `chore:`). They say what changed
  and why. They carry no link to the conversation where the change was asked
  for (no `Claude-Session:` line) and the same goes for pull request
  descriptions, which must explain the reason for the change by themselves.
- **One logical change per commit.** A commit does one thing and the tests and
  docs that belong to it go with it. Do not leave "fix typo" or "address
  review" commits behind: fold them into the commit they correct before the
  pull request is merged (only on your own unmerged branch).
- **Every commit names its ticket** in the footer, so the history can be
  traced: `Refs: KAN-39` for the project's own work (Jira), or `Refs: #123`
  (or `Fixes: #123`) for work that comes from a GitHub issue, which is the only
  tracker outside contributors can see. A change with no ticket (for example
  a typo) may omit it.

  ```
  feat(migrate): add Gemini as a destination

  Open gemini.google.com in a new tab and fill the message box with the
  chosen part of the chat, retrying while the page reloads.

  Refs: KAN-39
  ```
- **Into `develop`: merge commit, never squash.** The history of every
  pull request is kept, so each commit must stand on its own (see below).
  Stacked pull requests are retargeted to `develop` after the one below them
  is merged.
- **From the release branch into `main`: merge commit, never squash.** Squashing would
  make `main` and `develop` diverge (the same changes with different commits)
  and every release would show phantom differences.
- **Merged branches are not deleted automatically** (the repository setting
  "Automatically delete head branches" is off), so `develop` survives the
  release and does not need to be created again. Stale work branches are
  cleaned up in bulk: delete only those whose pull request is merged and that
  have no later commits (`git push origin --delete <branch> ...`).
- **Published history is not rewritten**: no force-push and no rebase of a
  branch that others may have.
