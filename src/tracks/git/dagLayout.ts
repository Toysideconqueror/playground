import { getHeadCommitId, getReachableCommitIds } from './refs';
import type { GitState } from './types';

export interface DagNode {
  id: string;
  shortId: string;
  message: string;
  lane: number;
  col: number;
  x: number;
  y: number;
  color: string;
  orphaned: boolean;
  isHead: boolean;
  isDetachedHead: boolean;
  branches: string[];
  parents: string[];
}

export interface DagEdge {
  id: string;
  fromId: string;
  toId: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  orphaned: boolean;
  isMergeEdge: boolean;
}

export interface DagLayout {
  nodes: DagNode[];
  edges: DagEdge[];
  width: number;
  height: number;
}

const LANE_COLORS = ['#38bdf8', '#a78bfa', '#34d399', '#fbbf24', '#f472b6', '#fb923c'];
const ORPHAN_COLOR = '#64748b';
const COL_GAP = 116;
const LANE_GAP = 88;
const PAD_X = 76;
const PAD_Y = 74;

export function computeDagLayout(state: GitState): DagLayout {
  if (state.commitOrder.length === 0) {
    return { nodes: [], edges: [], width: 420, height: 220 };
  }

  const reachable = getReachableCommitIds(state);
  const headCommitId = getHeadCommitId(state);

  // 1. Compute horizontal column depth
  const colById = new Map<string, number>();
  for (const id of state.commitOrder) {
    const commit = state.commits[id];
    if (!commit) continue;
    let col = 0;
    for (const p of commit.parents) {
      const pCol = colById.get(p);
      if (pCol !== undefined && pCol + 1 > col) {
        col = pCol + 1;
      }
    }
    colById.set(id, col);
  }

  // 2. Assign lanes: main spine gets lane 0, side branches get lanes 1, 2...
  const laneById = new Map<string, number>();
  const occupied = new Set<string>();

  const claimCell = (id: string, preferredLane: number): number => {
    const col = colById.get(id) ?? 0;
    let lane = preferredLane;
    while (occupied.has(`${col}:${lane}`)) {
      lane++;
    }
    occupied.add(`${col}:${lane}`);
    laneById.set(id, lane);
    return lane;
  };

  if (state.branches.main) {
    let cursor: string | undefined = state.branches.main;
    const spine: string[] = [];
    while (cursor && state.commits[cursor] && !laneById.has(cursor)) {
      spine.push(cursor);
      cursor = state.commits[cursor].parents[0];
    }
    for (let i = spine.length - 1; i >= 0; i--) {
      claimCell(spine[i], 0);
    }
  }

  const otherBranches = Object.keys(state.branches)
    .filter((b) => b !== 'main')
    .sort();
  let nextBranchLane = 1;
  for (const branchName of otherBranches) {
    let cursor: string | undefined = state.branches[branchName];
    const lineage: string[] = [];
    while (cursor && state.commits[cursor] && !laneById.has(cursor)) {
      lineage.push(cursor);
      cursor = state.commits[cursor].parents[0];
    }
    if (lineage.length > 0) {
      const assignedLane = nextBranchLane++;
      for (let i = lineage.length - 1; i >= 0; i--) {
        claimCell(lineage[i], assignedLane);
      }
    }
  }

  // Remaining commits (detached HEAD commits and orphaned commits)
  for (const id of state.commitOrder) {
    if (laneById.has(id)) continue;
    const commit = state.commits[id];
    const parentLane =
      commit?.parents[0] !== undefined ? laneById.get(commit.parents[0]) : undefined;
    const isOrphaned = !reachable.has(id);
    const preferred = isOrphaned
      ? Math.max(1, parentLane ?? nextBranchLane)
      : parentLane ?? nextBranchLane;
    claimCell(id, preferred);
  }

  // 3. Map branches per commit
  const branchesByCommit = new Map<string, string[]>();
  for (const [branch, cid] of Object.entries(state.branches)) {
    const list = branchesByCommit.get(cid) ?? [];
    list.push(branch);
    branchesByCommit.set(cid, list);
  }
  for (const list of branchesByCommit.values()) {
    list.sort((a, b) => (a === 'main' ? -1 : b === 'main' ? 1 : a.localeCompare(b)));
  }

  // 4. Construct DagNodes (compute dynamic top padding so lane-0 branch/HEAD badges never clip)
  let maxLane0Stack = 0;
  for (const id of state.commitOrder) {
    if ((laneById.get(id) ?? 0) !== 0) continue;
    const branchCount = (branchesByCommit.get(id) ?? []).length;
    const stack = branchCount + (headCommitId === id ? 1 : 0);
    if (stack > maxLane0Stack) maxLane0Stack = stack;
  }
  const topPad = Math.max(PAD_Y, 26 + maxLane0Stack * 22 + 24);

  const nodes: DagNode[] = [];
  const nodeById = new Map<string, DagNode>();
  let maxCol = 0;
  let maxLane = 0;

  for (const id of state.commitOrder) {
    const commit = state.commits[id];
    if (!commit) continue;
    const col = colById.get(id) ?? 0;
    const lane = laneById.get(id) ?? 0;
    const orphaned = !reachable.has(id);
    maxCol = Math.max(maxCol, col);
    maxLane = Math.max(maxLane, lane);

    const node: DagNode = {
      id,
      shortId: id.slice(0, 7),
      message: commit.message,
      lane,
      col,
      x: PAD_X + col * COL_GAP,
      y: topPad + lane * LANE_GAP,
      color: orphaned ? ORPHAN_COLOR : LANE_COLORS[lane % LANE_COLORS.length],
      orphaned,
      isHead: headCommitId === id,
      isDetachedHead: state.head.type === 'detached' && state.head.commitId === id,
      branches: branchesByCommit.get(id) ?? [],
      parents: commit.parents,
    };
    nodes.push(node);
    nodeById.set(id, node);
  }

  // 5. Construct DagEdges (parent -> child)
  const edges: DagEdge[] = [];
  for (const node of nodes) {
    node.parents.forEach((parentId, index) => {
      const parent = nodeById.get(parentId);
      if (!parent) return;
      edges.push({
        id: `${parentId}->${node.id}`,
        fromId: parentId,
        toId: node.id,
        x1: parent.x,
        y1: parent.y,
        x2: node.x,
        y2: node.y,
        color: node.orphaned ? ORPHAN_COLOR : node.color,
        orphaned: node.orphaned,
        isMergeEdge: index > 0,
      });
    });
  }

  return {
    nodes,
    edges,
    width: Math.max(420, PAD_X * 2 + maxCol * COL_GAP + 40),
    height: Math.max(220, topPad + PAD_Y + maxLane * LANE_GAP + 40),
  };
}
