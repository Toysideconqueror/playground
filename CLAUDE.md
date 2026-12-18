# CLAUDE.md

Rules for any AI agent (Claude Code, `@claude` in GitHub) working in this repo.

## Project
Interactive Git playground: React 19 + TypeScript + Vite + Tailwind, tests with Vitest.
Everything runs in the browser; there is no backend. Design: `docs/superpowers/specs/`.

## Commands
- Install: `npm ci`
- Test: `npm test`
- Type-check + build: `npm run build`

Run both `npm test` and `npm run build` before you say a change is done.

## How work flows
1. Every change starts from a GitHub issue that states the goal and what "done" means.
2. Work on a branch named `<type>/<short-topic>` (for example `feat/rebase-visual`).
3. Open a pull request using the PR template. Fill in "What the AI did" and leave "What the human checked" for the reviewer.
4. Never push to `main`. A human approves and merges every PR.
5. Record a decision that changes architecture, tooling or process in `docs/decisions/` (one short file per decision).

## Code rules
- Keep the shell UI free of Git-specific types; Git logic lives in `src/tracks/git/`.
- Add or update tests next to the code you change (`__tests__/`).
- No new runtime dependency without saying why in the PR.
- No secrets, tokens or personal data in code, tests or logs.
