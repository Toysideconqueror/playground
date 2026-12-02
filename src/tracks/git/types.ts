export type FileMap = Record<string, string>;

export interface GitCommit {
  id: string;
  message: string;
  parents: string[];
  tree: FileMap;
  seq: number;
}

export type HeadRef =
  | { type: 'branch'; name: string }
  | { type: 'detached'; commitId: string };

export interface MergeConflictState {
  incomingBranch: string;
  incomingCommitId: string;
  conflictedFiles: string[];
}

export interface GitState {
  initialized: boolean;
  workingDir: FileMap;
  stagingArea: FileMap;
  commits: Record<string, GitCommit>;
  commitOrder: string[];
  branches: Record<string, string>;
  head: HeadRef;
  mergeState: MergeConflictState | null;
  nextSeq: number;
}

export interface WorkingStatus {
  staged: { file: string; kind: 'new' | 'modified' | 'deleted' }[];
  unstaged: { file: string; kind: 'modified' | 'deleted' }[];
  untracked: string[];
  conflicted: string[];
}
