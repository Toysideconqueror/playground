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

  it('switches UI, challenges, visualizer, and help modal between VI and EN and persists locale', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Default Vietnamese UI
    expect(screen.getByText('Working tree sạch')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /hướng dẫn câu lệnh/i })).toBeInTheDocument();

    // Switch to English
    await user.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByText('Working tree clean')).toBeInTheDocument();
    expect(localStorage.getItem('git-playground:locale')).toBe('en');

    // Challenge 1 renders in English
    const modeSelect = screen.getByRole('combobox', { name: /practice mode/i });
    await user.selectOptions(modeSelect, 'challenge:first-commit');
    expect(
      screen.getByRole('heading', { name: /Lesson 1: First Commit Lifecycle/i })
    ).toBeInTheDocument();

    // Help modal renders in English
    await user.click(screen.getByRole('button', { name: /command reference/i }));
    expect(screen.getByText('Supported Command Reference')).toBeInTheDocument();
    await user.keyboard('{Escape}');

    // Switch back to Vietnamese
    await user.click(screen.getByRole('button', { name: 'VI' }));
    expect(
      screen.getByRole('heading', { name: /Bài 1: Vòng đời Commit đầu tiên/i })
    ).toBeInTheDocument();
  });
});
