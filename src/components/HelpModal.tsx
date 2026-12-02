import { useEffect } from 'react';
import { X } from 'lucide-react';
import { useLocale } from '../core/i18n';

export interface HelpModalProps {
  open: boolean;
  onClose: () => void;
}

export function HelpModal({ open, onClose }: HelpModalProps) {
  const { t } = useLocale();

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
      aria-label={t.helpModal.dialogAria}
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-700 bg-slate-900 p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-100">{t.helpModal.title}</h2>
            <p className="text-xs text-slate-400">{t.helpModal.subtitle}</p>
          </div>
          <button
            type="button"
            aria-label={t.helpModal.closeAria}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          {t.helpModal.groups.map((group) => (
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
