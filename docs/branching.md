# Branches and testing in two stages

`main` is what goes to the Chrome Web Store, so nothing lands there until it
has been tried in a real browser. Work is tested in two stages.

1. **Stage 1, automatic.** Every change is a pull request into `develop`.
   CI (types, unit tests, build, end-to-end tests on local copies of the sites)
   must be green before it is merged there. Stacked pull requests are merged
   in order, each one retargeted to `develop` after the one below it.
2. **Stage 2, by hand.** When `develop` holds what should be tried, one zip is
   built from it (`npm run zip`; CI also attaches it to the run of the push to
   `develop` as the `entropia-chrome-zip` artifact) and tried in the real
   Chrome on the real sites. Only if it works, `develop` is merged into `main`
   with a pull request, and the Web Store upload is made from `main`.

Rules:

- Do not merge into `main` anything that has not passed stage 2.
- If stage 2 finds a problem, fix it with a new pull request into `develop` and
  build a new zip; do not patch `main`.
- Hot fixes for the published version are the one exception: a pull request
  straight into `main`, then `main` is merged back into `develop`.
- Each release still ships its zip in the project files and bumps the version
  in `package.json`.
