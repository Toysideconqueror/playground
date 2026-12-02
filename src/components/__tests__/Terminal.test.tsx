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
