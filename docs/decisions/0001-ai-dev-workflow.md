# 0001. AI-assisted development workflow

- Date: 2026-12-18
- Status: Proposed

## Context
AI agents write a growing share of the code. Their work needs approval by a person, a lasting record, and a review trail that anyone can read later. The setup should use tools most developers already know so teammates can join easily.

## Decision
- GitHub is the record: issues for work, pull requests for every change, reviews and Actions logs as the trail.
- `main` only changes through a reviewed pull request with green CI.
- Claude Code is the main agent. In GitHub it runs through `anthropics/claude-code-action` (`@claude` mentions and an automatic review on each PR), authenticated with a Claude subscription token stored as the `CLAUDE_CODE_OAUTH_TOKEN` secret.
- `CLAUDE.md` holds the rules every agent follows.
- Chat tools (Slack or Discord) only receive notifications; they are not the record.

## Alternatives considered
- YC's QM harness: strong multi-agent and approval features, but needs its own cloud account, Postgres and pay-per-token API keys, and is still experimental. Revisit later as a pilot.
- GitHub Copilot (Student plan): free, useful for teammates in the editor; can run alongside this setup.

## Consequences
- Every AI change is visible and reviewable in pull requests.
- The review and `@claude` jobs use GitHub Actions minutes and the token owner's Claude usage.
