import { createContext, useContext } from 'react';

export type Locale = 'vi' | 'en';
export type LocalizedText = string | { vi: string; en: string };

const LOCALE_STORAGE_KEY = 'git-playground:locale';
let memoryLocale: Locale | null = null;

export function resolveLocalizedText(text: LocalizedText, locale: Locale): string {
  return typeof text === 'string' ? text : text[locale];
}

export function loadLocale(): Locale {
  let raw: string | null;
  try {
    raw = localStorage.getItem(LOCALE_STORAGE_KEY);
  } catch {
    return memoryLocale ?? 'vi';
  }
  if (raw === 'en' || raw === 'vi') {
    memoryLocale = raw;
    return raw;
  }
  memoryLocale = null;
  return 'vi';
}

export function saveLocale(locale: Locale): Locale {
  memoryLocale = locale;
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Gracefully keep in-memory locale when storage is blocked
  }
  return locale;
}

export interface HelpGroup {
  title: string;
  items: [string, string][];
}

export interface UiStrings {
  topBar: {
    trackLabel: string;
    trackSelectAria: string;
    comingSoonTrack: string;
    modeLabel: string;
    modeSelectAria: string;
    sandboxOption: string;
    challengesGroupLabel: (completed: number, total: number) => string;
    undoAria: string;
    resetAria: string;
    helpLabel: string;
    helpAria: string;
    languageGroupAria: string;
  };
  challengeBanner: {
    showHint: string;
    hideHint: string;
    completed: string;
    nextChallenge: string;
  };
  terminal: {
    shortcutHint: string;
    placeholder: string;
    welcomeTitle: (trackName: string, subtitle: string) => string;
    welcomeHint: string;
    sandboxSubtitle: string;
    undoNotice: string;
  };
  visualizer: {
    workingAndStagingTitle: string;
    notInitializedBadge: string;
    cleanBadge: string;
    previewHint: string;
    workingTreeTitle: string;
    stagingAreaTitle: string;
    noUnstaged: string;
    noStaged: string;
    closePreviewAria: string;
    emptyFile: string;
    deletedFromWorking: string;
    stagedDelete: string;
    commitCount: (count: number) => string;
    legendMain: string;
    legendSideBranch: string;
    legendOrphaned: string;
    zoomOutAria: string;
    zoomInAria: string;
    emptyDagTitle: string;
    emptyDagHintPrefix: string;
    emptyDagHintMiddle: string;
    emptyDagHintSuffix: string;
    closeCommitAria: string;
    rootCommit: string;
  };
  helpModal: {
    dialogAria: string;
    title: string;
    subtitle: string;
    closeAria: string;
    groups: HelpGroup[];
  };
}

export const UI_STRINGS: Record<Locale, UiStrings> = {
  vi: {
    topBar: {
      trackLabel: 'Môn học:',
      trackSelectAria: 'Chọn môn học',
      comingSoonTrack: 'Python / JS / SQL (Sắp ra mắt)',
      modeLabel: 'Chế độ:',
      modeSelectAria: 'Chế độ thực hành',
      sandboxOption: 'Sandbox tự do (Free Playground)',
      challengesGroupLabel: (completed, total) => `Bài tập thực hành (${completed}/${total})`,
      undoAria: 'Undo lệnh vừa thực hiện',
      resetAria: 'Reset môi trường',
      helpLabel: 'Tra cứu lệnh',
      helpAria: 'Mở hướng dẫn câu lệnh',
      languageGroupAria: 'Chuyển ngôn ngữ giao diện',
    },
    challengeBanner: {
      showHint: 'Gợi ý',
      hideHint: 'Ẩn gợi ý',
      completed: 'Hoàn thành thử thách!',
      nextChallenge: 'Bài tiếp theo',
    },
    terminal: {
      shortcutHint: 'Tab gợi ý · ↑↓ lịch sử · Ctrl+L xóa',
      placeholder: 'Nhập lệnh (vd: git status, help)...',
      welcomeTitle: (trackName, subtitle) =>
        `GitPlay — ${trackName} Interactive Playground (${subtitle})`,
      welcomeHint: 'Gõ "help" để xem danh sách lệnh, hoặc bắt đầu với "git status".',
      sandboxSubtitle: 'Sandbox tự do',
      undoNotice: '# [Undo] Đã quay lại trạng thái trước đó.',
    },
    visualizer: {
      workingAndStagingTitle: 'Working Tree & Staging Area',
      notInitializedBadge: 'Chưa git init',
      cleanBadge: 'Working tree sạch',
      previewHint: 'Bấm tên file để xem nội dung ảo',
      workingTreeTitle: 'Working Tree',
      stagingAreaTitle: 'Staging Area (Index)',
      noUnstaged: 'Không có thay đổi chưa stage',
      noStaged: 'Chưa có file nào được stage',
      closePreviewAria: 'Đóng xem trước file',
      emptyFile: '(file trống)',
      deletedFromWorking: '(đã xóa khỏi Working Tree)',
      stagedDelete: '(đã stage lệnh xóa file)',
      commitCount: (count) => `${count} commit`,
      legendMain: 'main',
      legendSideBranch: 'nhánh phụ',
      legendOrphaned: 'mồ côi (orphaned)',
      zoomOutAria: 'Thu nhỏ DAG',
      zoomInAria: 'Phóng to DAG',
      emptyDagTitle: 'Chưa có commit nào trên đồ thị DAG.',
      emptyDagHintPrefix: 'Hãy tạo file, chạy',
      emptyDagHintMiddle: 'và',
      emptyDagHintSuffix: 'ở terminal bên trái.',
      closeCommitAria: 'Đóng chi tiết commit',
      rootCommit: '(root commit)',
    },
    helpModal: {
      dialogAria: 'Tra cứu câu lệnh hỗ trợ',
      title: 'Tra cứu câu lệnh hỗ trợ',
      subtitle:
        'Toàn bộ lệnh chạy 100% trên trình duyệt · Dùng phím Tab để gợi ý, ↑/↓ để gọi lại lệnh cũ.',
      closeAria: 'Đóng bảng tra cứu',
      groups: [
        {
          title: 'Thao tác file ảo (Virtual Shell)',
          items: [
            ['ls', 'Liệt kê các file hiện có trong Working Tree'],
            ['touch <file>', 'Tạo file rỗng mới'],
            ['echo "nội dung" > <file>', 'Ghi đè nội dung vào file'],
            ['echo "dòng mới" >> <file>', 'Nối thêm dòng vào cuối file'],
            ['cat <file>', 'Xem nội dung file'],
            ['rm <file>', 'Xóa file khỏi Working Tree'],
            ['clear / Ctrl+L', 'Xóa màn hình terminal'],
          ],
        },
        {
          title: 'Git — 3 vùng (Working / Staging / Commit)',
          items: [
            ['git status', 'Xem trạng thái Working Tree, Staging và conflict'],
            ['git add <file | .>', 'Đưa thay đổi vào Staging Area (hoặc đánh dấu đã xử lý conflict)'],
            ['git restore [--staged] <file>', 'Hoàn tác Working Tree hoặc bỏ stage khỏi Staging Area'],
            ['git diff [--staged]', 'Xem khác biệt theo từng dòng'],
            ['git commit -m "message"', 'Tạo commit mới từ Staging Area'],
            ['git log [--oneline]', 'Xem lịch sử commit từ HEAD'],
          ],
        },
        {
          title: 'Git — Nhánh & Đồ thị DAG',
          items: [
            ['git branch [tên | -d tên]', 'Liệt kê, tạo mới hoặc xóa nhánh'],
            ['git switch [-c] <nhánh>', 'Chuyển nhánh (hoặc tạo + chuyển với -c)'],
            ['git checkout [-b] <nhánh|hash>', 'Chuyển nhánh hoặc detached HEAD tại commit hash'],
            ['git merge <nhánh>', 'Ghép nhánh (Fast-forward, 3-way merge & phát hiện conflict)'],
            ['git rebase <nhánh>', 'Phát lại commit nhánh hiện tại lên đầu nhánh đích'],
            ['git reset [--soft|--mixed|--hard] <ref>', 'Di chuyển nhánh/HEAD (vd: HEAD~1) và quan sát 3 vùng'],
            ['git cherry-pick <hash>', 'Nhặt 1 commit cụ thể áp lên nhánh hiện tại'],
          ],
        },
      ],
    },
  },
  en: {
    topBar: {
      trackLabel: 'Track:',
      trackSelectAria: 'Select learning track',
      comingSoonTrack: 'Python / JS / SQL (Coming soon)',
      modeLabel: 'Mode:',
      modeSelectAria: 'Practice mode',
      sandboxOption: 'Free Sandbox',
      challengesGroupLabel: (completed, total) => `Challenges (${completed}/${total})`,
      undoAria: 'Undo last command',
      resetAria: 'Reset environment',
      helpLabel: 'Commands',
      helpAria: 'Open command reference',
      languageGroupAria: 'Switch interface language',
    },
    challengeBanner: {
      showHint: 'Hint',
      hideHint: 'Hide hint',
      completed: 'Challenge completed!',
      nextChallenge: 'Next challenge',
    },
    terminal: {
      shortcutHint: 'Tab autocomplete · ↑↓ history · Ctrl+L clear',
      placeholder: 'Type a command (e.g. git status, help)...',
      welcomeTitle: (trackName, subtitle) =>
        `GitPlay — ${trackName} Interactive Playground (${subtitle})`,
      welcomeHint: 'Type "help" to view supported commands, or start with "git status".',
      sandboxSubtitle: 'Free Sandbox',
      undoNotice: '# [Undo] Reverted to previous state.',
    },
    visualizer: {
      workingAndStagingTitle: 'Working Tree & Staging Area',
      notInitializedBadge: 'Not initialized',
      cleanBadge: 'Working tree clean',
      previewHint: 'Click any file pill to inspect its virtual contents',
      workingTreeTitle: 'Working Tree',
      stagingAreaTitle: 'Staging Area (Index)',
      noUnstaged: 'No unstaged changes',
      noStaged: 'No staged files',
      closePreviewAria: 'Close file preview',
      emptyFile: '(empty file)',
      deletedFromWorking: '(deleted from Working Tree)',
      stagedDelete: '(staged for deletion)',
      commitCount: (count) => `${count} ${count === 1 ? 'commit' : 'commits'}`,
      legendMain: 'main',
      legendSideBranch: 'branch',
      legendOrphaned: 'orphaned',
      zoomOutAria: 'Zoom out DAG',
      zoomInAria: 'Zoom in DAG',
      emptyDagTitle: 'No commits on the DAG yet.',
      emptyDagHintPrefix: 'Create a file, run',
      emptyDagHintMiddle: 'and',
      emptyDagHintSuffix: 'in the terminal on the left.',
      closeCommitAria: 'Close commit details',
      rootCommit: '(root commit)',
    },
    helpModal: {
      dialogAria: 'Supported command reference',
      title: 'Supported Command Reference',
      subtitle:
        'Everything runs 100% client-side in your browser · Use Tab to autocomplete and ↑/↓ for command history.',
      closeAria: 'Close command reference',
      groups: [
        {
          title: 'Virtual Filesystem (Shell)',
          items: [
            ['ls', 'List files in the Working Tree'],
            ['touch <file>', 'Create a new empty file'],
            ['echo "text" > <file>', 'Overwrite file contents'],
            ['echo "line" >> <file>', 'Append a line to a file'],
            ['cat <file>', 'Print file contents'],
            ['rm <file>', 'Remove a file from the Working Tree'],
            ['clear / Ctrl+L', 'Clear terminal output'],
          ],
        },
        {
          title: 'Git — 3 Areas (Working / Staging / Commit)',
          items: [
            ['git status', 'Inspect Working Tree, Staging Area, and conflicts'],
            ['git add <file | .>', 'Stage changes (or mark conflicted files resolved)'],
            ['git restore [--staged] <file>', 'Discard Working Tree edits or unstage changes'],
            ['git diff [--staged]', 'Show line-by-line differences'],
            ['git commit -m "message"', 'Create a new commit from the Staging Area'],
            ['git log [--oneline]', 'Inspect commit history from HEAD'],
          ],
        },
        {
          title: 'Git — Branches & Commit DAG',
          items: [
            ['git branch [name | -d name]', 'List, create, or delete branches'],
            ['git switch [-c] <branch>', 'Switch branches (or create + switch with -c)'],
            ['git checkout [-b] <branch|hash>', 'Switch branch or enter detached HEAD at a commit'],
            ['git merge <branch>', 'Merge branch (fast-forward, 3-way merge & conflict detection)'],
            ['git rebase <branch>', 'Replay current branch commits onto target branch'],
            ['git reset [--soft|--mixed|--hard] <ref>', 'Move branch/HEAD (e.g. HEAD~1) and observe all 3 areas'],
            ['git cherry-pick <hash>', 'Apply a single commit onto HEAD'],
          ],
        },
      ],
    },
  },
};

export interface LocaleContextValue {
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

export const LocaleContext = createContext<LocaleContextValue>({
  locale: 'vi',
  setLocale: () => {},
});

export function useLocale() {
  const { locale, setLocale } = useContext(LocaleContext);
  return {
    locale,
    setLocale,
    t: UI_STRINGS[locale],
    resolveText: (text: LocalizedText) => resolveLocalizedText(text, locale),
  };
}
