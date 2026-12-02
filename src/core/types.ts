import type { ComponentType } from 'react';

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
  label: string;
  done: boolean;
}

export interface ValidationResult {
  passed: boolean;
  checklist: ChecklistItem[];
}

export interface ChallengeDefinition<TState> {
  id: string;
  title: string;
  summary: string;
  instructions: string[];
  hints: string[];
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
  description: string;
  runtimeLabel: string;
  engine: TrackEngine<TState>;
  challenges: ChallengeDefinition<TState>[];
  Visualizer: ComponentType<{ state: TState; lastCommand?: string }>;
}

// Type-erased handle for heterogeneous track registry and PlaygroundShell
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyLearningTrack = LearningTrack<any>;
