import type { ChallengeDefinition } from '../../core/types';
import { gitEngine } from './engine';
import { createInitialRepoState, isAncestor } from './refs';
import type { GitState } from './types';

function runSequence(initial: GitState, commands: string[]): GitState {
  let state = initial;
  for (const cmd of commands) {
    state = gitEngine.execute(state, cmd).nextState;
  }
  return state;
}

export const GIT_CHALLENGES: ChallengeDefinition<GitState>[] = [
  {
    id: 'first-commit',
    title: {
      vi: 'Bài 1: Vòng đời Commit đầu tiên',
      en: 'Lesson 1: First Commit Lifecycle',
    },
    summary: {
      vi: 'Hiểu 3 vùng của Git bằng cách tạo file hello.txt, đưa vào Staging và tạo commit mới trên main.',
      en: 'Learn Git’s 3 areas by creating hello.txt, staging it, and making a new commit on main.',
    },
    instructions: [
      {
        vi: 'Tạo file hello.txt bằng lệnh touch hoặc echo',
        en: 'Create hello.txt using touch or echo',
      },
      {
        vi: 'Đưa hello.txt vào Staging Area bằng git add',
        en: 'Stage hello.txt into the Staging Area with git add',
      },
      {
        vi: 'Tạo commit mới bằng git commit -m "..."',
        en: 'Create a new commit with git commit -m "..."',
      },
    ],
    hints: [
      {
        vi: 'Thử chạy lần lượt: touch hello.txt → git add hello.txt → git commit -m "add hello"',
        en: 'Try running: touch hello.txt → git add hello.txt → git commit -m "add hello"',
      },
      {
        vi: 'Dùng git status ở mỗi bước để thấy file di chuyển giữa Working Tree và Staging Area.',
        en: 'Run git status after each step to watch hello.txt move from Working Tree to Staging Area.',
      },
    ],
    createInitialState: () =>
      createInitialRepoState({ 'README.md': '# Lesson 1: First Commit' }, 'chore: init repo'),
    validate: (state) => {
      const hasFileInWorkingOrRepo =
        'hello.txt' in state.workingDir ||
        Boolean(state.branches.main && 'hello.txt' in state.commits[state.branches.main].tree);
      const stagedOrCommitted =
        'hello.txt' in state.stagingArea ||
        Boolean(state.branches.main && 'hello.txt' in state.commits[state.branches.main].tree);
      const mainCommit = state.branches.main ? state.commits[state.branches.main] : undefined;
      const committed = Boolean(
        mainCommit && state.commitOrder.length >= 2 && 'hello.txt' in mainCommit.tree
      );

      return {
        passed: hasFileInWorkingOrRepo && stagedOrCommitted && committed,
        checklist: [
          {
            label: {
              vi: 'Tạo file hello.txt trong Working Tree',
              en: 'Create hello.txt in the Working Tree',
            },
            done: hasFileInWorkingOrRepo,
          },
          {
            label: {
              vi: 'Stage file hello.txt (git add)',
              en: 'Stage hello.txt (git add)',
            },
            done: stagedOrCommitted,
          },
          {
            label: {
              vi: 'Commit hello.txt lên nhánh main',
              en: 'Commit hello.txt onto main',
            },
            done: committed,
          },
        ],
      };
    },
  },
  {
    id: 'branch-and-commit',
    title: {
      vi: 'Bài 2: Tách nhánh làm tính năng',
      en: 'Lesson 2: Branch & Commit',
    },
    summary: {
      vi: 'Tạo nhánh feature tách khỏi main, chuyển sang nhánh đó và tạo ít nhất 1 commit mới trong khi main giữ nguyên.',
      en: 'Create a feature branch off main, switch to it, and make at least one new commit without advancing main.',
    },
    instructions: [
      { vi: 'Tạo nhánh mới tên feature', en: 'Create a new branch named feature' },
      { vi: 'Chuyển HEAD sang nhánh feature', en: 'Switch HEAD to feature' },
      {
        vi: 'Tạo file mới, git add và commit trên feature',
        en: 'Create a file, git add, and commit it on feature',
      },
    ],
    hints: [
      {
        vi: 'Dùng git switch -c feature (hoặc git checkout -b feature) để tạo và chuyển nhánh cùng lúc.',
        en: 'Use git switch -c feature (or git checkout -b feature) to create and switch in one step.',
      },
      {
        vi: 'Sau đó tạo file (ví dụ touch feature.js), git add . và git commit -m "feat: new feature".',
        en: 'Then run touch feature.js, git add ., and git commit -m "feat: new feature".',
      },
    ],
    createInitialState: () =>
      runSequence(
        createInitialRepoState({ 'README.md': '# Project' }, 'c1: init'),
        ['echo "v1" > app.js', 'git add app.js', 'git commit -m "c2: add app.js"']
      ),
    validate: (state) => {
      const hasFeature = 'feature' in state.branches;
      const onFeature = state.head.type === 'branch' && state.head.name === 'feature';
      const featureAheadOfMain = Boolean(
        hasFeature &&
          state.branches.main &&
          state.branches.feature !== state.branches.main &&
          isAncestor(state, state.branches.main, state.branches.feature)
      );

      return {
        passed: hasFeature && onFeature && featureAheadOfMain,
        checklist: [
          {
            label: { vi: 'Tạo nhánh feature', en: 'Create branch feature' },
            done: hasFeature,
          },
          {
            label: {
              vi: 'Đang đứng ở nhánh feature (HEAD -> feature)',
              en: 'Switch HEAD to feature (HEAD -> feature)',
            },
            done: onFeature,
          },
          {
            label: {
              vi: 'Có ít nhất 1 commit mới trên feature tách khỏi main',
              en: 'Make at least 1 new commit on feature ahead of main',
            },
            done: featureAheadOfMain,
          },
        ],
      };
    },
  },
  {
    id: 'merge-feature',
    title: {
      vi: 'Bài 3: Ghép nhánh về main (Merge)',
      en: 'Lesson 3: Merge Feature into Main',
    },
    summary: {
      vi: 'Nhánh main và feature đã đi theo hai hướng khác nhau. Chuyển về main và merge feature để tạo merge commit hội tụ.',
      en: 'main and feature have diverged cleanly. Switch to main and merge feature to create a 2-parent merge commit.',
    },
    instructions: [
      { vi: 'Chuyển HEAD về nhánh main', en: 'Switch HEAD back to main' },
      {
        vi: 'Chạy git merge feature để ghép nhánh feature vào main',
        en: 'Run git merge feature to combine feature into main',
      },
    ],
    hints: [
      {
        vi: 'Hiện tại bạn đang đứng ở nhánh feature. Chạy git switch main trước.',
        en: 'You are currently on feature. Run git switch main first.',
      },
      {
        vi: 'Sau khi ở main, chạy git merge feature và quan sát mũi tên 2 cha trên biểu đồ DAG.',
        en: 'Once on main, run git merge feature and inspect the 2-parent merge commit on the DAG.',
      },
    ],
    createInitialState: () =>
      runSequence(
        createInitialRepoState({ 'README.md': '# Merge Lab' }, 'c1: base'),
        [
          'git switch -c feature',
          'echo "feature code" > feature.js',
          'git add feature.js',
          'git commit -m "feat: add feature.js"',
          'git switch main',
          'echo "main update" > main.js',
          'git add main.js',
          'git commit -m "chore: update main.js"',
          'git switch feature',
        ]
      ),
    validate: (state) => {
      const onMain = state.head.type === 'branch' && state.head.name === 'main';
      const mainId = state.branches.main;
      const featureId = state.branches.feature;
      const mainCommit = mainId ? state.commits[mainId] : undefined;
      const merged = Boolean(
        mainCommit &&
          featureId &&
          mainCommit.parents.length === 2 &&
          isAncestor(state, featureId, mainId)
      );

      return {
        passed: onMain && merged,
        checklist: [
          {
            label: { vi: 'Chuyển HEAD về nhánh main', en: 'Switch HEAD to main' },
            done: onMain,
          },
          {
            label: {
              vi: 'Merge feature vào main tạo merge commit 2 cha',
              en: 'Merge feature into main creating a 2-parent merge commit',
            },
            done: merged,
          },
        ],
      };
    },
  },
  {
    id: 'rebase-linear',
    title: {
      vi: 'Bài 4: Làm phẳng lịch sử với Rebase',
      en: 'Lesson 4: Linear History with Rebase',
    },
    summary: {
      vi: 'Đưa commit trên nhánh feature lên nằm nối tiếp sau commit mới nhất của main để tạo lịch sử thẳng hàng.',
      en: 'Replay feature commits on top of main’s latest tip to build a clean linear history.',
    },
    instructions: [
      { vi: 'Đảm bảo đang đứng ở nhánh feature', en: 'Ensure HEAD is on feature' },
      {
        vi: 'Chạy git rebase main để phát lại commit của feature lên đầu main',
        en: 'Run git rebase main to replay feature commits onto main',
      },
    ],
    hints: [
      {
        vi: 'Chạy git switch feature rồi git rebase main.',
        en: 'Run git switch feature followed by git rebase main.',
      },
      {
        vi: 'Quan sát trên DAG: commit mới trên feature có mã hash khác, còn commit cũ bị tách mờ (orphaned).',
        en: 'Watch the DAG: the replayed commit gets a new hash while the old commit fades as orphaned.',
      },
    ],
    createInitialState: () =>
      runSequence(
        createInitialRepoState({ 'README.md': '# Rebase Lab' }, 'c1: base'),
        [
          'echo "v1" > core.js',
          'git add core.js',
          'git commit -m "c2: core"',
          'git switch -c feature',
          'echo "ui" > ui.js',
          'git add ui.js',
          'git commit -m "f1: add ui"',
          'git switch main',
          'echo "api" > api.js',
          'git add api.js',
          'git commit -m "c3: add api"',
          'git switch feature',
        ]
      ),
    validate: (state) => {
      const onFeature = state.head.type === 'branch' && state.head.name === 'feature';
      const mainId = state.branches.main;
      const featureId = state.branches.feature;
      const featureCommit = featureId ? state.commits[featureId] : undefined;
      const rebasedLinearly = Boolean(
        mainId &&
          featureId &&
          featureCommit &&
          featureCommit.parents.length === 1 &&
          featureId !== mainId &&
          isAncestor(state, mainId, featureId)
      );

      return {
        passed: onFeature && rebasedLinearly,
        checklist: [
          {
            label: { vi: 'Đang đứng ở nhánh feature', en: 'Stay on branch feature' },
            done: onFeature,
          },
          {
            label: {
              vi: 'Rebase feature lên thẳng sau tip của main',
              en: 'Rebase feature linearly on top of main’s tip',
            },
            done: rebasedLinearly,
          },
        ],
      };
    },
  },
  {
    id: 'reset-time-travel',
    title: {
      vi: 'Bài 5: Quay ngược thời gian với Reset',
      en: 'Lesson 5: Time Travel with Reset',
    },
    summary: {
      vi: 'Nhánh main đang có 3 commit (c1 → c2 → c3). Hãy dùng git reset đưa main lùi về commit c2 và quan sát commit c3 mờ đi trên DAG.',
      en: 'main has 3 commits (c1 → c2 → c3). Use git reset to move main back to c2 and observe c3 become orphaned on the DAG.',
    },
    instructions: [
      { vi: 'Kiểm tra lịch sử bằng git log --oneline', en: 'Inspect history with git log --oneline' },
      {
        vi: 'Chạy git reset HEAD~1 (thử --soft, --mixed hoặc --hard) để đưa main lùi 1 commit về c2',
        en: 'Run git reset HEAD~1 (try --soft, --mixed, or --hard) to rewind main to c2',
      },
    ],
    hints: [
      {
        vi: 'Chạy git reset HEAD~1 (mặc định là --mixed) hoặc git reset --soft HEAD~1.',
        en: 'Run git reset HEAD~1 (defaults to --mixed) or git reset --soft HEAD~1.',
      },
      {
        vi: 'Để ý thanh Working Tree / Staging bên phải thay đổi khác nhau giữa --soft, --mixed và --hard (dùng nút Undo để thử lại các mode!).',
        en: 'Compare how Working Tree & Staging react across --soft, --mixed, and --hard (use Undo to compare modes!).',
      },
    ],
    createInitialState: () =>
      runSequence(
        createInitialRepoState({ 'README.md': '# Reset Lab' }, 'c1: init'),
        [
          'echo "step 2" > notes.txt',
          'git add notes.txt',
          'git commit -m "c2: add notes"',
          'echo "mistake" > oops.txt',
          'git add oops.txt',
          'git commit -m "c3: accidental commit"',
        ]
      ),
    validate: (state) => {
      const mainId = state.branches.main;
      const mainCommit = mainId ? state.commits[mainId] : undefined;
      const c2Id = state.commitOrder[1];
      const resetToC2 = Boolean(mainCommit && c2Id && mainId === c2Id);

      return {
        passed: resetToC2,
        checklist: [
          {
            label: {
              vi: 'Đưa nhánh main lùi về commit c2 (c2: add notes)',
              en: 'Move main back to commit c2 (c2: add notes)',
            },
            done: resetToC2,
          },
        ],
      };
    },
  },
];
