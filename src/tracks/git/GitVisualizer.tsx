import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  GitBranch,
  GitCommitHorizontal,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useLocale } from '../../core/i18n';
import { computeDagLayout } from './dagLayout';
import { computeWorkingStatus } from './refs';
import type { GitState } from './types';

export interface GitVisualizerProps {
  state: GitState;
  lastCommand?: string;
}

type PreviewTarget =
  | { source: 'working'; file: string }
  | { source: 'staged'; file: string }
  | { source: 'commit'; file: string; commitId: string };

export function GitVisualizer({ state }: GitVisualizerProps) {
  const { t } = useLocale();
  const [selectedCommitId, setSelectedCommitId] = useState<string | null>(null);
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);
  const [zoom, setZoom] = useState(1);

  const status = useMemo(() => computeWorkingStatus(state), [state]);
  const layout = useMemo(() => computeDagLayout(state), [state]);

  const isClean =
    status.staged.length === 0 &&
    status.unstaged.length === 0 &&
    status.untracked.length === 0 &&
    status.conflicted.length === 0;

  const selectedCommit = selectedCommitId ? state.commits[selectedCommitId] ?? null : null;
  const selectedNode = selectedCommit
    ? layout.nodes.find((n) => n.id === selectedCommit.id) ?? null
    : null;

  const togglePreview = (target: PreviewTarget) => {
    setPreviewTarget((prev) =>
      prev &&
      prev.source === target.source &&
      prev.file === target.file &&
      (prev.source !== 'commit' || (target.source === 'commit' && prev.commitId === target.commitId))
        ? null
        : target
    );
  };

  const previewFile = useMemo<{ name: string; content: string } | null>(() => {
    if (!previewTarget) return null;
    if (previewTarget.source === 'working') {
      const stillVisible =
        status.conflicted.includes(previewTarget.file) ||
        status.untracked.includes(previewTarget.file) ||
        status.unstaged.some((u) => u.file === previewTarget.file);
      if (!stillVisible) return null;
      return {
        name: `${previewTarget.file} (Working Tree)`,
        content:
          previewTarget.file in state.workingDir
            ? state.workingDir[previewTarget.file]
            : t.visualizer.deletedFromWorking,
      };
    }
    if (previewTarget.source === 'staged') {
      const stillStaged = status.staged.some((s) => s.file === previewTarget.file);
      if (!stillStaged) return null;
      return {
        name: `${previewTarget.file} (Staging Area)`,
        content:
          previewTarget.file in state.stagingArea
            ? state.stagingArea[previewTarget.file]
            : t.visualizer.stagedDelete,
      };
    }
    const commit = state.commits[previewTarget.commitId];
    if (!commit || !(previewTarget.file in commit.tree)) return null;
    return {
      name: `${previewTarget.file} @ ${commit.id}`,
      content: commit.tree[previewTarget.file],
    };
  }, [previewTarget, state, status, t.visualizer.deletedFromWorking, t.visualizer.stagedDelete]);

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0b1120]">
      {/* Working Tree & Staging Area Strip */}
      <div className="shrink-0 border-b border-slate-800/90 bg-slate-900/70 px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-300 uppercase">
            <FileText className="h-3.5 w-3.5 text-sky-400" />
            <span>{t.visualizer.workingAndStagingTitle}</span>
          </div>
          {!state.initialized ? (
            <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs text-amber-300">
              {t.visualizer.notInitializedBadge}
            </span>
          ) : isClean ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs text-emerald-300">
              <CheckCircle2 className="h-3 w-3" />
              {t.visualizer.cleanBadge}
            </span>
          ) : (
            <span className="text-xs text-slate-400">{t.visualizer.previewHint}</span>
          )}
        </div>

        {!isClean && (
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {/* Working Tree box */}
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
              <div className="mb-1.5 text-[11px] font-medium text-slate-400">
                {t.visualizer.workingTreeTitle}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {status.conflicted.map((file) => (
                  <button
                    key={`conf-${file}`}
                    type="button"
                    onClick={() => togglePreview({ source: 'working', file })}
                    className="inline-flex items-center gap-1 rounded border border-rose-500/50 bg-rose-500/15 px-2 py-0.5 font-mono text-xs text-rose-200 hover:bg-rose-500/25"
                  >
                    <AlertTriangle className="h-3 w-3 text-rose-400" />
                    {file}
                    <span className="text-[10px] text-rose-300/90">conflict</span>
                  </button>
                ))}
                {status.unstaged.map((item) => (
                  <button
                    key={`un-${item.file}`}
                    type="button"
                    onClick={() => togglePreview({ source: 'working', file: item.file })}
                    className="inline-flex items-center gap-1 rounded border border-orange-500/40 bg-orange-500/15 px-2 py-0.5 font-mono text-xs text-orange-200 hover:bg-orange-500/25"
                  >
                    {item.file}
                    <span className="text-[10px] text-orange-300/80">{item.kind}</span>
                  </button>
                ))}
                {status.untracked.map((file) => (
                  <button
                    key={`ut-${file}`}
                    type="button"
                    onClick={() => togglePreview({ source: 'working', file })}
                    className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/15 px-2 py-0.5 font-mono text-xs text-amber-200 hover:bg-amber-500/25"
                  >
                    {file}
                    <span className="text-[10px] text-amber-300/80">untracked</span>
                  </button>
                ))}
                {status.conflicted.length === 0 &&
                  status.unstaged.length === 0 &&
                  status.untracked.length === 0 && (
                    <span className="text-xs text-slate-500">{t.visualizer.noUnstaged}</span>
                  )}
              </div>
            </div>

            {/* Staging Area box */}
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
              <div className="mb-1.5 text-[11px] font-medium text-slate-400">
                {t.visualizer.stagingAreaTitle}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {status.staged.map((item) => (
                  <button
                    key={`st-${item.file}`}
                    type="button"
                    onClick={() => togglePreview({ source: 'staged', file: item.file })}
                    className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-xs text-emerald-200 hover:bg-emerald-500/25"
                  >
                    {item.file}
                    <span className="text-[10px] text-emerald-300/80">{item.kind}</span>
                  </button>
                ))}
                {status.staged.length === 0 && (
                  <span className="text-xs text-slate-500">{t.visualizer.noStaged}</span>
                )}
              </div>
            </div>
          </div>
        )}

        {previewFile && (
          <div className="mt-2.5 rounded-lg border border-slate-700/80 bg-slate-950 p-2.5 font-mono text-xs">
            <div className="mb-1 flex items-center justify-between text-slate-400">
              <span className="font-semibold text-sky-300">{previewFile.name}</span>
              <button
                type="button"
                aria-label={t.visualizer.closePreviewAria}
                onClick={() => setPreviewTarget(null)}
                className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <pre className="max-h-28 overflow-auto whitespace-pre-wrap text-slate-200">
              {previewFile.content || t.visualizer.emptyFile}
            </pre>
          </div>
        )}
      </div>

      {/* Commit DAG Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-slate-800/80 bg-slate-900/40 px-4 py-2 text-xs text-slate-400">
        <div className="flex items-center gap-2 font-semibold tracking-wide text-slate-300 uppercase">
          <GitBranch className="h-3.5 w-3.5 text-violet-400" />
          <span>Commit DAG</span>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] font-normal normal-case text-slate-400">
            {t.visualizer.commitCount(layout.nodes.length)}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-3 text-[11px] lg:flex">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-400" />
              {t.visualizer.legendMain}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-violet-400" />
              {t.visualizer.legendSideBranch}
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-full border border-dashed border-slate-400 bg-slate-600/40" />
              {t.visualizer.legendOrphaned}
            </span>
          </div>

          <div className="flex items-center gap-1 rounded border border-slate-800 bg-slate-900 px-1 py-0.5">
            <button
              type="button"
              aria-label={t.visualizer.zoomOutAria}
              onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
              className="rounded p-1 hover:bg-slate-800 hover:text-slate-200"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="px-1.5 font-mono text-[11px] text-slate-300 hover:text-white"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              aria-label={t.visualizer.zoomInAria}
              onClick={() => setZoom((z) => Math.min(1.5, Number((z + 0.15).toFixed(2))))}
              className="rounded p-1 hover:bg-slate-800 hover:text-slate-200"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Interactive SVG DAG Canvas */}
      <div
        className="relative min-h-0 flex-1 overflow-auto p-4"
        style={{
          backgroundImage: 'radial-gradient(rgba(148, 163, 184, 0.12) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      >
        {layout.nodes.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-sm text-slate-400">
            <GitCommitHorizontal className="h-8 w-8 text-slate-600" />
            <p>{t.visualizer.emptyDagTitle}</p>
            <p className="text-xs text-slate-500">
              {t.visualizer.emptyDagHintPrefix}{' '}
              <code className="text-sky-300">git add</code> {t.visualizer.emptyDagHintMiddle}{' '}
              <code className="text-sky-300">git commit -m &quot;...&quot;</code>{' '}
              {t.visualizer.emptyDagHintSuffix}
            </p>
          </div>
        ) : (
          <svg
            width={layout.width * zoom}
            height={layout.height * zoom}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="block overflow-visible"
            role="img"
            aria-label="Git Commit DAG"
          >
            {/* Edges (parent -> child) */}
            {layout.edges.map((edge) => {
              const midX = (edge.x1 + edge.x2) / 2;
              const pathD = `M ${edge.x1} ${edge.y1} C ${midX} ${edge.y1}, ${midX} ${edge.y2}, ${edge.x2} ${edge.y2}`;
              return (
                <path
                  key={edge.id}
                  d={pathD}
                  fill="none"
                  stroke={edge.color}
                  strokeWidth={edge.orphaned ? 2 : 2.75}
                  strokeDasharray={edge.orphaned ? '6 4' : undefined}
                  opacity={edge.orphaned ? 0.45 : 0.85}
                />
              );
            })}

            {/* Commit Nodes */}
            {layout.nodes.map((node) => {
              const isSelected = selectedCommitId === node.id;
              const truncatedMsg =
                node.message.length > 18 ? `${node.message.slice(0, 17)}…` : node.message;

              return (
                <g
                  key={node.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Commit ${node.shortId}: ${node.message}`}
                  onClick={() =>
                    setSelectedCommitId((prev) => (prev === node.id ? null : node.id))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedCommitId((prev) => (prev === node.id ? null : node.id));
                    }
                  }}
                  className="cursor-pointer outline-none"
                  opacity={node.orphaned ? 0.55 : 1}
                >
                  {/* HEAD halo ring */}
                  {node.isHead && (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={24}
                      fill="none"
                      stroke="#34d399"
                      strokeWidth={2}
                      strokeDasharray="4 3"
                      opacity={0.85}
                    />
                  )}

                  {/* Selected ring */}
                  {isSelected && (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={21}
                      fill="none"
                      stroke="#f8fafc"
                      strokeWidth={2}
                    />
                  )}

                  {/* Commit circle */}
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={16}
                    fill="#0f172a"
                    stroke={node.color}
                    strokeWidth={3}
                    strokeDasharray={node.orphaned ? '4 2' : undefined}
                  />

                  {/* Short hash inside / center */}
                  <text
                    x={node.x}
                    y={node.y + 3.5}
                    textAnchor="middle"
                    fill="#e2e8f0"
                    fontSize={9}
                    fontFamily="ui-monospace, monospace"
                    fontWeight={600}
                  >
                    {node.shortId.slice(0, 4)}
                  </text>

                  {/* Commit message below node */}
                  <text
                    x={node.x}
                    y={node.y + 33}
                    textAnchor="middle"
                    fill={node.orphaned ? '#94a3b8' : '#cbd5e1'}
                    fontSize={11}
                    fontFamily="system-ui, sans-serif"
                  >
                    {truncatedMsg}
                  </text>

                  {/* Branch & HEAD labels above node */}
                  <g transform={`translate(${node.x}, ${node.y - 26})`}>
                    {node.branches.map((branch, idx) => {
                      const isCurrentBranch =
                        node.isHead &&
                        state.head.type === 'branch' &&
                        state.head.name === branch;
                      const badgeY = -idx * 22 - 14;
                      const badgeW = Math.max(46, branch.length * 7.2 + 16);
                      return (
                        <g key={branch} transform={`translate(0, ${badgeY})`}>
                          <rect
                            x={-badgeW / 2}
                            y={-9}
                            width={badgeW}
                            height={18}
                            rx={5}
                            fill={isCurrentBranch ? '#065f46' : '#1e293b'}
                            stroke={isCurrentBranch ? '#34d399' : node.color}
                            strokeWidth={1.2}
                          />
                          <text
                            x={0}
                            y={3.5}
                            textAnchor="middle"
                            fill={isCurrentBranch ? '#a7f3d0' : '#f1f5f9'}
                            fontSize={10.5}
                            fontFamily="ui-monospace, monospace"
                            fontWeight={600}
                          >
                            {branch}
                          </text>
                        </g>
                      );
                    })}

                    {node.isHead && (
                      <g
                        transform={`translate(0, ${-node.branches.length * 22 - 14})`}
                      >
                        <rect
                          x={node.isDetachedHead ? -42 : -24}
                          y={-9}
                          width={node.isDetachedHead ? 84 : 48}
                          height={18}
                          rx={9}
                          fill={node.isDetachedHead ? '#78350f' : '#0284c7'}
                          stroke={node.isDetachedHead ? '#fbbf24' : '#7dd3fc'}
                          strokeWidth={1.2}
                        />
                        <text
                          x={0}
                          y={3.5}
                          textAnchor="middle"
                          fill="#f8fafc"
                          fontSize={10}
                          fontFamily="ui-monospace, monospace"
                          fontWeight={700}
                        >
                          {node.isDetachedHead ? 'HEAD (detached)' : 'HEAD'}
                        </text>
                      </g>
                    )}
                  </g>
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* Commit Inspector Drawer */}
      {selectedCommit && (
        <div className="shrink-0 border-t border-slate-800 bg-slate-900/95 px-4 py-3 text-xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono font-semibold text-sky-300">
                  {selectedCommit.id}
                </span>
                <span className="font-medium text-slate-100">{selectedCommit.message}</span>
                {selectedNode?.orphaned && (
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-400">
                    orphaned
                  </span>
                )}
              </div>
              <div className="mt-1 text-slate-400">
                Parents:{' '}
                <span className="font-mono text-slate-300">
                  {selectedCommit.parents.length > 0
                    ? selectedCommit.parents.join(', ')
                    : t.visualizer.rootCommit}
                </span>
              </div>
            </div>
            <button
              type="button"
              aria-label={t.visualizer.closeCommitAria}
              onClick={() => setSelectedCommitId(null)}
              className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="text-slate-500">Snapshot files:</span>
            {Object.keys(selectedCommit.tree)
              .sort()
              .map((file) => (
                <button
                  key={file}
                  type="button"
                  onClick={() =>
                    togglePreview({
                      source: 'commit',
                      file,
                      commitId: selectedCommit.id,
                    })
                  }
                  className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-200 hover:border-sky-500"
                >
                  {file}
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
