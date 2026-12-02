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

  it('shows staged snapshot for staged pills and updates live preview when state changes', async () => {
    const user = userEvent.setup();
    let s = gitEngine.createSandboxState();
    s = gitEngine.execute(s, 'echo "staged-v1" > note.txt').nextState;
    s = gitEngine.execute(s, 'git add note.txt').nextState;
    s = gitEngine.execute(s, 'echo "working-v2" > note.txt').nextState;

    const { rerender } = render(<GitVisualizer state={s} />);
    const stagedPill = screen.getByRole('button', { name: /note\.txt\s*new/i });
    await user.click(stagedPill);
    expect(screen.getByText('staged-v1')).toBeInTheDocument();

    // After committing, preview clears because file is no longer in staged diff
    const nextState = gitEngine.execute(s, 'git commit -m "save"').nextState;
    rerender(<GitVisualizer state={nextState} />);
    expect(screen.queryByText('staged-v1')).not.toBeInTheDocument();
  });
});
