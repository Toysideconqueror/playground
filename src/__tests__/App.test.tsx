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
    expect(screen.getByRole('heading', { name: /Vòng đời Commit đầu tiên/i })).toBeInTheDocument();

    await user.type(input, 'touch hello.txt{Enter}');
    await user.type(input, 'git add hello.txt{Enter}');
    await user.type(input, 'git commit -m "first"{Enter}');

    expect(screen.getByText(/Hoàn thành/i)).toBeInTheDocument();

    // Reset restores clean challenge state
    await user.click(screen.getByRole('button', { name: /reset/i }));
    expect(screen.queryByText(/Hoàn thành/i)).not.toBeInTheDocument();
  });
});
