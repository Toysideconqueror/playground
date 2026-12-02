import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ChallengeBanner } from '../ChallengeBanner';
import { HelpModal } from '../HelpModal';
import type { ChallengeDefinition } from '../../core/types';

const sampleChallenge: ChallengeDefinition<unknown> = {
  id: 'demo',
  title: 'Bài mẫu',
  summary: 'Tóm tắt ngắn.',
  instructions: ['Bước hướng dẫn A', 'Bước hướng dẫn B'],
  hints: ['Gợi ý số 1'],
  createInitialState: () => ({}),
  validate: () => ({ passed: true, checklist: [{ label: 'Mục 1', done: true }] }),
};

describe('ChallengeBanner & HelpModal', () => {
  it('renders challenge instructions, toggles hints, and triggers next challenge', async () => {
    const user = userEvent.setup();
    const onNext = vi.fn();
    render(
      <ChallengeBanner
        challenge={sampleChallenge}
        validation={{ passed: true, checklist: [{ label: 'Mục 1', done: true }] }}
        hasNextChallenge
        onNextChallenge={onNext}
      />
    );

    expect(screen.getByText('Bước hướng dẫn A')).toBeInTheDocument();
    expect(screen.getByText('Bước hướng dẫn B')).toBeInTheDocument();

    expect(screen.queryByText(/Gợi ý số 1/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Gợi ý/i }));
    expect(screen.getByText(/Gợi ý số 1/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Bài tiếp theo/i }));
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('closes HelpModal on Escape key press', async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<HelpModal open onClose={onClose} />);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
