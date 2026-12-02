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
    title: 'Bài 1: Vòng đời Commit đầu tiên',
    summary: 'Hiểu 3 vùng của Git bằng cách tạo file hello.txt, đưa vào Staging và tạo commit mới trên main.',
    instructions: [
      'Tạo file hello.txt bằng lệnh touch hoặc echo',
      'Đưa hello.txt vào Staging Area bằng git add',
      'Tạo commit mới bằng git commit -m "..."',
    ],
    hints: [
      'Thử chạy lần lượt: touch hello.txt → git add hello.txt → git commit -m "add hello"',
      'Dùng git status ở mỗi bước để thấy file di chuyển giữa Working Tree và Staging Area.',
    ],
    createInitialState: () =>
      createInitialRepoState({ 'README.md': '# Bài 1: Commit đầu tiên' }, 'chore: init repo'),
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
          { label: 'Tạo file hello.txt trong Working Tree', done: hasFileInWorkingOrRepo },
          { label: 'Stage file hello.txt (git add)', done: stagedOrCommitted },
          { label: 'Commit hello.txt lên nhánh main', done: committed },
        ],
      };
    },
  },
  {
    id: 'branch-and-commit',
    title: 'Bài 2: Tách nhánh làm tính năng',
    summary: 'Tạo nhánh feature tách khỏi main, chuyển sang nhánh đó và tạo ít nhất 1 commit mới trong khi main giữ nguyên.',
    instructions: [
      'Tạo nhánh mới tên feature',
      'Chuyển HEAD sang nhánh feature',
      'Tạo file mới, git add và commit trên feature',
    ],
    hints: [
      'Dùng git switch -c feature (hoặc git checkout -b feature) để tạo và chuyển nhánh cùng lúc.',
      'Sau đó tạo file (ví dụ touch feature.js), git add . và git commit -m "feat: new feature".',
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
          { label: 'Tạo nhánh feature', done: hasFeature },
          { label: 'Đang đứng ở nhánh feature (HEAD -> feature)', done: onFeature },
          { label: 'Có ít nhất 1 commit mới trên feature tách khỏi main', done: featureAheadOfMain },
        ],
      };
    },
  },
  {
    id: 'merge-feature',
    title: 'Bài 3: Ghép nhánh về main (Merge)',
    summary: 'Nhánh main và feature đã đi theo hai hướng khác nhau. Chuyển về main và merge feature để tạo merge commit hội tụ.',
    instructions: [
      'Chuyển HEAD về nhánh main',
      'Chạy git merge feature để ghép nhánh feature vào main',
    ],
    hints: [
      'Hiện tại bạn đang đứng ở nhánh feature. Chạy git switch main trước.',
      'Sau khi ở main, chạy git merge feature và quan sát mũi tên 2 cha trên biểu đồ DAG.',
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
          { label: 'Chuyển HEAD về nhánh main', done: onMain },
          { label: 'Merge feature vào main tạo merge commit 2 cha', done: merged },
        ],
      };
    },
  },
  {
    id: 'rebase-linear',
    title: 'Bài 4: Làm phẳng lịch sử với Rebase',
    summary: 'Đưa commit trên nhánh feature lên nằm nối tiếp sau commit mới nhất của main để tạo lịch sử thẳng hàng.',
    instructions: [
      'Đảm bảo đang đứng ở nhánh feature',
      'Chạy git rebase main để phát lại commit của feature lên đầu main',
    ],
    hints: [
      'Chạy git switch feature rồi git rebase main.',
      'Quan sát trên DAG: commit mới trên feature có mã hash khác, còn commit cũ bị tách mờ (orphaned).',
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
          { label: 'Đang đứng ở nhánh feature', done: onFeature },
          { label: 'Rebase feature lên thẳng sau tip của main', done: rebasedLinearly },
        ],
      };
    },
  },
  {
    id: 'reset-time-travel',
    title: 'Bài 5: Quay ngược thời gian với Reset',
    summary: 'Nhánh main đang có 3 commit (c1 → c2 → c3). Hãy dùng git reset đưa main lùi về commit c2 và quan sát commit c3 mờ đi trên DAG.',
    instructions: [
      'Kiểm tra lịch sử bằng git log --oneline',
      'Chạy git reset HEAD~1 (thử --soft, --mixed hoặc --hard) để đưa main lùi 1 commit về c2',
    ],
    hints: [
      'Chạy git reset HEAD~1 (mặc định là --mixed) hoặc git reset --soft HEAD~1.',
      'Để ý thanh Working Tree / Staging bên phải thay đổi khác nhau giữa --soft, --mixed và --hard (dùng nút Undo để thử lại các mode!).',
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
          { label: 'Đưa nhánh main lùi về commit c2 (c2: add notes)', done: resetToC2 },
        ],
      };
    },
  },
];
