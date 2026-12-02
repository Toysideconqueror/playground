import type { ComponentType } from 'react';
import type { LocalizedText } from './i18n';

export type TrackId = string;
export type TrackMode = 'sandbox' | 'challenge';

export type TerminalLineKind =
  | 'stdout'
  | 'stderr'
  | 'info'
  | 'command'
  | 'success'
  | 'diff-add'
  | 'diff-del';

export interface TerminalLine {
  text: string;
  kind: TerminalLineKind;
}

export interface ExecutionOutput {
  lines: TerminalLine[];
  exitCode: number;
  clearScreen?: boolean;
}

export interface ExecuteResult<TState> {
  nextState: TState;
  output: ExecutionOutput;
  mutatesState: boolean;
}

export interface ChecklistItem {
  label: LocalizedText;
  done: boolean;
}

export interface ValidationResult {
  passed: boolean;
  checklist: ChecklistItem[];
}

export interface ChallengeDefinition<TState> {
  id: string;
  title: LocalizedText;
  summary: LocalizedText;
  instructions: LocalizedText[];
  hints: LocalizedText[];
  createInitialState: () => TState;
  validate: (state: TState) => ValidationResult;
}

export interface TrackEngine<TState> {
  createSandboxState: () => TState;
  execute: (state: TState, rawInput: string) => ExecuteResult<TState>;
  getPrompt: (state: TState) => string;
  getCompletions: (state: TState, input: string) => string[];
}

export interface LearningTrack<TState> {
  id: TrackId;
  name: string;
  description: LocalizedText;
  runtimeLabel: string;
  engine: TrackEngine<TState>;
  challenges: ChallengeDefinition<TState>[];
  Visualizer: ComponentType<{ state: TState; lastCommand?: string }>;
}

// Type-erased handle for heterogeneous track registry and PlaygroundShell
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyLearningTrack = LearningTrack<any>;
