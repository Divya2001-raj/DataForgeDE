import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock,
  FolderGit2,
  Layers,
  Play,
  Search,
  Sparkles,
} from 'lucide-react';
import { ALL_PROJECT_TECHS, PROJECTS } from '../data/projects';
import { Difficulty, ProjectDefinition } from '../data/types';
import { CompanyLogoRow } from './CompanyLogo';
import { DifficultyText } from './shared';

function ProgressRing({ percent, size = 64 }: { percent: number; size?: number }) {
  const stroke = 5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, percent)) / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={percent === 100 ? 'var(--status-pass)' : 'var(--accent)'}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-300"
        />
      </svg>
      <span className="absolute text-xs font-semibold tabular-nums text-[var(--text-primary)]">
        {percent}%
      </span>
    </div>
  );
}

function ProjectFlowDiagram({ project }: { project: ProjectDefinition }) {
  const layerColor = (layer: ProjectDefinition['flowNodes'][number]['layer']) => {
    switch (layer) {
      case 'bronze':
        return 'border-amber-500/50 bg-amber-500/10 text-amber-300';
      case 'silver':
        return 'border-sky-500/50 bg-sky-500/10 text-sky-300';
      case 'gold':
        return 'border-[var(--accent)]/60 bg-[var(--accent)]/10 text-[var(--accent)]';
      case 'serve':
        return 'border-[var(--status-pass)]/60 bg-[var(--status-pass)]/10 text-[var(--status-pass)]';
      case 'orchestrate':
        return 'border-purple-500/50 bg-purple-500/10 text-purple-300';
      default:
        return 'border-[var(--border-strong)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]';
    }
  };

  return (
    <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-xs font-semibold text-[var(--text-primary)]">Project Architecture</h3>
        <span className="text-[11px] text-[var(--text-muted)]">End-to-end node flow</span>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2 py-2 lg:flex-nowrap">
        {project.flowNodes.map((node, idx) => (
          <React.Fragment key={node.id}>
            <div className={`min-w-[130px] flex-1 rounded-md border px-3 py-2.5 text-center ${layerColor(node.layer)}`}>
              <div className="text-xs font-semibold text-[var(--text-primary)]">{node.label}</div>
              {node.sublabel && (
                <div className="mt-0.5 text-[10px] text-[var(--text-secondary)]">{node.sublabel}</div>
              )}
              <div className="mt-1 text-[9px] uppercase tracking-wider opacity-80">{node.layer}</div>
            </div>
            {idx < project.flowNodes.length - 1 && (
              <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-muted)] hidden lg:block" />
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

export function ProjectsCatalogView({
  projectTaskChecks,
  onToggleTask,
}: {
  projectTaskChecks: Record<string, Record<number, boolean>>;
  onToggleTask: (projectId: string, taskIndex: number) => void;
}) {
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [diffFilter, setDiffFilter] = useState<'All' | Difficulty>('All');
  const [techFilter, setTechFilter] = useState<string>('All');
  const [expandedTask, setExpandedTask] = useState<number | null>(1);

  const selectedProject = useMemo(
    () => PROJECTS.find((p) => p.id === selectedProjectId) ?? null,
    [selectedProjectId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PROJECTS.filter((p) => {
      if (diffFilter !== 'All' && p.difficulty !== diffFilter) return false;
      if (techFilter !== 'All' && !p.techStack.includes(techFilter)) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.techStack.some((t) => t.toLowerCase().includes(q)) ||
        p.companies.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [search, diffFilter, techFilter]);

  const totalTasks = PROJECTS.reduce((acc, p) => acc + p.tasks.length, 0);
  const completedTasks = PROJECTS.reduce((acc, p) => {
    const checks = projectTaskChecks[p.id] ?? {};
    return acc + p.tasks.filter((t) => checks[t.index]).length;
  }, 0);

  if (selectedProject) {
    const checks = projectTaskChecks[selectedProject.id] ?? {};
    const done = selectedProject.tasks.filter((t) => checks[t.index]).length;
    const pct = selectedProject.tasks.length
      ? Math.round((done / selectedProject.tasks.length) * 100)
      : 0;
    const firstIncomplete =
      selectedProject.tasks.find((t) => !checks[t.index])?.index ?? 1;

    return (
      <div className="space-y-5">
        <button
          type="button"
          onClick={() => setSelectedProjectId(null)}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to all 18 Projects
        </button>

        {/* Hero Card */}
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] text-[var(--text-muted)]">{selectedProject.id}</span>
                <DifficultyText difficulty={selectedProject.difficulty} />
                <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                  {selectedProject.category}
                </span>
                <CompanyLogoRow companies={selectedProject.companies} max={4} size={14} showLabels />
              </div>
              <h1 className="text-xl font-semibold text-[var(--text-primary)]">
                {selectedProject.title}
              </h1>
              <p className="text-xs leading-5 text-[var(--text-secondary)]">{selectedProject.summary}</p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {selectedProject.techStack.map((t) => (
                  <span
                    key={t}
                    className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-4 shrink-0">
              <div className="text-center">
                <ProgressRing percent={pct} size={68} />
                <div className="mt-1 text-[10px] tabular-nums text-[var(--text-muted)]">
                  {done}/{selectedProject.tasks.length} tasks
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setExpandedTask(firstIncomplete);
                  document
                    .getElementById(`proj-task-${firstIncomplete}`)
                    ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }}
                className="inline-flex items-center gap-1.5 rounded bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] whitespace-nowrap cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" />
                {done > 0 ? 'Continue building' : 'Start building'}
              </button>
            </div>
          </div>
        </div>

        {/* Project Architecture Flow */}
        <ProjectFlowDiagram project={selectedProject} />

        {/* Metadata Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <Clock className="h-3.5 w-3.5" /> Time to build
            </div>
            <div className="mt-1 text-sm font-semibold text-[var(--text-primary)]">{selectedProject.estimatedHours}</div>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <Sparkles className="h-3.5 w-3.5" /> Level
            </div>
            <div className="mt-1 text-sm font-semibold">
              <DifficultyText difficulty={selectedProject.difficulty} />
            </div>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <Layers className="h-3.5 w-3.5" /> Lesson count
            </div>
            <div className="mt-1 text-sm font-semibold tabular-nums text-[var(--text-primary)]">
              {selectedProject.tasks.length} tasks
            </div>
          </div>
          <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <FolderGit2 className="h-3.5 w-3.5" /> Scope
            </div>
            <div className="mt-1 text-sm font-semibold text-[var(--status-pass)]">
              {selectedProject.endToEnd ? 'End-to-End' : 'Focused'}
            </div>
          </div>
        </div>

        {/* What You'll Build Checklist */}
        <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)]">
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-3">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              What you&apos;ll build
            </h2>
            <span className="text-xs tabular-nums text-[var(--text-secondary)]">
              {done} / {selectedProject.tasks.length} completed (saved locally)
            </span>
          </div>
          <div className="divide-y divide-[var(--border-subtle)]/70">
            {selectedProject.tasks.map((task) => {
              const checked = Boolean(checks[task.index]);
              const isOpen = expandedTask === task.index;
              return (
                <div key={task.index} id={`proj-task-${task.index}`} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onToggleTask(selectedProject.id, task.index)}
                        className={`mt-0.5 shrink-0 cursor-pointer ${
                          checked ? 'text-[var(--status-pass)]' : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                        aria-label={`Mark task ${task.index} ${checked ? 'incomplete' : 'complete'}`}
                      >
                        {checked ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setExpandedTask(isOpen ? null : task.index)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-[var(--text-muted)]">
                            {String(task.index).padStart(2, '0')}
                          </span>
                          <span
                            className={`text-xs font-medium ${
                              checked
                                ? 'line-through text-[var(--text-muted)]'
                                : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {task.title}
                          </span>
                        </div>
                      </button>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] tabular-nums text-[var(--text-muted)]">
                        ~{task.durationMin}m
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandedTask(isOpen ? null : task.index)}
                        className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  {isOpen && (
                    <div className="mt-2.5 ml-6 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 space-y-2">
                      <p className="text-xs leading-5 text-[var(--text-secondary)]">{task.summary}</p>
                      <ul className="list-disc pl-4 space-y-1 text-[11px] text-[var(--text-secondary)]">
                        {task.steps.map((st, idx) => (
                          <li key={idx}>{st}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* What You'll Learn 2-col Grid */}
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">What you&apos;ll learn</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {selectedProject.learnItems.map((item) => (
              <div
                key={item.num}
                className="flex items-start gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-3.5"
              >
                <span className="font-mono text-xs font-bold text-[var(--accent)] tabular-nums shrink-0">
                  {item.num}
                </span>
                <div>
                  <div className="text-xs font-semibold text-[var(--text-primary)]">{item.title}</div>
                  <p className="mt-0.5 text-[11px] leading-4 text-[var(--text-secondary)]">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-lg font-semibold text-[var(--text-primary)]">
            Hands-On Projects ({PROJECTS.length})
          </h1>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            End-to-end Lakehouse, Streaming, Cloud ELT & Orchestration builds across {ALL_PROJECT_TECHS.length} technologies.
          </p>
        </div>
        <div className="text-xs tabular-nums text-[var(--text-secondary)]">
          Tasks completed:{' '}
          <span className="font-semibold text-[var(--accent)]">
            {completedTasks} / {totalTasks}
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects, stacks, or companies..."
            className="w-full rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] py-1.5 pl-8 pr-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
        <select
          value={diffFilter}
          onChange={(e) => setDiffFilter(e.target.value as 'All' | Difficulty)}
          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
        >
          <option value="All">All Difficulties</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>
        <select
          value={techFilter}
          onChange={(e) => setTechFilter(e.target.value)}
          className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
        >
          <option value="All">All Technologies ({ALL_PROJECT_TECHS.length})</option>
          {ALL_PROJECT_TECHS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {/* Project Grid */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((p) => {
          const checks = projectTaskChecks[p.id] ?? {};
          const done = p.tasks.filter((t) => checks[t.index]).length;
          const pct = p.tasks.length ? Math.round((done / p.tasks.length) * 100) : 0;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setSelectedProjectId(p.id);
                setExpandedTask(p.tasks.find((t) => !checks[t.index])?.index ?? 1);
              }}
              className="flex flex-col justify-between gap-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-4 text-left hover:border-[var(--accent)]/60 hover:bg-[var(--bg-panel-hover)] transition-colors cursor-pointer"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">{p.id}</span>
                      <DifficultyText difficulty={p.difficulty} />
                      <span className="text-[10px] text-[var(--text-muted)]">{p.estimatedHours}</span>
                    </div>
                    <h3 className="text-sm font-semibold leading-snug text-[var(--text-primary)]">
                      {p.title}
                    </h3>
                  </div>
                  <ProgressRing percent={pct} size={42} />
                </div>
                <p className="text-[11px] leading-4 text-[var(--text-secondary)] line-clamp-2">
                  {p.summary}
                </p>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap gap-1">
                  {p.techStack.slice(0, 4).map((t) => (
                    <span
                      key={t}
                      className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]"
                    >
                      {t}
                    </span>
                  ))}
                  {p.techStack.length > 4 && (
                    <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                      +{p.techStack.length - 4}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-[var(--border-subtle)]/60">
                  <CompanyLogoRow companies={p.companies} max={3} size={14} />
                  <span className="text-[11px] tabular-nums text-[var(--text-secondary)]">
                    {done}/{p.tasks.length} tasks →
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
