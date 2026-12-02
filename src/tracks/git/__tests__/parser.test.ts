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

  it('rejects unclosed quotes, missing redirect target, and multiple redirects', () => {
    const unclosed = parseCommand('git commit -m "unclosed');
    expect(unclosed.ok).toBe(false);
    const dangling = parseCommand('echo hi >');
    expect(dangling.ok).toBe(false);
    const duplicate = parseCommand('echo hi > a.txt > b.txt');
    expect(duplicate.ok).toBe(false);
  });
});
