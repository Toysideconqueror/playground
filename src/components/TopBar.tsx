import { GitBranch, HelpCircle, RotateCcw, Undo2 } from 'lucide-react';
import { useLocale } from '../core/i18n';
import type { AnyLearningTrack } from '../core/types';

export interface TopBarProps {
  tracks: AnyLearningTrack[];
  activeTrack: AnyLearningTrack;
  onSelectTrack: (trackId: string) => void;
  selectedModeValue: string; // 'sandbox' | 'challenge:<id>'
  onChangeMode: (value: string) => void;
  completedChallengeIds: string[];
  canUndo: boolean;
  onUndo: () => void;
  onReset: () => void;
  onOpenHelp: () => void;
}

export function TopBar({
  tracks,
  activeTrack,
  onSelectTrack,
  selectedModeValue,
  onChangeMode,
  completedChallengeIds,
  canUndo,
  onUndo,
  onReset,
  onOpenHelp,
}: TopBarProps) {
  const { locale, setLocale, t, resolveText } = useLocale();
  const completedSet = new Set(completedChallengeIds);
  const completedCount = activeTrack.challenges.filter((c) => completedSet.has(c.id)).length;

  return (
    <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-950/90 px-4 py-2.5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-violet-500 text-white shadow-sm shadow-sky-500/20">
            <GitBranch className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tracking-tight text-slate-100">GitPlay</span>
              <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                {activeTrack.runtimeLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="h-5 w-px bg-slate-800" />

        {/* Track Selector (multi-track Coddy-style extensibility) */}
        <label className="flex items-center gap-1.5 text-xs text-slate-400">
          <span className="hidden sm:inline">{t.topBar.trackLabel}</span>
          <select
            aria-label={t.topBar.trackSelectAria}
            value={activeTrack.id}
            onChange={(e) => onSelectTrack(e.target.value)}
            className="rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-100 outline-none focus:border-sky-500"
          >
            {tracks.map((track) => (
              <option key={track.id} value={track.id}>
                {track.name}
              </option>
            ))}
            <option value="__coming_soon__" disabled>
              {t.topBar.comingSoonTrack}
            </option>
          </select>
        </label>

        {/* Mode / Challenge Selector */}
        <label className="flex items-center gap-1.5 text-xs text-slate-400">
          <span className="hidden sm:inline">{t.topBar.modeLabel}</span>
          <select
            aria-label={t.topBar.modeSelectAria}
            value={selectedModeValue}
            onChange={(e) => onChangeMode(e.target.value)}
            className="max-w-[260px] rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-100 outline-none focus:border-sky-500"
          >
            <option value="sandbox">{t.topBar.sandboxOption}</option>
            <optgroup label={t.topBar.challengesGroupLabel(completedCount, activeTrack.challenges.length)}>
              {activeTrack.challenges.map((ch) => (
                <option key={ch.id} value={`challenge:${ch.id}`}>
                  {completedSet.has(ch.id) ? '✓ ' : '○ '}
                  {resolveText(ch.title)}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
      </div>

      {/* Action Buttons + Language Switch */}
      <div className="flex items-center gap-2">
        <div
          role="group"
          aria-label={t.topBar.languageGroupAria}
          className="inline-flex items-center rounded-md border border-slate-700/80 bg-slate-900 p-0.5 text-[11px] font-semibold"
        >
          <button
            type="button"
            aria-pressed={locale === 'vi'}
            onClick={() => setLocale('vi')}
            className={`rounded px-2 py-1 transition ${
              locale === 'vi'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            VI
          </button>
          <button
            type="button"
            aria-pressed={locale === 'en'}
            onClick={() => setLocale('en')}
            className={`rounded px-2 py-1 transition ${
              locale === 'en'
                ? 'bg-sky-500 text-slate-950'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            EN
          </button>
        </div>

        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          aria-label={t.topBar.undoAria}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Undo2 className="h-3.5 w-3.5" />
          <span>Undo</span>
        </button>

        <button
          type="button"
          onClick={onReset}
          aria-label={t.topBar.resetAria}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Reset</span>
        </button>

        <button
          type="button"
          onClick={onOpenHelp}
          aria-label={t.topBar.helpAria}
          className="inline-flex items-center gap-1.5 rounded-md border border-sky-500/40 bg-sky-500/10 px-2.5 py-1.5 text-xs font-medium text-sky-300 transition hover:bg-sky-500/20"
        >
          <HelpCircle className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{t.topBar.helpLabel}</span>
        </button>
      </div>
    </header>
  );
}
