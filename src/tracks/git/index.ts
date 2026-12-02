import type { LearningTrack } from '../../core/types';
import { GIT_CHALLENGES } from './challenges';
import { gitEngine } from './engine';
import { GitVisualizer } from './GitVisualizer';
import type { GitState } from './types';

export const gitTrack: LearningTrack<GitState> = {
  id: 'git',
  name: 'Git',
  description: 'Thực hành lệnh Git 3 vùng (Working Tree, Staging, Commit DAG) ngay trên trình duyệt.',
  runtimeLabel: 'Client-side Engine',
  engine: gitEngine,
  challenges: GIT_CHALLENGES,
  Visualizer: GitVisualizer,
};
