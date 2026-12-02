import type { LearningTrack } from '../../core/types';
import { GIT_CHALLENGES } from './challenges';
import { gitEngine } from './engine';
import { GitVisualizer } from './GitVisualizer';
import type { GitState } from './types';

export const gitTrack: LearningTrack<GitState> = {
  id: 'git',
  name: 'Git',
  description: {
    vi: 'Thực hành lệnh Git 3 vùng (Working Tree, Staging, Commit DAG) ngay trên trình duyệt.',
    en: 'Practice 3-area Git workflows (Working Tree, Staging Area, Commit DAG) directly in your browser.',
  },
  runtimeLabel: 'Client-side Engine',
  engine: gitEngine,
  challenges: GIT_CHALLENGES,
  Visualizer: GitVisualizer,
};
