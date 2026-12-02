import { useEffect } from 'react';
import { X } from 'lucide-react';

export interface HelpModalProps {
  open: boolean;
  onClose: () => void;
}

const GROUPS = [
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
];

export function HelpModal({ open, onClose }: HelpModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Tra cứu câu lệnh hỗ trợ"
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-100">Tra cứu câu lệnh hỗ trợ</h2>
            <p className="text-xs text-slate-400">
              Toàn bộ lệnh chạy 100% trên trình duyệt · Dùng phím Tab để gợi ý, ↑/↓ để gọi lại lệnh cũ.
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng bảng tra cứu"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          {GROUPS.map((group) => (
            <div key={group.title}>
              <h3 className="mb-2 text-xs font-semibold tracking-wide text-sky-400 uppercase">
                {group.title}
              </h3>
              <div className="divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-slate-950/60">
                {group.items.map(([cmd, desc]) => (
                  <div
                    key={cmd}
                    className="grid gap-1 px-3 py-2 text-xs sm:grid-cols-[220px_1fr] sm:items-center"
                  >
                    <code className="font-mono font-semibold text-emerald-300">{cmd}</code>
                    <span className="text-slate-300">{desc}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
