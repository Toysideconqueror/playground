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
