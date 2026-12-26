# Contributing to JDG Studio

Start with the [local mock demo](README.md#run-jdg-locally). Use a test account because mock and live runs share local design history. Keep credentials, database dumps, model weights and generated outputs out of commits.

## Start a change

Use one branch per change. Choose the instructions for your repository below.

### Direct collaborators
The example below assumes you have push access and a clean working tree. If you have local edits, commit them on their own branch or stash them before switching.

```sh
git status
git fetch origin
git switch -c feat/gallery-filter origin/dev
```

### Fork contributors

Add the original repository as a remote once.

```sh
git remote add upstream https://github.com/Irfan140/jdg-studio.git
git fetch upstream
git switch -c feat/gallery-filter upstream/dev
```

In both cases, push to your own `origin`. Open the PR against **Irfan140/jdg-studio → dev**.

## Test your change

Run each command from the directory shown. Install dependencies using the linked component guide first.

| Component | Local check |
| --- | --- |
| [Web](application/frontend/README.md) | `bun run lint && bun run build` |
| [Mobile](application/mobile/README.md) | `bun run check && EXPO_PUBLIC_API_URL=https://api.example.test bunx expo export --platform all` |
| [Backend](application/backend/README.md) | `bun run db:generate && bun run check` |
| [Inference](application/inference/README.md) | `uv pip install -r pyproject.toml --extra deploy && .venv/bin/python -m unittest discover -s tests -v` |
| [Training](training/README.md) | `python -m unittest discover -s tests` in the training environment, then `python train.py --check` when data is available |
| Repository root | `node --check scripts/dev.mjs` for launcher changes |

- For shared prompt or gallery changes, test both clients. Start signed out, select a gallery design, sign in and verify the prompt and seed. Include seed zero.
- For API changes, check that a second test account cannot access the first account’s designs. Keep Prisma migrations and schema edits together.
- For inference changes, check the Express client and both generators. Label mock outputs clearly. Live generation costs credits.
- Keep research changes in `training/`. Preserve the historical snapshot in `report/code/` unless intentionally refreshing it.

## Submit a pull request

Review the diff, stage the intended files and check the staged changes. This example stages tracked frontend edits interactively. Add new files by their exact paths.

```sh
git diff
git add -p -- application/frontend/src
git diff --cached --check
git diff --cached
git commit -m "feat: filter gallery designs by style"
git push -u origin HEAD
```

Describe the change, how to reproduce it and which checks passed or were skipped. Include screenshots for visible changes. Remove sensitive information first.

If the PR falls behind `dev`, merge the latest target into your feature branch. Fork contributors should substitute `upstream` for `origin` in the first two commands.

```sh
git fetch origin
git merge origin/dev
# Resolve conflicts and rerun checks before pushing.
git push
```

Resolve any conflicts and repeat the affected checks before pushing. Further pushes to the same branch update the existing PR.

## Review and release

Review **Files changed** before running a teammate’s code or authorizing a fork preview. To test a PR locally with GitHub CLI, start with a clean working tree and replace 123 with the PR number.

```sh
gh pr checkout 123 --repo Irfan140/jdg-studio --detach
git status
```

Run the relevant checks above using test settings. Return to your previous branch with `git switch -`.

Both protected branches require **Frontend lint and build**, **Backend checks and tests**, **Inference mock tests** and **Mobile checks and export**. Resolve review conversations before merging.

1. **Feature branch → dev** — Review the preview and test results, then use **Squash and merge**.
2. **dev → main** — Review the full release diff, wait for checks again and use **Create a merge commit**. Keep the shared `dev` branch.
3. Check the [deployment and monitoring notes](README.md#production-architecture). Expo builds and Modal deployments run separately.
