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
