import { useEffect, useMemo, useState } from 'react';
import { createHistory, pushHistory, resetHistory, undoHistory } from '../core/history';
import {
  LocaleContext,
  UI_STRINGS,
  loadLocale,
  resolveLocalizedText,
  saveLocale,
  type Locale,
} from '../core/i18n';
import { loadCompletedChallenges, markChallengeCompleted } from '../core/storage';
import type { AnyLearningTrack, TerminalLine } from '../core/types';
import { ChallengeBanner } from './ChallengeBanner';
import { HelpModal } from './HelpModal';
import { Terminal } from './Terminal';
import { TopBar } from './TopBar';

export interface PlaygroundShellProps {
  tracks: AnyLearningTrack[];
  initialTrackId: string;
}

function welcomeLines(trackName: string, subtitle: string, locale: Locale): TerminalLine[] {
  const strings = UI_STRINGS[locale].terminal;
  return [
    { text: strings.welcomeTitle(trackName, subtitle), kind: 'info' },
    { text: strings.welcomeHint, kind: 'info' },
  ];
}

export function PlaygroundShell({ tracks, initialTrackId }: PlaygroundShellProps) {
  const [locale, setLocaleState] = useState<Locale>(() => loadLocale());
  const [activeTrackId, setActiveTrackId] = useState(initialTrackId);
  const activeTrack = useMemo(
    () => tracks.find((t) => t.id === activeTrackId) ?? tracks[0],
    [tracks, activeTrackId]
  );

  const [selectedModeValue, setSelectedModeValue] = useState<string>('sandbox');
  const [history, setHistory] = useState(() =>
    createHistory(activeTrack.engine.createSandboxState())
  );
  const [lines, setLines] = useState<TerminalLine[]>(() =>
    welcomeLines(activeTrack.name, UI_STRINGS[loadLocale()].terminal.sandboxSubtitle, loadLocale())
  );
  const [lastCommand, setLastCommand] = useState<string | undefined>(undefined);
  const [completedIds, setCompletedIds] = useState<string[]>(() =>
    loadCompletedChallenges(activeTrack.id)
  );
  const [helpOpen, setHelpOpen] = useState(false);
  const [sessionEpoch, setSessionEpoch] = useState(0);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = (next: Locale) => {
    saveLocale(next);
    setLocaleState(next);
  };

  const activeChallenge = useMemo(() => {
    if (!selectedModeValue.startsWith('challenge:')) return null;
    const challengeId = selectedModeValue.slice('challenge:'.length);
    return activeTrack.challenges.find((c) => c.id === challengeId) ?? null;
  }, [activeTrack, selectedModeValue]);

  const activeChallengeIndex = activeChallenge
    ? activeTrack.challenges.findIndex((c) => c.id === activeChallenge.id)
    : -1;

  const validation = useMemo(
    () => (activeChallenge ? activeChallenge.validate(history.present) : null),
    [activeChallenge, history.present]
  );

  const loadMode = (track: AnyLearningTrack, modeValue: string) => {
    setSelectedModeValue(modeValue);
    setLastCommand(undefined);
    setSessionEpoch((n) => n + 1);
    if (modeValue.startsWith('challenge:')) {
      const cid = modeValue.slice('challenge:'.length);
      const ch = track.challenges.find((c) => c.id === cid);
      if (ch) {
        setHistory(resetHistory(ch.createInitialState()));
        setLines(welcomeLines(track.name, resolveLocalizedText(ch.title, locale), locale));
        return;
      }
    }
    setHistory(resetHistory(track.engine.createSandboxState()));
    setLines(welcomeLines(track.name, UI_STRINGS[locale].terminal.sandboxSubtitle, locale));
  };

  const handleSelectTrack = (trackId: string) => {
    const nextTrack = tracks.find((t) => t.id === trackId);
    if (!nextTrack) return;
    setActiveTrackId(nextTrack.id);
    setCompletedIds(loadCompletedChallenges(nextTrack.id));
    loadMode(nextTrack, 'sandbox');
  };

  const handleSubmitCommand = (rawInput: string) => {
    const prompt = activeTrack.engine.getPrompt(history.present);
    const trimmed = rawInput.trim();
    if (!trimmed) {
      setLines((prev) => [...prev, { text: prompt, kind: 'command' }]);
      return;
    }

    const result = activeTrack.engine.execute(history.present, rawInput);
    setLastCommand(trimmed);

    if (result.output.clearScreen) {
      setLines([]);
    } else {
      setLines((prev) => [
        ...prev,
        { text: `${prompt} ${rawInput}`, kind: 'command' },
        ...result.output.lines,
      ]);
    }

    if (result.mutatesState) {
      setHistory((prev) => pushHistory(prev, result.nextState));
      if (activeChallenge) {
        const nextValidation = activeChallenge.validate(result.nextState);
        if (nextValidation.passed) {
          const updated = markChallengeCompleted(activeTrack.id, activeChallenge.id);
          setCompletedIds(updated);
        }
      }
    }
  };

  const handleUndo = () => {
    setHistory((prev) => undoHistory(prev));
    setLines((prev) => [
      ...prev,
      { text: UI_STRINGS[locale].terminal.undoNotice, kind: 'info' },
    ]);
  };

  const handleReset = () => {
    loadMode(activeTrack, selectedModeValue);
  };

  const handleNextChallenge = () => {
    if (activeChallengeIndex >= 0 && activeChallengeIndex + 1 < activeTrack.challenges.length) {
      const next = activeTrack.challenges[activeChallengeIndex + 1];
      loadMode(activeTrack, `challenge:${next.id}`);
    }
  };

  const Visualizer = activeTrack.Visualizer;

  return (
    <LocaleContext.Provider value={{ locale, setLocale }}>
      <div className="flex h-screen flex-col overflow-hidden bg-[#0b1120] text-slate-100">
        <TopBar
          tracks={tracks}
          activeTrack={activeTrack}
          onSelectTrack={handleSelectTrack}
          selectedModeValue={selectedModeValue}
          onChangeMode={(val) => loadMode(activeTrack, val)}
          completedChallengeIds={completedIds}
          canUndo={history.past.length > 0}
          onUndo={handleUndo}
          onReset={handleReset}
          onOpenHelp={() => setHelpOpen(true)}
        />

        <main className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[44%_56%]">
          {/* Left Pane: Challenge Instructions (if active) + Interactive Terminal */}
          <div className="flex min-h-0 flex-col border-b border-slate-800 lg:border-r lg:border-b-0">
            {activeChallenge && validation && (
              <ChallengeBanner
                key={activeChallenge.id}
                challenge={activeChallenge}
                validation={validation}
                hasNextChallenge={
                  activeChallengeIndex >= 0 &&
                  activeChallengeIndex + 1 < activeTrack.challenges.length
                }
                onNextChallenge={handleNextChallenge}
              />
            )}
            <div className="min-h-0 flex-1">
              <Terminal
                lines={lines}
                prompt={activeTrack.engine.getPrompt(history.present)}
                onSubmit={handleSubmitCommand}
                onClear={() => setLines([])}
                getCompletions={(input) =>
                  activeTrack.engine.getCompletions(history.present, input)
                }
                resetToken={sessionEpoch}
              />
            </div>
          </div>

          {/* Right Pane: Track Visualizer (Working/Staging + Commit DAG for Git) */}
          <div className="min-h-0">
            <Visualizer
              key={`${activeTrack.id}:${selectedModeValue}:${sessionEpoch}`}
              state={history.present}
              lastCommand={lastCommand}
            />
          </div>
        </main>

        <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      </div>
    </LocaleContext.Provider>
  );
}
