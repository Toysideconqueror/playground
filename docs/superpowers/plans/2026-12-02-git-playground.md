# Interactive Git Playground Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a zero-login, 100% client-side interactive Git playground (Coddy-style split workspace: Terminal on left, 3-zone Working/Staging strip + SVG Commit DAG on right, Sandbox + 5 Vietnamese challenges) architected around pluggable `LearningTrack` modules for future language expansion.

**Architecture:** A track-agnostic `PlaygroundShell` (top bar, mode/challenge selector, generic immutable undo history, `localStorage` persistence) consumes a `LearningTrack<TState>` contract. The MVP implements `gitTrack`, composed of a pure TypeScript shell parser, virtual filesystem, immutable 3-tree Git state machine (`HEAD` / `stagingArea` / `workingDir` + append-only `commits` map preserving orphaned nodes), a pure DAG layout engine, and React UI components styled with Tailwind CSS on Vite.

**Tech Stack:** Vite, React 19, TypeScript (strict), Tailwind CSS v4, `lucide-react`, Vitest, `@testing-library/react`, `@testing-library/user-event`, `jsdom`.

**Spec:** `docs/superpowers/specs/2026-12-02-git-playground-design.md`

---

## Global Constraints

- **Platform & Runtime:** Static SPA built with Vite + React 19 + TypeScript (strict mode) + Tailwind CSS; deployable with zero custom headers (`COOP`/`COEP` not required) to Cloudflare Pages or Vercel free tier (`npm run build` outputs static `dist/`).
- **Zero Backend in MVP:** No external API calls, no authentication, no database required at runtime. Progress persists only in browser `localStorage` with graceful fallback when storage is unavailable.
- **Language & Copy Rules:** Application UI, navigation, challenge prompts, hints, and help cheatsheet are in **Vietnamese**; terminal output messages use **authentic English Git CLI conventions** (`On branch main`, `nothing to commit, working tree clean`, `Fast-forward`, `CONFLICT (content): Merge conflict in <file>`).
- **Deterministic Simulation:** Commit hashes and state transitions must be 100% deterministic pure functions of input state and commands.
- **No Hardcoded Git Coupling in Shell:** `src/core/*` and `src/components/*` (except `src/tracks/git/*`) must never import from `src/tracks/git/*`; all track interaction flows through `LearningTrack<TState>`.

---

## Review Focus

1. **Malformed shell syntax (unclosed quotes, dangling `>` / `>>`, empty/whitespace input):** `parseCommand` and shell execution must return a clear terminal error line with non-zero `exitCode` (or silent no-op for blank lines) and never throw or mutate state. *(Pinned in Task 2: `src/tracks/git/__tests__/parser.test.ts`)*
2. **Virtual path traversal and normalization (`../secret`, `/etc/passwd`, `./README.md`):** Leading `./` normalizes to `README.md`; any path containing `..` or starting with `/` must be rejected with an error without touching `workingDir`. *(Pinned in Task 2: `src/tracks/git/__tests__/shell.test.ts`)*
3. **Branch switch or rebase blocked by dirty/conflicted working tree:** Running `git checkout`/`git switch` when a modified file differs from target tree, or running `git switch`/`git rebase` while `mergeState` has unresolved conflicts, must abort with an authentic Git error and zero mutation. *(Pinned in Task 4: `src/tracks/git/__tests__/branchCommands.test.ts` and Task 5: `src/tracks/git/__tests__/historyCommands.test.ts`)*
4. **Detached HEAD commits and out-of-bounds revisions (`HEAD~99`, unknown ref):** Committing in detached HEAD advances only `head.commitId` (no branch moves); invalid or out-of-range refs return an authentic Git revision error and leave state unchanged. *(Pinned in Task 3: `src/tracks/git/__tests__/basicCommands.test.ts` and Task 5: `src/tracks/git/__tests__/historyCommands.test.ts`)*
5. **Blocked or corrupted `localStorage`:** If `localStorage.getItem`/`setItem` throws (e.g., private browsing) or contains invalid JSON, `storage.ts` must gracefully return `[]` / no-op without throwing. *(Pinned in Task 1: `src/core/__tests__/storage.test.ts`)*

---

## File Structure

| Path | Responsibility |
| :--- | :--- |
| `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `src/index.css`, `src/main.tsx`, `.gitignore` | Vite + React + TypeScript + Tailwind v4 + Vitest project scaffolding |
| `src/core/types.ts` | Track-agnostic contracts (`LearningTrack`, `TrackEngine`, `ChallengeDefinition`, `ExecutionOutput`, `TerminalLine`, `ValidationResult`) |
| `src/core/history.ts` | Generic immutable undo/reset history stack (`HistoryState<T>`) |
| `src/core/storage.ts` | Fault-tolerant `localStorage` challenge progress helpers |
| `src/core/registry.ts` | Pluggable track registry (`registerTrack`, `getTrack`, `listTracks`) |
| `src/tracks/git/types.ts` | Git 3-tree state model (`GitState`, `GitCommit`, `HeadRef`, `MergeConflictState`, `WorkingStatus`) |
| `src/tracks/git/parser.ts` | Quote- and redirect-aware shell command tokenizer |
| `src/tracks/git/shell.ts` | Virtual filesystem path normalization and shell commands (`ls`, `touch`, `echo`, `cat`, `rm`, `pwd`, `clear`, `help`) |
| `src/tracks/git/refs.ts` | Deterministic hashing, revision resolution (`HEAD~N`, `HEAD^`, prefix), LCA, reachability, 3-tree status computation, initial repo factories |
| `src/tracks/git/basicCommands.ts` | `git init`, `status`, `add`, `restore`, `diff`, `commit`, `log` |
| `src/tracks/git/branchCommands.ts` | `git branch`, `checkout`, `switch`, `merge` (fast-forward, 3-way clean, 3-way conflict) |
| `src/tracks/git/historyCommands.ts` | `git rebase`, `reset` (`--soft`/`--mixed`/`--hard`), `cherry-pick` |
| `src/tracks/git/engine.ts` | `gitEngine: TrackEngine<GitState>` (unified command dispatcher, prompt builder, `Tab` completions) |
| `src/tracks/git/dagLayout.ts` | Pure lane-assignment and coordinate calculator for SVG DAG (including orphaned commits) |
| `src/tracks/git/challenges.ts` | 5 Vietnamese MVP challenges with deterministic setups and live checklist validators |
| `src/tracks/git/GitVisualizer.tsx` | Right-pane Working/Staging file strip (click-to-preview) + interactive SVG Commit DAG canvas (click-to-inspect commit) |
| `src/tracks/git/index.ts` | Assembles and exports `gitTrack: LearningTrack<GitState>` |
| `src/components/Terminal.tsx` | Custom client-side Terminal UI (`↑`/`↓` history, `Tab` completion, `Ctrl+L` clear, colorized output) |
| `src/components/TopBar.tsx` | Header with Track selector, Sandbox/Challenge dropdown, Undo, Reset, Help trigger |
| `src/components/ChallengeBanner.tsx` | Vietnamese challenge instructions, live checklist, collapsible hint, next-challenge action |
| `src/components/HelpModal.tsx` | Vietnamese command cheatsheet modal |
| `src/components/PlaygroundShell.tsx` | Track-agnostic split-screen shell integrating terminal, visualizer, history, challenges, and storage |
| `src/App.tsx` | Registers `gitTrack` and mounts `PlaygroundShell` |

---

### Task 1: Project Scaffolding & Track-Agnostic Core (`src/core/*`)

**Files:**
- Create: `.gitignore`, `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `index.html`, `src/index.css`, `src/main.tsx`
- Create: `src/core/types.ts`, `src/core/history.ts`, `src/core/storage.ts`, `src/core/registry.ts`
- Test: `src/core/__tests__/history.test.ts`, `src/core/__tests__/storage.test.ts`, `src/core/__tests__/registry.test.ts`

**Interfaces:**
- Consumes: none (root task)
- Produces:
  - `src/core/types.ts`:
    - `export type TrackId = string;`
    - `export type TrackMode = 'sandbox' | 'challenge';`
    - `export type TerminalLineKind = 'stdout' | 'stderr' | 'info' | 'command' | 'success' | 'diff-add' | 'diff-del';`
    - `export interface TerminalLine { text: string; kind: TerminalLineKind; }`
    - `export interface ExecutionOutput { lines: TerminalLine[]; exitCode: number; clearScreen?: boolean; }`
    - `export interface ExecuteResult<TState> { nextState: TState; output: ExecutionOutput; mutatesState: boolean; }`
    - `export interface ChecklistItem { label: string; done: boolean; }`
    - `export interface ValidationResult { passed: boolean; checklist: ChecklistItem[]; }`
    - `export interface ChallengeDefinition<TState> { id: string; title: string; summary: string; instructions: string[]; hints: string[]; createInitialState: () => TState; validate: (state: TState) => ValidationResult; }`
    - `export interface TrackEngine<TState> { createSandboxState: () => TState; execute: (state: TState, rawInput: string) => ExecuteResult<TState>; getPrompt: (state: TState) => string; getCompletions: (state: TState, input: string) => string[]; }`
    - `export interface LearningTrack<TState> { id: TrackId; name: string; description: string; runtimeLabel: string; engine: TrackEngine<TState>; challenges: ChallengeDefinition<TState>[]; Visualizer: React.ComponentType<{ state: TState; lastCommand?: string }>; }`
    - `export type AnyLearningTrack = LearningTrack<any>;` (type-erased handle for heterogeneous track registry and `PlaygroundShell`)
  - `src/core/history.ts`:
    - `export interface HistoryState<T> { past: T[]; present: T; maxDepth: number; }`
    - `export function createHistory<T>(initial: T, maxDepth?: number): HistoryState<T>`
    - `export function pushHistory<T>(history: HistoryState<T>, next: T): HistoryState<T>`
    - `export function undoHistory<T>(history: HistoryState<T>): HistoryState<T>`
    - `export function resetHistory<T>(initial: T, maxDepth?: number): HistoryState<T>`
  - `src/core/storage.ts`:
    - `export function loadCompletedChallenges(trackId: TrackId): string[]`
    - `export function markChallengeCompleted(trackId: TrackId, challengeId: string): string[]`
    - `export function resetTrackProgress(trackId: TrackId): void`
  - `src/core/registry.ts`:
    - `export function registerTrack<TState>(track: LearningTrack<TState>): void`
    - `export function getTrack(id: TrackId): AnyLearningTrack | undefined`
    - `export function listTracks(): AnyLearningTrack[]`
    - `export function clearTrackRegistry(): void`

- [ ] **Step 1: Initialize git repo and scaffold Vite + React + TypeScript + Tailwind v4 + Vitest**

Initialize `git init` in workspace root (if `.git` does not exist), create `.gitignore` (ignoring `node_modules`, `dist`, `.superpowers`), create `package.json` with `react`, `react-dom`, `lucide-react` and devDependencies `vite`, `@vitejs/plugin-react`, `typescript`, `@types/react`, `@types/react-dom`, `tailwindcss`, `@tailwindcss/vite`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`. Configure strict `tsconfig.json`, `vite.config.ts` (with `@tailwindcss/vite`), `vitest.config.ts` (`environment: 'jsdom'`, `globals: true`), `index.html` (`<html lang="vi">`, dark background `#0b1120`), `src/index.css` (`@import "tailwindcss";` + monospace font fallback), and run `npm install`.

- [ ] **Step 2: Write failing tests for `history.ts`, `storage.ts`, and `registry.ts`**

Create `src/core/__tests__/history.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { createHistory, pushHistory, undoHistory, resetHistory } from '../history';

describe('history', () => {
  it('pushes states, caps maxDepth, undoes, and resets cleanly', () => {
    let h = createHistory(1, 2);
    h = pushHistory(h, 2);
    h = pushHistory(h, 3);
    h = pushHistory(h, 4);
    expect(h.present).toBe(4);
    expect(h.past).toEqual([2, 3]);
    h = undoHistory(h);
    expect(h.present).toBe(3);
    expect(h.past).toEqual([2]);
    h = undoHistory(undoHistory(h));
    expect(h.present).toBe(2);
    expect(h.past).toEqual([]);
    const r = resetHistory(10, 5);
    expect(r).toEqual({ past: [], present: 10, maxDepth: 5 });
  });
});
```

Create `src/core/__tests__/storage.test.ts` (pins Review Focus #5):
```ts
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { loadCompletedChallenges, markChallengeCompleted, resetTrackProgress } from '../storage';

describe('storage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('persists unique completed challenge IDs and resets by track', () => {
    expect(loadCompletedChallenges('git')).toEqual([]);
    expect(markChallengeCompleted('git', 'first-commit')).toEqual(['first-commit']);
    expect(markChallengeCompleted('git', 'first-commit')).toEqual(['first-commit']);
    expect(markChallengeCompleted('git', 'merge-feature')).toEqual(['first-commit', 'merge-feature']);
    expect(loadCompletedChallenges('git')).toEqual(['first-commit', 'merge-feature']);
    resetTrackProgress('git');
    expect(loadCompletedChallenges('git')).toEqual([]);
  });

  it('falls back safely when localStorage throws or contains invalid JSON', () => {
    localStorage.setItem('git-playground:progress:git', '{corrupt-json');
    expect(loadCompletedChallenges('git')).toEqual([]);

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(loadCompletedChallenges('git')).toEqual([]);
    expect(markChallengeCompleted('git', 'first-commit')).toEqual(['first-commit']);
  });
});
```

Create `src/core/__tests__/registry.test.ts`:
```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { registerTrack, getTrack, listTracks, clearTrackRegistry } from '../registry';
import type { LearningTrack } from '../types';

describe('registry', () => {
  beforeEach(() => clearTrackRegistry());

  it('registers, retrieves, and lists tracks in insertion order', () => {
    const dummy = { id: 'git', name: 'Git' } as LearningTrack<unknown>;
    registerTrack(dummy);
    expect(getTrack('git')).toBe(dummy);
    expect(listTracks()).toEqual([dummy]);
    expect(getTrack('python')).toBeUndefined();
  });
});
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npx vitest run src/core/__tests__`
Expected: FAIL (missing modules `../history`, `../storage`, `../registry`).

- [ ] **Step 4: Implement `src/core/types.ts`, `src/core/history.ts`, `src/core/storage.ts`, and `src/core/registry.ts`**

Implement the exact exported interfaces and functions defined in the **Interfaces** block above. Use storage key prefix `git-playground:progress:${trackId}` and wrap all `localStorage` access in `try/catch`; default `maxDepth` in `createHistory`/`resetHistory` to `50`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx vitest run src/core/__tests__`
Expected: PASS (all 3 test files green).

- [ ] **Step 6: Commit**

```bash
git add .gitignore package.json package-lock.json tsconfig.json vite.config.ts vitest.config.ts index.html src/index.css src/core
git commit -m "chore: scaffold Vite app and track-agnostic core modules"
```

---

### Task 2: Git State Types, Command Parser & Virtual Shell (`src/tracks/git/types.ts`, `parser.ts`, `shell.ts`)

**Files:**
- Create: `src/tracks/git/types.ts`, `src/tracks/git/parser.ts`, `src/tracks/git/shell.ts`
- Test: `src/tracks/git/__tests__/parser.test.ts`, `src/tracks/git/__tests__/shell.test.ts`

**Interfaces:**
- Consumes: `ExecuteResult`, `TerminalLine` from `src/core/types.ts`
- Produces:
  - `src/tracks/git/types.ts`:
    - `export type FileMap = Record<string, string>;`
    - `export interface GitCommit { id: string; message: string; parents: string[]; tree: FileMap; seq: number; }`
    - `export type HeadRef = { type: 'branch'; name: string } | { type: 'detached'; commitId: string };`
    - `export interface MergeConflictState { incomingBranch: string; incomingCommitId: string; conflictedFiles: string[]; }`
    - `export interface GitState { initialized: boolean; workingDir: FileMap; stagingArea: FileMap; commits: Record<string, GitCommit>; commitOrder: string[]; branches: Record<string, string>; head: HeadRef; mergeState: MergeConflictState | null; nextSeq: number; }`
    - `export interface WorkingStatus { staged: { file: string; kind: 'new' | 'modified' | 'deleted' }[]; unstaged: { file: string; kind: 'modified' | 'deleted' }[]; untracked: string[]; conflicted: string[]; }`
  - `src/tracks/git/parser.ts`:
    - `export interface RedirectSpec { mode: 'overwrite' | 'append'; target: string; }`
    - `export interface ParsedCommand { argv: string[]; redirect?: RedirectSpec; }`
    - `export type ParseResult = { ok: true; command: ParsedCommand | null } | { ok: false; error: string };`
    - `export function parseCommand(raw: string): ParseResult`
  - `src/tracks/git/shell.ts`:
    - `export function normalizePath(rawPath: string): { ok: true; path: string } | { ok: false; error: string }`
    - `export function executeShellCommand(state: GitState, parsed: ParsedCommand): ExecuteResult<GitState> | null` (returns `null` if `argv[0]` is not a built-in shell command so `engine.ts` can delegate to Git)

- [ ] **Step 1: Write failing tests for `parser.ts` and `shell.ts` (pinning Review Focus #1 and #2)**

Create `src/tracks/git/__tests__/parser.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { parseCommand } from '../parser';

describe('parseCommand', () => {
  it('returns null command for empty or whitespace input', () => {
    expect(parseCommand('   ')).toEqual({ ok: true, command: null });
  });

  it('parses quoted arguments and overwrite/append redirections', () => {
    expect(parseCommand('git commit -m "feat: add login"')).toEqual({
      ok: true,
      command: { argv: ['git', 'commit', '-m', 'feat: add login'] },
    });
    expect(parseCommand("echo 'hello world' > hello.txt")).toEqual({
      ok: true,
      command: {
        argv: ['echo', 'hello world'],
        redirect: { mode: 'overwrite', target: 'hello.txt' },
      },
    });
    expect(parseCommand('echo "line 2" >> hello.txt')).toEqual({
      ok: true,
      command: {
        argv: ['echo', 'line 2'],
        redirect: { mode: 'append', target: 'hello.txt' },
      },
    });
  });

  it('rejects unclosed quotes and missing redirect target', () => {
    const unclosed = parseCommand('git commit -m "unclosed');
    expect(unclosed.ok).toBe(false);
    const dangling = parseCommand('echo hi >');
    expect(dangling.ok).toBe(false);
  });
});
```

Create `src/tracks/git/__tests__/shell.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { normalizePath, executeShellCommand } from '../shell';
import { parseCommand } from '../parser';
import type { GitState } from '../types';

const emptyState = (): GitState => ({
  initialized: true,
  workingDir: { 'README.md': '# Demo' },
  stagingArea: {},
  commits: {},
  commitOrder: [],
  branches: {},
  head: { type: 'branch', name: 'main' },
  mergeState: null,
  nextSeq: 1,
});

function run(state: GitState, cmd: string) {
  const parsed = parseCommand(cmd);
  if (!parsed.ok || !parsed.command) throw new Error('parse failed');
  return executeShellCommand(state, parsed.command)!;
}

describe('normalizePath', () => {
  it('normalizes ./ prefix and rejects traversal or absolute paths', () => {
    expect(normalizePath('./README.md')).toEqual({ ok: true, path: 'README.md' });
    expect(normalizePath('../secret').ok).toBe(false);
    expect(normalizePath('/etc/passwd').ok).toBe(false);
  });
});

describe('executeShellCommand', () => {
  it('handles touch, echo > / >>, ls, cat, rm, pwd, clear, help', () => {
    let s = emptyState();
    let res = run(s, 'touch notes.txt');
    expect(res.mutatesState).toBe(true);
    expect(res.nextState.workingDir['notes.txt']).toBe('');
    s = res.nextState;

    res = run(s, 'echo "hello" > notes.txt');
    s = res.nextState;
    expect(s.workingDir['notes.txt']).toBe('hello');

    res = run(s, 'echo "world" >> notes.txt');
    s = res.nextState;
    expect(s.workingDir['notes.txt']).toBe('hello\nworld');

    res = run(s, 'cat ./notes.txt');
    expect(res.mutatesState).toBe(false);
    expect(res.output.lines.map((l) => l.text).join('\n')).toBe('hello\nworld');

    res = run(s, 'ls');
    expect(res.output.lines[0].text).toContain('README.md');
    expect(res.output.lines[0].text).toContain('notes.txt');

    res = run(s, 'rm notes.txt');
    expect(res.nextState.workingDir['notes.txt']).toBeUndefined();

    res = run(s, 'pwd');
    expect(res.output.lines[0].text).toBe('/workspace/repo');

    res = run(s, 'clear');
    expect(res.output.clearScreen).toBe(true);
    expect(res.mutatesState).toBe(false);
  });

  it('rejects path traversal without mutating workingDir', () => {
    const s = emptyState();
    const res = run(s, 'touch ../escape.txt');
    expect(res.output.exitCode).toBe(1);
    expect(res.mutatesState).toBe(false);
    expect(res.nextState.workingDir).toEqual(s.workingDir);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/tracks/git/__tests__/parser.test.ts src/tracks/git/__tests__/shell.test.ts`
Expected: FAIL (missing modules).

- [ ] **Step 3: Implement `src/tracks/git/types.ts`, `src/tracks/git/parser.ts`, and `src/tracks/git/shell.ts`**

- `parser.ts`: character scanner handling single/double quotes (preserving spaces inside quotes, returning `{ ok: false, error: 'Syntax error: unclosed quote' }` if unclosed) and separating `>` / `>>` tokens outside quotes into `redirect`. Return `{ ok: false, error: 'Syntax error: missing redirect target' }` if no token follows `>` / `>>`.
- `shell.ts`: `normalizePath` strips leading `./`, rejects empty paths, paths starting with `/`, or any segment equal to `..`. `executeShellCommand` handles `ls`, `touch`, `echo` (with `>` overwrite and `>>` append using `\n` separator when file is non-empty), `cat`, `rm`, `pwd`, `clear`, `help` (concise English command summary), returning `null` for unknown commands (such as `git`). Never mutate input `state`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/tracks/git/__tests__/parser.test.ts src/tracks/git/__tests__/shell.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/tracks/git/types.ts src/tracks/git/parser.ts src/tracks/git/shell.ts src/tracks/git/__tests__/parser.test.ts src/tracks/git/__tests__/shell.test.ts
git commit -m "feat(git): add Git state types, command parser, and virtual shell"
```

---

### Task 3: Git Refs, 3-Tree Status & Basic Working/Commit Commands (`refs.ts`, `basicCommands.ts`)

**Files:**
- Create: `src/tracks/git/refs.ts`, `src/tracks/git/basicCommands.ts`
- Test: `src/tracks/git/__tests__/refs.test.ts`, `src/tracks/git/__tests__/basicCommands.test.ts`

**Interfaces:**
- Consumes: `GitState`, `GitCommit`, `FileMap`, `WorkingStatus` from `src/tracks/git/types.ts`; `normalizePath` from `src/tracks/git/shell.ts`; `ExecuteResult`, `TerminalLine` from `src/core/types.ts`
- Produces:
  - `src/tracks/git/refs.ts`:
    - `export function hashCommit(parents: string[], message: string, seq: number): string` (deterministic 7-char lowercase hex hash)
    - `export function createEmptyGitState(initialized?: boolean): GitState`
    - `export function createInitialRepoState(files?: FileMap, commitMessage?: string): GitState`
    - `export function getHeadCommitId(state: GitState): string | null`
    - `export function getHeadTree(state: GitState): FileMap`
    - `export function resolveRef(state: GitState, ref: string): { ok: true; commitId: string } | { ok: false; error: string }`
    - `export function getReachableCommitIds(state: GitState): Set<string>`
    - `export function isAncestor(state: GitState, ancestorId: string, descendantId: string): boolean`
    - `export function findLowestCommonAncestor(state: GitState, commitA: string, commitB: string): string | null`
    - `export function computeWorkingStatus(state: GitState): WorkingStatus`
    - `export function formatLineDiff(file: string, before: string | undefined, after: string | undefined): TerminalLine[]`
  - `src/tracks/git/basicCommands.ts`:
    - `export function gitInit(state: GitState): ExecuteResult<GitState>`
    - `export function gitStatus(state: GitState): ExecuteResult<GitState>`
    - `export function gitAdd(state: GitState, args: string[]): ExecuteResult<GitState>`
    - `export function gitRestore(state: GitState, args: string[]): ExecuteResult<GitState>`
    - `export function gitDiff(state: GitState, args: string[]): ExecuteResult<GitState>`
    - `export function gitCommit(state: GitState, args: string[]): ExecuteResult<GitState>`
    - `export function gitLog(state: GitState, args: string[]): ExecuteResult<GitState>`

- [ ] **Step 1: Write failing tests for `refs.ts` and `basicCommands.ts` (pinning Review Focus #4 detached HEAD commit)**

Create `src/tracks/git/__tests__/refs.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import {
  hashCommit,
  createInitialRepoState,
  resolveRef,
  computeWorkingStatus,
  getReachableCommitIds,
} from '../refs';

describe('refs', () => {
  it('generates deterministic 7-char hex commit hashes', () => {
    const h1 = hashCommit([], 'Initial commit', 1);
    const h2 = hashCommit([], 'Initial commit', 1);
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[0-9a-f]{7}$/);
  });

  it('resolves HEAD, branch names, hash prefixes, and rejects out-of-bounds HEAD~N', () => {
    const s = createInitialRepoState({ 'README.md': '# Hello' }, 'Initial commit');
    const rootId = s.commitOrder[0];
    expect(resolveRef(s, 'HEAD')).toEqual({ ok: true, commitId: rootId });
    expect(resolveRef(s, 'main')).toEqual({ ok: true, commitId: rootId });
    expect(resolveRef(s, rootId.slice(0, 4))).toEqual({ ok: true, commitId: rootId });
    expect(resolveRef(s, 'HEAD~5').ok).toBe(false);
    expect(getReachableCommitIds(s).has(rootId)).toBe(true);
  });

  it('computes staged, unstaged, and untracked files accurately', () => {
    const base = createInitialRepoState({ 'a.txt': 'v1', 'b.txt': 'v1' });
    const s = {
      ...base,
      workingDir: { 'a.txt': 'v2', 'b.txt': 'v1', 'c.txt': 'new' },
      stagingArea: { 'a.txt': 'v1', 'b.txt': 'staged-v2' },
    };
    const status = computeWorkingStatus(s);
    expect(status.staged).toEqual([{ file: 'b.txt', kind: 'modified' }]);
    expect(status.unstaged).toEqual([
      { file: 'a.txt', kind: 'modified' },
      { file: 'b.txt', kind: 'modified' },
    ]);
    expect(status.untracked).toEqual(['c.txt']);
  });
});
```

Create `src/tracks/git/__tests__/basicCommands.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { createEmptyGitState, createInitialRepoState, getHeadCommitId } from '../refs';
import { gitInit, gitAdd, gitStatus, gitCommit, gitRestore, gitDiff, gitLog } from '../basicCommands';

describe('basicCommands', () => {
  it('supports full init -> add -> status -> commit -> log lifecycle', () => {
    let s = createEmptyGitState(false);
    expect(gitStatus(s).output.lines[0].text).toContain('not a git repository');

    s = gitInit(s).nextState;
    expect(s.initialized).toBe(true);

    s = { ...s, workingDir: { 'hello.txt': 'hi' } };
    expect(gitStatus(s).output.lines.map((l) => l.text).join('\n')).toContain('Untracked files');

    s = gitAdd(s, ['hello.txt']).nextState;
    expect(gitStatus(s).output.lines.map((l) => l.text).join('\n')).toContain('new file:   hello.txt');

    const commitRes = gitCommit(s, ['-m', 'feat: add hello']);
    expect(commitRes.output.exitCode).toBe(0);
    s = commitRes.nextState;
    expect(s.commitOrder).toHaveLength(1);
    expect(s.branches.main).toBe(s.commitOrder[0]);

    const logRes = gitLog(s, ['--oneline']);
    expect(logRes.output.lines[0].text).toContain('feat: add hello');
  });

  it('supports git restore, git restore --staged, and git diff', () => {
    let s = createInitialRepoState({ 'app.js': 'line1' });
    s = { ...s, workingDir: { 'app.js': 'line1\nline2' } };

    const diffRes = gitDiff(s, []);
    expect(diffRes.output.lines.some((l) => l.kind === 'diff-add' && l.text.includes('line2'))).toBe(true);

    s = gitAdd(s, ['.']).nextState;
    s = gitRestore(s, ['--staged', 'app.js']).nextState;
    expect(s.stagingArea['app.js']).toBe('line1');
    expect(s.workingDir['app.js']).toBe('line1\nline2');

    s = gitRestore(s, ['app.js']).nextState;
    expect(s.workingDir['app.js']).toBe('line1');
  });

  it('advances only detached HEAD without moving branch pointers when committing in detached HEAD', () => {
    const base = createInitialRepoState({ 'a.txt': '1' });
    const rootId = getHeadCommitId(base)!;
    let s = {
      ...base,
      head: { type: 'detached' as const, commitId: rootId },
      workingDir: { 'a.txt': '2' },
      stagingArea: { 'a.txt': '2' },
    };
    const res = gitCommit(s, ['-m', 'detached commit']);
    expect(res.output.exitCode).toBe(0);
    expect(res.nextState.head.type).toBe('detached');
    expect(res.nextState.branches.main).toBe(rootId);
    expect(getHeadCommitId(res.nextState)).not.toBe(rootId);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/tracks/git/__tests__/refs.test.ts src/tracks/git/__tests__/basicCommands.test.ts`
Expected: FAIL (missing modules).

- [ ] **Step 3: Implement `src/tracks/git/refs.ts` and `src/tracks/git/basicCommands.ts`**

- `refs.ts`: FNV-1a 32-bit hash formatted to 7 lowercase hex chars for `hashCommit`; `resolveRef` parses base ref + repeated `^` / `~N` parent hops (following `parents[0]`); `findLowestCommonAncestor` uses BFS distances from both commits to return the closest shared ancestor.
- `basicCommands.ts`: Guard every command except `gitInit` with `fatal: not a git repository` when `!state.initialized`. `gitCommit` blocks if `mergeState?.conflictedFiles.length > 0` (`error: Committing is not possible because you have unmerged files.`) or if there are no staged changes and no active merge; when completing a resolved merge, creates a 2-parent commit `[headCommitId, mergeState.incomingCommitId]` and clears `mergeState`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/tracks/git/__tests__/refs.test.ts src/tracks/git/__tests__/basicCommands.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/tracks/git/refs.ts src/tracks/git/basicCommands.ts src/tracks/git/__tests__/refs.test.ts src/tracks/git/__tests__/basicCommands.test.ts
git commit -m "feat(git): implement ref resolution, 3-tree status, and basic git commands"
```

---

### Task 4: Branching, Switching & 3-Way Merging with Conflicts (`branchCommands.ts`)

**Files:**
- Create: `src/tracks/git/branchCommands.ts`
- Test: `src/tracks/git/__tests__/branchCommands.test.ts`

**Interfaces:**
- Consumes: `GitState`, `FileMap` from `src/tracks/git/types.ts`; `hashCommit`, `getHeadCommitId`, `getHeadTree`, `resolveRef`, `isAncestor`, `findLowestCommonAncestor`, `computeWorkingStatus` from `src/tracks/git/refs.ts`; `ExecuteResult` from `src/core/types.ts`
- Produces:
  - `src/tracks/git/branchCommands.ts`:
    - `export function gitBranch(state: GitState, args: string[]): ExecuteResult<GitState>`
    - `export function gitCheckout(state: GitState, args: string[]): ExecuteResult<GitState>`
    - `export function gitSwitch(state: GitState, args: string[]): ExecuteResult<GitState>`
    - `export function gitMerge(state: GitState, args: string[]): ExecuteResult<GitState>`
    - `export function threeWayMergeTrees(base: FileMap, ours: FileMap, theirs: FileMap, theirsLabel: string): { merged: FileMap; conflicts: string[] }`

- [ ] **Step 1: Write failing tests for `branchCommands.ts` (pinning Review Focus #3 dirty/conflict checkout guard)**

Create `src/tracks/git/__tests__/branchCommands.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { createInitialRepoState, getHeadCommitId } from '../refs';
import { gitAdd, gitCommit } from '../basicCommands';
import { gitBranch, gitCheckout, gitSwitch, gitMerge } from '../branchCommands';

describe('branchCommands', () => {
  it('creates, lists, switches, and deletes branches', () => {
    let s = createInitialRepoState({ 'a.txt': 'v1' });
    s = gitBranch(s, ['feature']).nextState;
    expect(s.branches.feature).toBe(s.branches.main);

    s = gitSwitch(s, ['feature']).nextState;
    expect(s.head).toEqual({ type: 'branch', name: 'feature' });

    const delCurrent = gitBranch(s, ['-d', 'feature']);
    expect(delCurrent.output.exitCode).toBe(1);

    s = gitCheckout(s, ['main']).nextState;
    s = gitBranch(s, ['-d', 'feature']).nextState;
    expect(s.branches.feature).toBeUndefined();
  });

  it('performs fast-forward merge and clean 3-way merge', () => {
    let s = createInitialRepoState({ 'a.txt': 'base' });
    s = gitSwitch(s, ['-c', 'feature']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'f.txt': 'feat' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'feat commit']).nextState;
    const featTip = getHeadCommitId(s)!;

    s = gitSwitch(s, ['main']).nextState;
    const ffRes = gitMerge(s, ['feature']);
    expect(ffRes.output.lines.map((l) => l.text).join('\n')).toContain('Fast-forward');
    expect(ffRes.nextState.branches.main).toBe(featTip);

    // Diverge cleanly for 3-way merge
    s = ffRes.nextState;
    s = gitSwitch(s, ['-c', 'other']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'o.txt': 'other' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'other commit']).nextState;

    s = gitSwitch(s, ['main']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'm.txt': 'main' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'main commit']).nextState;

    const mergeRes = gitMerge(s, ['other']);
    expect(mergeRes.output.exitCode).toBe(0);
    const mergeCommit = mergeRes.nextState.commits[mergeRes.nextState.branches.main];
    expect(mergeCommit.parents).toHaveLength(2);
    expect(mergeCommit.tree['o.txt']).toBe('other');
    expect(mergeCommit.tree['m.txt']).toBe('main');
  });

  it('detects 3-way conflict, blocks switch during conflict, and resolves via add + commit', () => {
    let s = createInitialRepoState({ 'shared.txt': 'base' });
    s = gitCheckout(s, ['-b', 'feature']).nextState;
    s = { ...s, workingDir: { 'shared.txt': 'from-feature' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'feature edit']).nextState;

    s = gitSwitch(s, ['main']).nextState;
    s = { ...s, workingDir: { 'shared.txt': 'from-main' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'main edit']).nextState;

    const conflictRes = gitMerge(s, ['feature']);
    expect(conflictRes.output.exitCode).toBe(1);
    expect(conflictRes.output.lines.map((l) => l.text).join('\n')).toContain('CONFLICT (content)');
    s = conflictRes.nextState;
    expect(s.mergeState?.conflictedFiles).toEqual(['shared.txt']);
    expect(s.workingDir['shared.txt']).toContain('<<<<<<< HEAD');

    const blockedSwitch = gitSwitch(s, ['feature']);
    expect(blockedSwitch.output.exitCode).toBe(1);
    expect(blockedSwitch.mutatesState).toBe(false);

    // Resolve conflict
    s = { ...s, workingDir: { 'shared.txt': 'resolved' } };
    s = gitAdd(s, ['shared.txt']).nextState;
    expect(s.mergeState?.conflictedFiles).toEqual([]);
    const resolved = gitCommit(s, ['-m', 'resolve conflict']);
    expect(resolved.output.exitCode).toBe(0);
    expect(resolved.nextState.mergeState).toBeNull();
    expect(resolved.nextState.commits[resolved.nextState.branches.main].parents).toHaveLength(2);
  });

  it('aborts checkout when local uncommitted changes would be overwritten', () => {
    let s = createInitialRepoState({ 'app.txt': 'v1' });
    s = gitCheckout(s, ['-b', 'feature']).nextState;
    s = { ...s, workingDir: { 'app.txt': 'v2' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'v2']).nextState;
    s = gitSwitch(s, ['main']).nextState;
    s = { ...s, workingDir: { 'app.txt': 'dirty-local' } };

    const blocked = gitCheckout(s, ['feature']);
    expect(blocked.output.exitCode).toBe(1);
    expect(blocked.mutatesState).toBe(false);
    expect(blocked.nextState.workingDir['app.txt']).toBe('dirty-local');
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/tracks/git/__tests__/branchCommands.test.ts`
Expected: FAIL (missing `../branchCommands`).

- [ ] **Step 3: Implement `src/tracks/git/branchCommands.ts`**

- `threeWayMergeTrees`: iterates union of keys across `base`, `ours`, `theirs`. If `ours[k] === theirs[k]` keep it; if `ours[k] === base[k]` take `theirs[k]`; if `theirs[k] === base[k]` take `ours[k]`; otherwise record `k` in `conflicts` and write `<<<<<<< HEAD\n${ours[k] ?? ''}\n=======\n${theirs[k] ?? ''}\n>>>>>>> ${theirsLabel}` into `merged[k]`.
- `gitCheckout` / `gitSwitch`: reject if `state.mergeState !== null` or if any file with staged/unstaged modifications in current state differs between current `HEAD` tree and target commit tree (`error: Your local changes to the following files would be overwritten by checkout`). Update `workingDir` and `stagingArea` to target tree while preserving untracked files that do not collide with target tree.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/tracks/git/__tests__/branchCommands.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/tracks/git/branchCommands.ts src/tracks/git/__tests__/branchCommands.test.ts
git commit -m "feat(git): implement branch, checkout, switch, and 3-way merge with conflicts"
```

---

### Task 5: History Commands (`rebase`, `reset`, `cherry-pick`) & Unified `gitEngine` (`historyCommands.ts`, `engine.ts`)

**Files:**
- Create: `src/tracks/git/historyCommands.ts`, `src/tracks/git/engine.ts`
- Test: `src/tracks/git/__tests__/historyCommands.test.ts`, `src/tracks/git/__tests__/engine.test.ts`

**Interfaces:**
- Consumes: `TrackEngine`, `ExecuteResult` from `src/core/types.ts`; `GitState` from `src/tracks/git/types.ts`; `parseCommand` from `src/tracks/git/parser.ts`; `executeShellCommand` from `src/tracks/git/shell.ts`; helpers from `src/tracks/git/refs.ts`; `basicCommands.ts`; `branchCommands.ts` (`threeWayMergeTrees`)
- Produces:
  - `src/tracks/git/historyCommands.ts`:
    - `export function gitRebase(state: GitState, args: string[]): ExecuteResult<GitState>`
    - `export function gitReset(state: GitState, args: string[]): ExecuteResult<GitState>`
    - `export function gitCherryPick(state: GitState, args: string[]): ExecuteResult<GitState>`
  - `src/tracks/git/engine.ts`:
    - `export const gitEngine: TrackEngine<GitState>`

- [ ] **Step 1: Write failing tests for `historyCommands.ts` and `engine.ts` (pinning Review Focus #3 rebase conflict/dirty guard & #4 out-of-bounds reset)**

Create `src/tracks/git/__tests__/historyCommands.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { createInitialRepoState, getHeadCommitId, getReachableCommitIds } from '../refs';
import { gitAdd, gitCommit } from '../basicCommands';
import { gitSwitch } from '../branchCommands';
import { gitRebase, gitReset, gitCherryPick } from '../historyCommands';

describe('historyCommands', () => {
  it('rebases feature commits linearly onto main while preserving old commits as orphaned', () => {
    let s = createInitialRepoState({ 'base.txt': '1' }, 'c1');
    s = gitSwitch(s, ['-c', 'feature']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'f.txt': 'feat' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'f1']).nextState;
    const oldF1 = getHeadCommitId(s)!;

    s = gitSwitch(s, ['main']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'm.txt': 'main' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'c2']).nextState;
    const mainTip = getHeadCommitId(s)!;

    s = gitSwitch(s, ['feature']).nextState;
    const res = gitRebase(s, ['main']);
    expect(res.output.exitCode).toBe(0);
    const newF1 = getHeadCommitId(res.nextState)!;
    expect(newF1).not.toBe(oldF1);
    expect(res.nextState.commits[newF1].parents).toEqual([mainTip]);
    expect(res.nextState.commits[oldF1]).toBeDefined();
    expect(getReachableCommitIds(res.nextState).has(oldF1)).toBe(false);
  });

  it('blocks rebase when working tree is dirty or merge conflict is active', () => {
    let s = createInitialRepoState({ 'a.txt': '1' });
    s = { ...s, workingDir: { 'a.txt': 'dirty' } };
    const res = gitRebase(s, ['main']);
    expect(res.output.exitCode).toBe(1);
    expect(res.mutatesState).toBe(false);
  });

  it('applies git reset --soft, --mixed, and --hard accurately and rejects invalid refs', () => {
    let s = createInitialRepoState({ 'a.txt': 'v1' }, 'c1');
    const c1 = getHeadCommitId(s)!;
    s = { ...s, workingDir: { 'a.txt': 'v2' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'c2']).nextState;
    const c2 = getHeadCommitId(s)!;

    const bad = gitReset(s, ['HEAD~99']);
    expect(bad.output.exitCode).toBe(1);
    expect(bad.mutatesState).toBe(false);

    const soft = gitReset(s, ['--soft', 'HEAD~1']).nextState;
    expect(soft.branches.main).toBe(c1);
    expect(soft.stagingArea['a.txt']).toBe('v2');
    expect(soft.workingDir['a.txt']).toBe('v2');
    expect(soft.commits[c2]).toBeDefined();

    const mixed = gitReset(s, ['--mixed', 'HEAD~1']).nextState;
    expect(mixed.stagingArea['a.txt']).toBe('v1');
    expect(mixed.workingDir['a.txt']).toBe('v2');

    const hard = gitReset(s, ['--hard', 'HEAD~1']).nextState;
    expect(hard.stagingArea['a.txt']).toBe('v1');
    expect(hard.workingDir['a.txt']).toBe('v1');
  });

  it('cherry-picks a single commit onto HEAD', () => {
    let s = createInitialRepoState({ 'base.txt': '1' });
    s = gitSwitch(s, ['-c', 'feature']).nextState;
    s = { ...s, workingDir: { ...s.workingDir, 'pick.txt': 'picked' } };
    s = gitAdd(s, ['.']).nextState;
    s = gitCommit(s, ['-m', 'pick me']).nextState;
    const pickId = getHeadCommitId(s)!;

    s = gitSwitch(s, ['main']).nextState;
    const res = gitCherryPick(s, [pickId.slice(0, 5)]);
    expect(res.output.exitCode).toBe(0);
    expect(res.nextState.workingDir['pick.txt']).toBe('picked');
    expect(res.nextState.commits[res.nextState.branches.main].message).toBe('pick me');
  });
});
```

Create `src/tracks/git/__tests__/engine.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { gitEngine } from '../engine';

describe('gitEngine', () => {
  it('provides sandbox state, branch-aware prompt, command execution, and Tab completions', () => {
    const s = gitEngine.createSandboxState();
    expect(gitEngine.getPrompt(s)).toBe('~/repo (main) $');
    expect(gitEngine.getCompletions(s, 'git ch')).toContain('git checkout');
    expect(gitEngine.getCompletions(s, 'git ch')).toContain('git cherry-pick');

    const unknown = gitEngine.execute(s, 'git foobar');
    expect(unknown.output.exitCode).toBe(1);
    expect(unknown.mutatesState).toBe(false);
    expect(unknown.output.lines[0].text).toContain("is not a git command");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/tracks/git/__tests__/historyCommands.test.ts src/tracks/git/__tests__/engine.test.ts`
Expected: FAIL (missing modules).

- [ ] **Step 3: Implement `src/tracks/git/historyCommands.ts` and `src/tracks/git/engine.ts`**

- `historyCommands.ts`:
  - `gitRebase`: require initialized repo, clean working/staging tree, and `mergeState === null`; find LCA between `HEAD` and target; collect linear first-parent commits from `HEAD` back to LCA (in chronological order); replay each commit with `threeWayMergeTrees(parentTree, currentTipTree, commit.tree, commit.id)` — abort cleanly without mutating if any step conflicts; move current branch pointer (or detached HEAD) to final replayed commit and sync `workingDir` & `stagingArea`.
  - `gitReset`: default mode `--mixed`; resolve `<target>` (defaults to `HEAD`); move active branch pointer (or detached HEAD) to `<target>`, clearing `mergeState`; apply `--soft` / `--mixed` / `--hard` rules to `stagingArea` and `workingDir`.
  - `gitCherryPick`: require clean tree; resolve `<commit>`; apply `threeWayMergeTrees(parentTree, headTree, target.tree, target.id)`; abort with clean message on conflict; otherwise create new commit preserving `target.message`.
- `engine.ts`: `createSandboxState` creates a 2-commit `main` repo (`README.md`, `index.html`) ready for immediate exploration; `getPrompt` formats `~/repo (main) $` (or `~/repo (detached@<shortHash>) $` / `~/repo $` if uninitialized); `getCompletions` completes top-level shell commands, `git <subcommand>`, branch names after `checkout`/`switch`/`merge`/`rebase`/`branch`, and filenames after `add`/`cat`/`rm`/`restore`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/tracks/git/__tests__/historyCommands.test.ts src/tracks/git/__tests__/engine.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/tracks/git/historyCommands.ts src/tracks/git/engine.ts src/tracks/git/__tests__/historyCommands.test.ts src/tracks/git/__tests__/engine.test.ts
git commit -m "feat(git): implement rebase, reset, cherry-pick, and unified gitEngine"
```

---

### Task 6: Pure DAG Layout Engine & 5 MVP Vietnamese Challenges (`dagLayout.ts`, `challenges.ts`)

**Files:**
- Create: `src/tracks/git/dagLayout.ts`, `src/tracks/git/challenges.ts`
- Test: `src/tracks/git/__tests__/dagLayout.test.ts`, `src/tracks/git/__tests__/challenges.test.ts`

**Interfaces:**
- Consumes: `ChallengeDefinition` from `src/core/types.ts`; `GitState` from `src/tracks/git/types.ts`; `getReachableCommitIds`, `getHeadCommitId`, `isAncestor`, `createInitialRepoState` from `src/tracks/git/refs.ts`; `gitEngine` from `src/tracks/git/engine.ts`
- Produces:
  - `src/tracks/git/dagLayout.ts`:
    - `export interface DagNode { id: string; shortId: string; message: string; lane: number; col: number; x: number; y: number; color: string; orphaned: boolean; isHead: boolean; isDetachedHead: boolean; branches: string[]; parents: string[]; }`
    - `export interface DagEdge { id: string; fromId: string; toId: string; x1: number; y1: number; x2: number; y2: number; color: string; orphaned: boolean; isMergeEdge: boolean; }`
    - `export interface DagLayout { nodes: DagNode[]; edges: DagEdge[]; width: number; height: number; }`
    - `export function computeDagLayout(state: GitState): DagLayout`
  - `src/tracks/git/challenges.ts`:
    - `export const GIT_CHALLENGES: ChallengeDefinition<GitState>[]` (5 challenges: `first-commit`, `branch-and-commit`, `merge-feature`, `rebase-linear`, `reset-time-travel`)

- [ ] **Step 1: Write failing tests for `dagLayout.ts` and all 5 challenges in `challenges.ts`**

Create `src/tracks/git/__tests__/dagLayout.test.ts`:
```ts
import { describe, it, expect } from 'vitest';
import { gitEngine } from '../engine';
import { computeDagLayout } from '../dagLayout';

function execAll(cmds: string[]) {
  let s = gitEngine.createSandboxState();
  for (const c of cmds) s = gitEngine.execute(s, c).nextState;
  return s;
}

describe('computeDagLayout', () => {
  it('keeps main on lane 0, places feature on a separate lane, and flags orphaned commits', () => {
    const s = execAll([
      'git switch -c feature',
      'touch f.txt',
      'git add f.txt',
      'git commit -m "feat 1"',
      'git switch main',
      'touch dropped.txt',
      'git add dropped.txt',
      'git commit -m "to be orphaned"',
      'git reset --hard HEAD~1',
    ]);
    const layout = computeDagLayout(s);
    const mainNode = layout.nodes.find((n) => n.branches.includes('main'))!;
    const featNode = layout.nodes.find((n) => n.branches.includes('feature'))!;
    const orphanedNodes = layout.nodes.filter((n) => n.orphaned);

    expect(mainNode.lane).toBe(0);
    expect(featNode.lane).toBeGreaterThan(0);
    expect(mainNode.isHead).toBe(true);
    expect(orphanedNodes).toHaveLength(1);
    expect(orphanedNodes[0].message).toBe('to be orphaned');
    expect(layout.edges.every((e) => e.fromId && e.toId)).toBe(true);
  });
});
```

Create `src/tracks/git/__tests__/challenges.test.ts` (verifies every one of the 5 challenges starts unpassed and passes when solved via `gitEngine.execute`):
```ts
import { describe, it, expect } from 'vitest';
import { GIT_CHALLENGES } from '../challenges';
import { gitEngine } from '../engine';

function solve(id: string, commands: string[]) {
  const challenge = GIT_CHALLENGES.find((c) => c.id === id)!;
  let s = challenge.createInitialState();
  expect(challenge.validate(s).passed).toBe(false);
  for (const cmd of commands) {
    const res = gitEngine.execute(s, cmd);
    expect(res.output.exitCode).toBe(0);
    s = res.nextState;
  }
  return challenge.validate(s);
}

describe('GIT_CHALLENGES', () => {
  it('defines all 5 MVP challenges and validates their happy paths', () => {
    expect(GIT_CHALLENGES.map((c) => c.id)).toEqual([
      'first-commit',
      'branch-and-commit',
      'merge-feature',
      'rebase-linear',
      'reset-time-travel',
    ]);

    expect(
      solve('first-commit', ['touch hello.txt', 'echo "Hello Git" > hello.txt', 'git add hello.txt', 'git commit -m "add hello"']).passed
    ).toBe(true);

    expect(
      solve('branch-and-commit', ['git switch -c feature', 'touch feature.js', 'git add .', 'git commit -m "feat"']).passed
    ).toBe(true);

    expect(solve('merge-feature', ['git switch main', 'git merge feature']).passed).toBe(true);

    expect(solve('rebase-linear', ['git switch feature', 'git rebase main']).passed).toBe(true);

    expect(solve('reset-time-travel', ['git reset --mixed HEAD~1']).passed).toBe(true);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/tracks/git/__tests__/dagLayout.test.ts src/tracks/git/__tests__/challenges.test.ts`
Expected: FAIL (missing modules).

- [ ] **Step 3: Implement `src/tracks/git/dagLayout.ts` and `src/tracks/git/challenges.ts`**

- `dagLayout.ts`: Horizontal left-to-right DAG layout (`col` determined by `max(parent.col) + 1`, `lane` assigned so `main`'s first-parent spine is always `lane = 0`, additional branches take `lane = 1, 2, ...`, and orphaned commits take a dedicated non-overlapping lane if their `col` collides). Assign distinct Tailwind-compatible hex accents per lane (`#38bdf8` sky for main, `#a78bfa` violet, `#34d399` emerald, `#fbbf24` amber, `#f472b6` pink) and muted `#64748b` for orphaned commits. Compute SVG pixel coordinates with generous spacing (`colGap = 112`, `laneGap = 86`, padding `72`).
- `challenges.ts`: Write all 5 Vietnamese challenges (`first-commit`, `branch-and-commit`, `merge-feature`, `rebase-linear`, `reset-time-travel`) with clear Vietnamese `title`, `summary`, `instructions`, `hints`, deterministic `createInitialState`, and granular `validate` checklists matching the Spec Section 5.5.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/tracks/git/__tests__/dagLayout.test.ts src/tracks/git/__tests__/challenges.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/tracks/git/dagLayout.ts src/tracks/git/challenges.ts src/tracks/git/__tests__/dagLayout.test.ts src/tracks/git/__tests__/challenges.test.ts
git commit -m "feat(git): add pure DAG layout calculator and 5 Vietnamese MVP challenges"
```

---

### Task 7: Terminal Component & Git Visualizer (`Terminal.tsx`, `GitVisualizer.tsx`, `src/tracks/git/index.ts`)

**Files:**
- Create: `src/components/Terminal.tsx`, `src/tracks/git/GitVisualizer.tsx`, `src/tracks/git/index.ts`
- Test: `src/components/__tests__/Terminal.test.tsx`, `src/tracks/git/__tests__/GitVisualizer.test.tsx`

**Interfaces:**
- Consumes: `TerminalLine`, `LearningTrack` from `src/core/types.ts`; `GitState` from `src/tracks/git/types.ts`; `computeWorkingStatus`, `getHeadCommitId` from `src/tracks/git/refs.ts`; `computeDagLayout` from `src/tracks/git/dagLayout.ts`; `gitEngine` from `src/tracks/git/engine.ts`; `GIT_CHALLENGES` from `src/tracks/git/challenges.ts`
- Produces:
  - `src/components/Terminal.tsx`:
    - `export interface TerminalProps { lines: TerminalLine[]; prompt: string; onSubmit: (command: string) => void; onClear: () => void; getCompletions: (input: string) => string[]; }`
    - `export function Terminal(props: TerminalProps): JSX.Element`
  - `src/tracks/git/GitVisualizer.tsx`:
    - `export function GitVisualizer(props: { state: GitState; lastCommand?: string }): JSX.Element`
  - `src/tracks/git/index.ts`:
    - `export const gitTrack: LearningTrack<GitState>`

- [ ] **Step 1: Write failing tests for `Terminal.tsx` and `GitVisualizer.tsx`**

Create `src/components/__tests__/Terminal.test.tsx`:
```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Terminal } from '../Terminal';

describe('Terminal', () => {
  it('submits commands, recalls history with ArrowUp, and autocompletes on Tab', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    const onClear = vi.fn();
    render(
      <Terminal
        lines={[{ text: 'Welcome', kind: 'info' }]}
        prompt="~/repo (main) $"
        onSubmit={onSubmit}
        onClear={onClear}
        getCompletions={(val) => (val === 'git st' ? ['git status'] : [])}
      />
    );

    const input = screen.getByRole('textbox', { name: /terminal/i });
    await user.type(input, 'git st');
    await user.keyboard('{Tab}');
    expect(input).toHaveValue('git status');

    await user.keyboard('{Enter}');
    expect(onSubmit).toHaveBeenCalledWith('git status');
    expect(input).toHaveValue('');

    await user.keyboard('{ArrowUp}');
    expect(input).toHaveValue('git status');
  });
});
```

Create `src/tracks/git/__tests__/GitVisualizer.test.tsx`:
```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { gitEngine } from '../engine';
import { GitVisualizer } from '../GitVisualizer';

describe('GitVisualizer', () => {
  it('renders branch badges, HEAD indicator, working/staging files, and commit inspector on click', async () => {
    const user = userEvent.setup();
    let s = gitEngine.createSandboxState();
    s = gitEngine.execute(s, 'touch draft.txt').nextState;
    render(<GitVisualizer state={s} />);

    expect(screen.getByText('draft.txt')).toBeInTheDocument();
    expect(screen.getAllByText('main').length).toBeGreaterThan(0);
    expect(screen.getAllByText('HEAD').length).toBeGreaterThan(0);

    const headId = s.branches.main;
    const nodeBtn = screen.getByRole('button', { name: new RegExp(headId.slice(0, 7)) });
    await user.click(nodeBtn);
    expect(screen.getByText(s.commits[headId].message)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/components/__tests__/Terminal.test.tsx src/tracks/git/__tests__/GitVisualizer.test.tsx`
Expected: FAIL (missing components).

- [ ] **Step 3: Implement `src/components/Terminal.tsx`, `src/tracks/git/GitVisualizer.tsx`, and `src/tracks/git/index.ts`**

- `Terminal.tsx`: Dark monospace terminal panel (`aria-label="Terminal command input"` on `<input>`), auto-scrolls to bottom on new lines, focuses input when clicking anywhere inside container, tracks local command history for `ArrowUp`/`ArrowDown`, completes single match (or longest common prefix + inline suggestion strip for multiple matches) on `Tab`, calls `onClear` on `Ctrl+L`, renders distinct colors per `TerminalLineKind`.
- `GitVisualizer.tsx`:
  - Top compact **Working Tree & Staging** strip (Vietnamese labels: `Working Tree`, `Staging Area`, `Working tree sạch`, badges for Untracked / Modified / Staged / Conflict; clicking a file pill toggles a lightweight inline content preview).
  - Bottom **Commit DAG** interactive SVG canvas using `computeDagLayout(state)`: cubic Bézier edges (`<path>`), dashed faded styling for `orphaned` nodes/edges, crisp branch pills, glowing `HEAD` pill, accessible `<g role="button" aria-label="Commit <shortId>: <message>">` nodes, and a bottom/corner commit inspector drawer showing full hash, parents, message, and committed file list when a commit is clicked.
- `src/tracks/git/index.ts`: exports `gitTrack` (`id: 'git'`, `name: 'Git'`, `runtimeLabel: 'Client-side Engine'`, `engine: gitEngine`, `challenges: GIT_CHALLENGES`, `Visualizer: GitVisualizer`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/components/__tests__/Terminal.test.tsx src/tracks/git/__tests__/GitVisualizer.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/Terminal.tsx src/tracks/git/GitVisualizer.tsx src/tracks/git/index.ts src/components/__tests__/Terminal.test.tsx src/tracks/git/__tests__/GitVisualizer.test.tsx
git commit -m "feat(ui): add interactive Terminal and Git 3-zone DAG Visualizer"
```

---

### Task 8: Playground Shell, Challenge UX, Help Modal & Build Verification (`App.tsx`)

**Files:**
- Create: `src/components/TopBar.tsx`, `src/components/ChallengeBanner.tsx`, `src/components/HelpModal.tsx`, `src/components/PlaygroundShell.tsx`, `src/App.tsx`
- Modify: `src/main.tsx`
- Test: `src/__tests__/App.test.tsx`

**Interfaces:**
- Consumes: `AnyLearningTrack`, `TrackMode`, `ChallengeDefinition`, `ValidationResult`, `TerminalLine` from `src/core/types.ts`; `createHistory`, `pushHistory`, `undoHistory`, `resetHistory` from `src/core/history.ts`; `loadCompletedChallenges`, `markChallengeCompleted` from `src/core/storage.ts`; `registerTrack`, `listTracks` from `src/core/registry.ts`; `Terminal` from `src/components/Terminal.tsx`; `gitTrack` from `src/tracks/git/index.ts` (ONLY in `src/App.tsx`, never inside `src/components/*`)
- Produces:
  - `src/components/TopBar.tsx`: `export function TopBar(...)`
  - `src/components/ChallengeBanner.tsx`: `export function ChallengeBanner(...)`
  - `src/components/HelpModal.tsx`: `export function HelpModal(...)`
  - `src/components/PlaygroundShell.tsx`: `export function PlaygroundShell(props: { tracks: AnyLearningTrack[]; initialTrackId: string }): JSX.Element`
  - `src/App.tsx`: `export function App(): JSX.Element`

- [ ] **Step 1: Write failing end-to-end integration test in `src/__tests__/App.test.tsx`**

Create `src/__tests__/App.test.tsx`:
```tsx
import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../App';

describe('App end-to-end flow', () => {
  beforeEach(() => localStorage.clear());

  it('opens directly in Git Sandbox without login, executes commands, supports Undo, and solves Challenge 1', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Lands directly in playground without login
    const input = screen.getByRole('textbox', { name: /terminal/i });
    await user.type(input, 'touch demo.txt{Enter}');
    expect(screen.getByText('demo.txt')).toBeInTheDocument();

    // Undo restores previous state
    await user.click(screen.getByRole('button', { name: /undo/i }));
    expect(screen.queryByText('demo.txt')).not.toBeInTheDocument();

    // Switch to Challenge 1 ("Vòng đời Commit đầu tiên") and solve it
    const modeSelect = screen.getByRole('combobox', { name: /chế độ/i });
    await user.selectOptions(modeSelect, 'challenge:first-commit');
    expect(screen.getByText(/Vòng đời Commit đầu tiên/i)).toBeInTheDocument();

    await user.type(input, 'touch hello.txt{Enter}');
    await user.type(input, 'git add hello.txt{Enter}');
    await user.type(input, 'git commit -m "first"{Enter}');

    expect(screen.getByText(/Hoàn thành/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/__tests__/App.test.tsx`
Expected: FAIL (missing `../App` and shell components).

- [ ] **Step 3: Implement `TopBar.tsx`, `ChallengeBanner.tsx`, `HelpModal.tsx`, `PlaygroundShell.tsx`, `App.tsx`, and wire `src/main.tsx`**

- `TopBar.tsx`: Brand mark (`GitPlay`), Track selector dropdown (`Git` + disabled `"Python / JS / SQL (Sắp ra mắt)"` option), Mode/Challenge `<select aria-label="Chế độ thực hành">` (`sandbox` + `challenge:<id>` with `✓` prefix for completed challenges), `Undo` button (`disabled` when `canUndo` is false), `Reset` button, and `?` Help button.
- `ChallengeBanner.tsx`: Renders active challenge title, summary, live checklist (`done` items highlighted in emerald), collapsible Vietnamese hint toggle, and completion banner (`Hoàn thành!`) with `Bài tiếp theo →` button when another challenge follows.
- `HelpModal.tsx`: Clean dismissible Vietnamese reference modal grouping Virtual Shell commands, Working/Staging Git commands, Branch/DAG Git commands, and keyboard shortcuts (`↑`/`↓`, `Tab`, `Ctrl+L`).
- `PlaygroundShell.tsx`: Manages active track, mode (`sandbox` or `challengeId`), `HistoryState`, terminal transcript lines (with concise welcome banner on load/mode switch), `completedIds` synced via `storage.ts`, and responsive split layout (left ~44% ChallengeBanner + Terminal, right ~56% `track.Visualizer`). Must have zero imports from `src/tracks/*`.
- `App.tsx`: Registers `gitTrack` via `registerTrack` and renders `<PlaygroundShell tracks={listTracks()} initialTrackId="git" />`.

- [ ] **Step 4: Run full test suite and production static build check**

Run: `npx vitest run && npm run build`
Expected: All Vitest tests PASS and `vite build` succeeds with static output in `dist/` and zero TypeScript errors (`npx tsc --noEmit`).

- [ ] **Step 5: Commit**

```bash
git add src/components/TopBar.tsx src/components/ChallengeBanner.tsx src/components/HelpModal.tsx src/components/PlaygroundShell.tsx src/App.tsx src/main.tsx src/__tests__/App.test.tsx
git commit -m "feat: assemble PlaygroundShell, ChallengeBanner, HelpModal, and App"
```
