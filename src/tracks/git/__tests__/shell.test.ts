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
  it('normalizes ./ prefixes and interior . segments, and rejects traversal or absolute paths', () => {
    expect(normalizePath('./README.md')).toEqual({ ok: true, path: 'README.md' });
    expect(normalizePath('src/./app.ts')).toEqual({ ok: true, path: 'src/app.ts' });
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

    res = run(s, 'help');
    expect(res.output.exitCode).toBe(0);
    expect(res.mutatesState).toBe(false);
  });

  it('rejects path traversal without mutating workingDir', () => {
    const s = emptyState();
    const res = run(s, 'touch ../escape.txt');
    expect(res.output.exitCode).toBe(1);
    expect(res.mutatesState).toBe(false);
    expect(res.nextState.workingDir).toEqual(s.workingDir);
  });

  it('treats touch on an existing file as non-mutating and ignores Object.prototype keys', () => {
    const s = emptyState();
    const touchExisting = run(s, 'touch README.md');
    expect(touchExisting.output.exitCode).toBe(0);
    expect(touchExisting.mutatesState).toBe(false);

    const protoCat = run(s, 'cat toString');
    expect(protoCat.output.exitCode).toBe(1);
    expect(protoCat.output.lines[0].text).toContain('No such file');
  });
});
