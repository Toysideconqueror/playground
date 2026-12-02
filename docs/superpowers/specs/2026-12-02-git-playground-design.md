# Interactive Git Playground (Coddy-style) — Design Specification

**Date:** 2026-12-02  
**Status:** Approved for Planning  
**Workspace:** `d:\FPTU\terms\term.05\git_practise`

---

## 1. Intent & Why

Learning Git commands is a common hurdle for students and junior developers because it is mostly self-taught yet essential in real software engineering workflows. This project builds an interactive web playground inspired by Coddy's learning experience with two intertwined goals:

1. **Practical Git Learning:** Give learners an instant, safe, visual environment to practice real-world Git workflows — understanding not only branches and the commit DAG, but also the 3-area lifecycle (*Working Directory → Staging Area → Commit Repository*).
2. **Technical Transparency:** Build the terminal and Git simulator cleanly on the client so the author can inspect and understand how a web terminal, command parser, virtual filesystem, and Git state machine actually work under the hood — without black-box external services or remote backend servers.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Zero-friction access:** No login, no signup, no onboarding wall. Visiting the domain lands directly in an interactive playground ready for commands.
- **Client-side by default, Serverless when necessary:** MVP executes 100% in the browser (0 backend API calls, 0 server cost, static deployment to Cloudflare Pages / Vercel).
- **Split-screen interactive workspace:** Left pane is a custom interactive Terminal; right pane displays the live **Working Tree / Staging** strip and **Commit DAG** visualization updating immediately after each command.
- **Sandbox + Starter Challenges (Mode 3):** Default free-play Git sandbox with a selector for 5 structured Vietnamese starter challenges that auto-validate repository state and persist completion in `localStorage`.
- **Lean 3-Area Git Engine (Level 2):** Virtual text files + Staging Area (Index) + Commit DAG, supporting everyday shell commands (`ls`, `touch`, `echo`, `cat`, `rm`, `clear`, `help`) and core Git commands (`init`, `status`, `add`, `restore`, `diff`, `commit`, `log`, `branch`, `checkout`, `switch`, `merge` with basic conflict detection/resolution, `rebase`, `reset`, `cherry-pick`).
- **Coddy-style Multi-Track Extensibility:** Cleanly separate the shared Playground Shell from pluggable `LearningTrack` modules so future tracks (JavaScript via Web Worker, Python via Pyodide/WASM, SQL via sql.js, or server-backed languages via Cloudflare Workers / Vercel Functions) can be plugged in without rewriting the shell.

### Non-Goals (Out of Scope for MVP)
- GitHub/remote operations (`git clone`, `git push`, `git pull`, `git fetch`, pull requests, `gh` CLI).
- User accounts, authentication, cloud sync, or database integration (Supabase deferred until post-MVP).
- Full POSIX shell emulation (pipes `|`, subshells, nested directories `cd`/`mkdir`, bash scripts) or obscure Git flags.
- Embedded rich code editor (file edits in MVP use `touch`, `echo "..." > file`, `echo "..." >> file`, `rm`).
- Additional programming language tracks in MVP (only architecture/interface support + Git track implemented now).

### Anti-Goals (Failure Modes to Avoid)
- **Slow initial load or command lag:** Heavy WASM/container boot delays or network round-trips for Git commands would defeat the instant-practice experience.
- **Hiding Git's internals:** Dropping dangling/orphaned commits after `git reset` or `git rebase` from the DAG would remove the biggest visual teaching moment of the app.
- **Hardcoded Git assumptions in shell UI:** Coupling the top bar, challenge runner, history stack, or persistence directly to Git types would block future Coddy-style language expansion.

---

## 3. Global Constraints

- **Platform & Runtime:** Static SPA built with Vite + React 19 + TypeScript (strict mode) + Tailwind CSS; deployable with zero custom headers (`COOP`/`COEP` not required) to Cloudflare Pages or Vercel free tier.
- **Zero Backend in MVP:** No external API calls, no authentication, no database required at runtime. Progress persists only in browser `localStorage` with graceful fallback when storage is unavailable.
- **Language & Copy Rules:**
  - Application UI, navigation, challenge prompts, hints, and help cheatsheet are in **Vietnamese**.
  - Terminal output messages use **authentic English Git CLI conventions** (e.g., `On branch main`, `nothing to commit, working tree clean`, `Fast-forward`, `CONFLICT (content): Merge conflict in <file>`) so learners build muscle memory for real workplace Git.
- **Deterministic Simulation:** Commit hashes and state transitions must be 100% deterministic pure functions of input state and commands (enabling reliable Undo/Redo, automated tests, and reproducible DAG layouts).

---

## 4. Approaches Considered

*(Server-hosted container / remote PTY via WebSocket was eliminated immediately as it violates Client-side by default, introduces latency, hosting costs, and sandbox security complexity.)*

| Approach | Summary | Trade-offs | Decision |
| :--- | :--- | :--- | :--- |
| **1. Custom Client-side Virtual Shell + Pure TypeScript Git State Machine** | Custom lightweight Terminal React component + pure TS command parser, virtual FS, immutable 3-zone Git engine (`HEAD` / `Index` / `Working Tree`), and SVG DAG visualizer. | Must implement each supported Git command explicitly (~12–15 core commands), no automatic support for rare Git flags. **Gains:** 100% readable code, full control over orphaned commits on DAG, instant Undo/Redo, smallest bundle (~100–200 KB gzip), 0 ms command latency, trivial static deploy on Cloudflare Pages/Vercel. | **Selected** |
| **2. `isomorphic-git` + Virtual FS (`memfs`/`LightningFS`) + `xterm.js`** | Real JS Git library over in-browser virtual FS with VS Code's `xterm.js` frontend and custom CLI wrapper. | Still requires writing a CLI parser; lacks built-in `rebase` and `cherry-pick`; hard to inspect/render dangling commits; heavier bundle with Node polyfills. | Rejected |
| **3. WebContainers (StackBlitz) + `xterm.js`** | In-browser Node/micro-OS via WebAssembly attached to `xterm.js`. | Multi-second boot time, requires `COOP`/`COEP` headers, third-party runtime/license lock-in, and still does not bundle a real `git` binary. | Rejected |

**Why Approach 1 was selected:** It best fulfills both user goals (practical Git visualization including `rebase`/`reset` dangling commits + clear, inspectable code for learning how web terminals work) while delivering the fastest load time and zero-cost static deployment on Cloudflare Pages / Vercel.

---

## 5. System Architecture

### 5.1 Multi-Track Plugin Architecture (Coddy-style Extensibility)

```text
┌────────────────────────────────────────────────────────────────────┐
│                       PlaygroundShell (Shared)                     │
│  TopBar │ ChallengeBanner │ Undo/Reset History │ LocalStorage Store│
└───────────────────────────────┬────────────────────────────────────┘
                                │ LearningTrack<TState> contract
          ┌─────────────────────┴─────────────────────┐
          ▼                                           ▼
┌──────────────────────┐                  ┌──────────────────────────┐
│  GitTrack (MVP)      │                  │ Future Tracks (Post-MVP) │
│ • Custom Terminal    │                  │ • JS (Web Worker)        │
│ • Virtual Shell      │                  │ • Python (Pyodide WASM)  │
│ • 3-Zone Git Engine  │                  │ • SQL (sql.js WASM)      │
│ • Working/Staging +  │                  │ • Java/C++ (Serverless)  │
│   SVG DAG Visualizer │                  │                          │
└──────────────────────┘                  └──────────────────────────┘
```

Every track conforms to `LearningTrack<TState>`:
- `id`, `name`, `description`, `runtimeLabel`
- `engine`: `createSandboxState()`, `execute(state, rawInput) -> { nextState, output, mutatesState }`, `getPrompt(state)`, `getCompletions(state, input)`
- `challenges`: ordered array of `ChallengeDefinition<TState>` with `createInitialState()` and `validate(state) -> ValidationResult`
- `Visualizer`: React component receiving `{ state, lastCommand }`

### 5.2 Git Engine Data Model (`src/tracks/git/types.ts`)

Git's authentic 3-tree model is represented with immutable plain objects:
- `workingDir: Record<string, string>` — current virtual file contents (flat root or clean relative paths; rejects `..`).
- `stagingArea: Record<string, string>` — Git Index snapshot of staged file contents.
  - **Untracked:** present in `workingDir`, absent from `stagingArea`.
  - **Unstaged change:** differs between `stagingArea` and `workingDir` (modified or deleted).
  - **Staged change:** differs between `HEAD.tree` and `stagingArea` (new, modified, or deleted).
- `commits: Record<string, GitCommit>` — append-only map of all commits ever created (`id`, `message`, `parents`, `tree`, `seq`), preserving unreachable/orphaned commits for DAG pedagogy.
- `commitOrder: string[]` — creation order for stable layout.
- `branches: Record<string, string>` — branch name to commit ID.
- `head`: `{ type: 'branch'; name: string } | { type: 'detached'; commitId: string }`.
- `mergeState`: `null | { incomingBranch: string; incomingCommitId: string; conflictedFiles: string[] }`.
- `initialized: boolean`, `nextSeq: number`.

### 5.3 Supported Commands (MVP)

**Virtual Shell:**
- `ls` — list files in `workingDir` alphabetically.
- `touch <file...>` — create empty file(s) if absent (no-op if present).
- `echo <text> [> file | >> file]` — print text or overwrite/append to a virtual file (supports quoted strings).
- `cat <file>` — display file contents.
- `rm <file...>` — remove file(s) from `workingDir`.
- `pwd` — print `/workspace/repo`.
- `clear` — clear terminal output buffer (does not mutate Git state).
- `help` — print concise command reference.

**Git Commands:**
- `git init` — initialize repository (creates `main` branch pointer when first commit is made, or reports reinitialized if already initialized).
- `git status` — display current branch / detached HEAD, merge conflict notice if any, staged changes, unstaged changes, and untracked files.
- `git add <file... | . | -A>` — stage files into `stagingArea` (and mark conflicted files resolved when staged).
- `git restore [--staged] <file...>` — restore `workingDir` from `stagingArea`, or unstage from `HEAD.tree` when `--staged` is given.
- `git diff [--staged]` — show line-level added (`+`) and removed (`-`) differences between `stagingArea` and `workingDir` (or `HEAD.tree` vs `stagingArea` with `--staged`).
- `git commit -m "<message>"` — commit `stagingArea` snapshot; creates merge commit with 2 parents when resolving an active merge; rejects empty commit or unresolved conflicts.
- `git log [--oneline]` — walk ancestor history from `HEAD` (newest first).
- `git branch [<name> | -d <name> | -D <name>]` — list branches (highlighting current), create branch at `HEAD`, or delete branch (prevent deleting current branch; `-d` warns if unmerged).
- `git checkout [-b] <target>` — switch to branch or detached commit hash/ref, or create + switch with `-b`; rejects if uncommitted changes would be overwritten or merge conflict is active.
- `git switch [-c] <branch>` — modern branch switch / create + switch (branches only).
- `git merge <branch>` — fast-forward if `HEAD` is ancestor of `<branch>`; otherwise 3-way merge using LCA:
  - Clean 3-way merge creates a 2-parent merge commit automatically.
  - Conflicting edits to the same file write conflict markers (`<<<<<<< HEAD` / `=======` / `>>>>>>> <branch>`) into `workingDir`, populate `mergeState`, and instruct the user to edit via `echo`, `git add`, and `git commit`.
- `git rebase <branch>` — replay commits reachable from current branch since LCA onto `<branch>`, generating new commit hashes, moving current branch pointer, and leaving old commits orphaned (faded) on the DAG. Rejects dirty working tree/staging or conflicting replay with a clear message.
- `git reset [--soft | --mixed | --hard] <target>` — default `--mixed`; moves current branch pointer (or detached HEAD) to `<target>` (supporting `HEAD~N`, `HEAD^`, branch, hash prefix), updating `stagingArea` (`--mixed`/`--hard`) and `workingDir` (`--hard`) while keeping old commits visible as orphaned on the DAG.
- `git cherry-pick <commit>` — compute 3-way application of `<commit>` relative to its first parent onto `HEAD` and create a new commit.

### 5.4 UI Layout & Visualizer

```text
┌──────────────────────────────────────────────────────────────────────┐
│ [Track: Git ▾]  [Sandbox | 5 Bài tập ▾]     [↶ Undo] [↺ Reset] [?]   │
├─────────────────────────────────┬────────────────────────────────────┤
│ 📋 Nhiệm vụ (Challenge mode)    │  Working Tree & Staging (compact)  │
│ Mục tiêu + Checklist tiến độ    │  Untracked / Modified / Staged / ! │
├─────────────────────────────────┼────────────────────────────────────┤
│ Terminal (Left Pane)            │         Commit DAG (SVG)           │
│ • Prompt: ~/repo (main) $       │  • Lane-colored branches           │
│ • ↑/↓ history, Tab autocomplete │  • Glowing HEAD badge              │
│ • Colorized Git output          │  • Dashed/faded orphaned commits   │
│ • Ctrl+L clear                  │  • Click commit to inspect tree    │
└─────────────────────────────────┴────────────────────────────────────┘
```

### 5.5 Five MVP Starter Challenges (Vietnamese)

1. **`first-commit` — Vòng đời Commit đầu tiên:** Initialized repo with root commit (`README.md`). Task: create `hello.txt`, stage with `git add`, commit with `git commit -m "..."`.
2. **`branch-and-commit` — Tách nhánh làm tính năng:** `main` has 2 commits. Task: create branch `feature`, switch to it, and make at least 1 new commit on `feature` without advancing `main`.
3. **`merge-feature` — Ghép nhánh về main (Merge):** `main` and `feature` have diverged cleanly. Task: switch to `main` and merge `feature` so `main` has a merge commit with both tips as parents.
4. **`rebase-linear` — Làm phẳng lịch sử với Rebase:** `main` (`c1 → c2 → c3`) and `feature` (`c1 → c2 → f1`). Task: rebase `feature` onto `main` so `main`'s tip is a direct ancestor of `feature` and `feature` sits ahead cleanly in a linear chain.
5. **`reset-time-travel` — Quay ngược thời gian với Reset:** `main` has 3 commits (`c1 → c2 → c3`). Task: use `git reset` to move `main` back to `c2` (observing `c3` become orphaned on the DAG and file state in Working/Staging).

---

## 6. Deployment & DevOps

- **Build command:** `npm run build` → outputs static `dist/`.
- **Primary targets:** Cloudflare Pages (preferred: unlimited free bandwidth, fast VN edge) or Vercel Hobby (free static deploy).
- **Future Serverless Hook:** When a future track needs server-side execution, add Cloudflare Pages Functions (`functions/api/*`) or Vercel Serverless Functions (`api/*`) implementing an async runner adapter without modifying `PlaygroundShell`.

---

## 7. Decisions Left to the Builder

- Exact color palette shades, spacing tokens, icon library (e.g., `lucide-react`), and SVG Bézier curve radii within the dark developer-playground theme.
- Exact internal layout heuristic for multi-branch DAG lane assignment as long as `main` stays on lane 0, parent-child edges never break, merge commits link both parents cleanly, and orphaned commits remain visible and clearly distinguished.
- Testing runner setup (`Vitest` + `@testing-library/react` + `jsdom` recommended for Vite/TS).
