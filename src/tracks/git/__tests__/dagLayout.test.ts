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

  it('reserves enough top padding so stacked branch and HEAD badges never clip above y=0', () => {
    const s = execAll(['git branch feature', 'git branch dev']);
    const layout = computeDagLayout(s);
    const mainNode = layout.nodes.find((n) => n.branches.includes('main'))!;
    // 3 branches + 1 HEAD badge stacked upward above node.y - 26 at 22px each + 9px half-height
    const headTopY = mainNode.y - 26 - mainNode.branches.length * 22 - 14 - 9;
    expect(headTopY).toBeGreaterThanOrEqual(8);
  });
});
