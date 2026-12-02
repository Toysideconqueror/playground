import { useEffect, useRef, useState } from 'react';
import { Terminal as TerminalIcon } from 'lucide-react';
import { useLocale } from '../core/i18n';
import type { TerminalLine, TerminalLineKind } from '../core/types';

export interface TerminalProps {
  lines: TerminalLine[];
  prompt: string;
  onSubmit: (command: string) => void;
  onClear: () => void;
  getCompletions: (input: string) => string[];
  resetToken?: number;
}

function lineClass(kind: TerminalLineKind): string {
  switch (kind) {
    case 'command':
      return 'text-slate-100 font-semibold';
    case 'stderr':
      return 'text-rose-400';
    case 'info':
      return 'text-sky-300/90';
    case 'success':
      return 'text-emerald-400';
    case 'diff-add':
      return 'text-emerald-300 bg-emerald-500/10 px-1 rounded';
    case 'diff-del':
      return 'text-rose-300 bg-rose-500/10 px-1 rounded';
    default:
      return 'text-slate-200';
  }
}

function longestCommonPrefix(values: string[]): string {
  if (values.length === 0) return '';
  let prefix = values[0];
  for (let i = 1; i < values.length; i++) {
    while (!values[i].startsWith(prefix) && prefix.length > 0) {
      prefix = prefix.slice(0, -1);
    }
  }
  return prefix;
}

export function Terminal({
  lines,
  prompt,
  onSubmit,
  onClear,
  getCompletions,
  resetToken,
}: TerminalProps) {
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState<number>(-1);
  const [draft, setDraft] = useState('');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const { t } = useLocale();

  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (resetToken === undefined) return;
    setInput('');
    setSuggestions([]);
    setHistoryIdx(-1);
    setDraft('');
  }, [resetToken]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView?.({ block: 'end' });
  }, [lines, suggestions]);

  const handleSubmit = (raw: string) => {
    const trimmed = raw.trim();
    if (trimmed) {
      setHistory((prev) => [...prev, trimmed]);
    }
    setHistoryIdx(-1);
    setDraft('');
    setSuggestions([]);
    setInput('');
    onSubmit(raw);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmit(input);
      return;
    }

    if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      setSuggestions([]);
      onClear();
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const matches = getCompletions(input);
      if (matches.length === 1) {
        setInput(matches[0]);
        setSuggestions([]);
      } else if (matches.length > 1) {
        const lcp = longestCommonPrefix(matches);
        if (lcp.length > input.length) {
          setInput(lcp);
        }
        setSuggestions(matches.slice(0, 8));
      } else {
        setSuggestions([]);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length === 0) return;
      if (historyIdx === -1) {
        setDraft(input);
        const nextIdx = history.length - 1;
        setHistoryIdx(nextIdx);
        setInput(history[nextIdx]);
      } else if (historyIdx > 0) {
        const nextIdx = historyIdx - 1;
        setHistoryIdx(nextIdx);
        setInput(history[nextIdx]);
      }
      setSuggestions([]);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIdx === -1) return;
      if (historyIdx < history.length - 1) {
        const nextIdx = historyIdx + 1;
        setHistoryIdx(nextIdx);
        setInput(history[nextIdx]);
      } else {
        setHistoryIdx(-1);
        setInput(draft);
      }
      setSuggestions([]);
    }
  };

  return (
    <div
      className="flex h-full min-h-0 flex-col bg-[#0a0f1d] font-mono text-sm"
      onClick={() => {
        if (!window.getSelection()?.toString()) {
          inputRef.current?.focus();
        }
      }}
    >
      <div className="flex shrink-0 items-center justify-between border-b border-slate-800/90 bg-slate-900/80 px-3.5 py-2 text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <TerminalIcon className="h-3.5 w-3.5 text-emerald-400" />
          <span className="font-sans font-medium text-slate-200">Terminal</span>
        </div>
        <span className="hidden font-sans text-[11px] text-slate-500 sm:inline">
          {t.terminal.shortcutHint}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-3 leading-relaxed">
        {lines.map((line, index) => (
          <div
            key={index}
            className={`whitespace-pre-wrap break-words ${lineClass(line.kind)}`}
          >
            {line.text || '\u00A0'}
          </div>
        ))}

        <div className="mt-1 flex items-center gap-2">
          <span className="shrink-0 select-none font-semibold text-emerald-400">
            {prompt}
          </span>
          <input
            ref={inputRef}
            type="text"
            aria-label="Terminal command input"
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              if (suggestions.length > 0) setSuggestions([]);
            }}
            onKeyDown={handleKeyDown}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder={t.terminal.placeholder}
            className="w-full bg-transparent text-slate-100 placeholder-slate-600 outline-none"
          />
        </div>

        {suggestions.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-800/70 pt-2">
            {suggestions.map((item) => (
              <button
                key={item}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setInput(item);
                  setSuggestions([]);
                  inputRef.current?.focus();
                }}
                className="rounded border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-xs text-sky-300 transition hover:border-sky-500 hover:bg-slate-800"
              >
                {item}
              </button>
            ))}
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </div>
  );
}
