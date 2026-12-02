import { useState } from 'react';
import { ArrowRight, CheckCircle2, Circle, Lightbulb, Trophy } from 'lucide-react';
import { useLocale } from '../core/i18n';
import type { ChallengeDefinition, ValidationResult } from '../core/types';

export interface ChallengeBannerProps<TState> {
  challenge: ChallengeDefinition<TState>;
  validation: ValidationResult;
  hasNextChallenge: boolean;
  onNextChallenge: () => void;
}

export function ChallengeBanner<TState>({
  challenge,
  validation,
  hasNextChallenge,
  onNextChallenge,
}: ChallengeBannerProps<TState>) {
  const [showHint, setShowHint] = useState(false);
  const { t, resolveText } = useLocale();

  return (
    <section className="shrink-0 border-b border-slate-800 bg-slate-900/90 px-4 py-3 text-xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">{resolveText(challenge.title)}</h2>
          <p className="mt-0.5 leading-relaxed text-slate-300">{resolveText(challenge.summary)}</p>
        </div>

        {challenge.hints.length > 0 && (
          <button
            type="button"
            onClick={() => setShowHint((v) => !v)}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-300 transition hover:bg-amber-500/20"
          >
            <Lightbulb className="h-3.5 w-3.5" />
            <span>{showHint ? t.challengeBanner.hideHint : t.challengeBanner.showHint}</span>
          </button>
        )}
      </div>

      {/* Step-by-step instructions */}
      {challenge.instructions.length > 0 && (
        <ol className="mt-2 list-decimal space-y-0.5 pl-4 text-[11px] text-slate-400">
          {challenge.instructions.map((step, idx) => (
            <li key={idx}>{resolveText(step)}</li>
          ))}
        </ol>
      )}

      {/* Live checklist */}
      <ul className="mt-2.5 space-y-1.5">
        {validation.checklist.map((item, idx) => {
          const label = resolveText(item.label);
          return (
            <li
              key={idx}
              className={`flex items-center gap-2 ${
                item.done ? 'text-emerald-300' : 'text-slate-300'
              }`}
            >
              {item.done ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              ) : (
                <Circle className="h-3.5 w-3.5 shrink-0 text-slate-600" />
              )}
              <span className={item.done ? 'line-through opacity-85' : ''}>{label}</span>
            </li>
          );
        })}
      </ul>

      {showHint && (
        <div className="mt-2.5 space-y-1 rounded-lg border border-amber-500/25 bg-amber-500/5 p-2.5 text-amber-200/90">
          {challenge.hints.map((hint, idx) => (
            <p key={idx} className="leading-relaxed">
              • {resolveText(hint)}
            </p>
          ))}
        </div>
      )}

      {validation.passed && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2">
          <div className="flex items-center gap-2 font-semibold text-emerald-300">
            <Trophy className="h-4 w-4 text-emerald-400" />
            <span>{t.challengeBanner.completed}</span>
          </div>
          {hasNextChallenge && (
            <button
              type="button"
              onClick={onNextChallenge}
              className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-2.5 py-1 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              <span>{t.challengeBanner.nextChallenge}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
