import React, { useMemo, useState } from 'react';
import {
  DEFAULT_CLOUD_ENGINEER_STAGES,
  GOOGLE_DE_16_STAGES,
  TIER1_COMPANIES,
  Tier1CompanySpec,
} from '../data/careerTracks';
import { ALL_QUESTIONS, QUESTIONS_BY_TRACK } from '../data/questions';
import {
  CloudStageConfigItem,
  Question,
  TrackId,
  UserProgressState,
} from '../types/platform';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Building2,
  CheckCircle2,
  Circle,
  Compass,
  Layers,
  RotateCcw,
  Sliders,
} from 'lucide-react';

interface CareerTracksViewProps {
  initialSubTab?: 'tier1' | 'google-de' | 'google-ce';
  progress: UserProgressState;
  onToggleCareerStage: (stageId: string) => void;
  onSaveCloudStagesConfig: (config: CloudStageConfigItem[]) => void;
  onOpenTrack: (trackId: TrackId) => void;
  onOpenQuestion: (question: Question) => void;
  onOpenCompanyBank: (companyName?: string) => void;
}

const PILLARS: Array<CloudStageConfigItem['pillar'] | 'ALL'> = [
  'ALL',
  'Data Pipelines & Streaming',
  'Warehousing & Analytics',
  'AI/ML & Vertex AI',
  'Cloud Architecture & Governance',
  'Customer Solutioning & Behavioral',
];

export const CareerTracksView: React.FC<CareerTracksViewProps> = ({
  initialSubTab = 'tier1',
  progress,
  onToggleCareerStage,
  onSaveCloudStagesConfig,
  onOpenTrack,
  onOpenQuestion,
  onOpenCompanyBank,
}) => {
  const [subTab, setSubTab] = useState<'tier1' | 'google-de' | 'google-ce'>(initialSubTab);
  const [compareIds, setCompareIds] = useState<string[]>(['google', 'snowflake', 'databricks', 'amazon']);
  const [dePhaseFilter, setDePhaseFilter] = useState<string>('ALL');
  const [cePillarFilter, setCePillarFilter] = useState<CloudStageConfigItem['pillar'] | 'ALL'>('ALL');
  const [expandedStageId, setExpandedStageId] = useState<string>('gde-stage-03');

  const solvedSet = useMemo(() => new Set(progress.solvedQuestionIds), [progress.solvedQuestionIds]);
  const completedStages = useMemo(
    () => new Set(progress.completedCareerStages || []),
    [progress.completedCareerStages]
  );

  const cloudStages = useMemo(
    () =>
      progress.cloudStagesConfig && progress.cloudStagesConfig.length > 0
        ? progress.cloudStagesConfig
        : DEFAULT_CLOUD_ENGINEER_STAGES,
    [progress.cloudStagesConfig]
  );

  const toggleCompareCompany = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 2 ? prev.filter((x) => x !== id) : prev;
      }
      return prev.length >= 4 ? [...prev.slice(1), id] : [...prev, id];
    });
  };

  const comparedCompanies = useMemo(
    () => TIER1_COMPANIES.filter((c) => compareIds.includes(c.id)),
    [compareIds]
  );

  const getCompanyMatchCount = (spec: Tier1CompanySpec) => {
    return ALL_QUESTIONS.filter((q) => {
      const hay = `${q.company} ${q.title} ${q.tags.join(' ')} ${q.concept}`.toLowerCase();
      return spec.matchKeywords.some((kw) => hay.includes(kw));
    }).length;
  };

  const filteredDeStages = useMemo(
    () =>
      dePhaseFilter === 'ALL'
        ? GOOGLE_DE_16_STAGES
        : GOOGLE_DE_16_STAGES.filter((s) => s.phase === dePhaseFilter),
    [dePhaseFilter]
  );

  const filteredCloudStages = useMemo(
    () =>
      cePillarFilter === 'ALL'
        ? cloudStages
        : cloudStages.filter((s) => s.pillar === cePillarFilter),
    [cloudStages, cePillarFilter]
  );

  const handleMoveCloudStage = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= cloudStages.length) return;
    const copy = [...cloudStages];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    onSaveCloudStagesConfig(copy);
  };

  const handleToggleCloudStageEnabled = (stageId: string) => {
    const updated = cloudStages.map((st) =>
      st.id === stageId ? { ...st, enabled: !st.enabled } : st
    );
    onSaveCloudStagesConfig(updated);
  };

  const deDoneCount = GOOGLE_DE_16_STAGES.filter((s) => completedStages.has(s.id)).length;
  const ceDoneCount = cloudStages.filter((s) => s.enabled && completedStages.has(s.id)).length;
  const ceEnabledCount = cloudStages.filter((s) => s.enabled).length;

  return (
    <div className="space-y-6">
      {/* Header & Track Switcher */}
      <div className="clay-card p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary border border-subtle text-[11px] font-bold text-accent">
            <Compass className="w-3.5 h-3.5" />
            <span>Structured Career Roadmaps</span>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-primary">
            Career Tracks &amp; Tier-1 Company Blueprints
          </h2>
          <p className="text-xs sm:text-sm text-muted">
            Compare 12 Tier-1 data teams side-by-side, track all 16 Google Data Engineer stages, or customize your Cloud Engineer (Data &amp; AI) pipeline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'tier1' as const, label: 'Track A · 12 Tier-1 Companies' },
            { id: 'google-de' as const, label: `Track B · Google DE (${deDoneCount}/16)` },
            { id: 'google-ce' as const, label: `Track C · Cloud Data & AI (${ceDoneCount}/${ceEnabledCount})` },
          ].map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-4 py-2 text-xs font-bold cursor-pointer ${
                  active ? 'clay-btn-coral' : 'clay-pill'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TRACK A: 12 TIER-1 COMPANIES HUB & SIDE-BY-SIDE COMPARISON */}
      {subTab === 'tier1' && (
        <div className="space-y-6">
          <div className="clay-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-lg font-bold text-primary">
                  Side-by-Side Company Comparison Matrix
                </h3>
                <p className="text-xs text-muted">
                  Select up to 4 companies below to compare interview focus, core stack, and round emphasis
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TIER1_COMPANIES.map((comp) => {
                  const selected = compareIds.includes(comp.id);
                  return (
                    <button
                      key={comp.id}
                      type="button"
                      onClick={() => toggleCompareCompany(comp.id)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer border ${
                        selected
                          ? 'bg-accent text-accent-contrast border-accent shadow-xs'
                          : 'bg-secondary text-muted border-subtle hover:border-accent hover:text-primary'
                      }`}
                    >
                      {comp.shortName}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="overflow-x-auto clay-inset p-3">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-subtle text-muted">
                    <th className="py-2 px-3 font-bold">Dimension</th>
                    {comparedCompanies.map((c) => (
                      <th key={c.id} className="py-2 px-3 font-extrabold text-primary">
                        {c.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-subtle/70">
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-muted">Rounds</td>
                    {comparedCompanies.map((c) => (
                      <td key={c.id} className="py-2.5 px-3 font-mono font-bold text-primary">
                        {c.roundCount} Rounds
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-muted">Primary Roles</td>
                    {comparedCompanies.map((c) => (
                      <td key={c.id} className="py-2.5 px-3 text-primary">
                        {c.primaryRoles.join(' · ')}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-muted">SQL / Modeling Weight</td>
                    {comparedCompanies.map((c) => (
                      <td key={c.id} className="py-2.5 px-3 tabular-nums">
                        <span className="px-2 py-0.5 rounded-full badge-easy font-bold">
                          SQL {c.emphasis.sql}/5 · Model {c.emphasis.modeling}/5
                        </span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-muted">SysDesign / Cloud AI</td>
                    {comparedCompanies.map((c) => (
                      <td key={c.id} className="py-2.5 px-3 tabular-nums">
                        <span className="px-2 py-0.5 rounded-full badge-medium font-bold">
                          Design {c.emphasis.systemDesign}/5 · AI {c.emphasis.cloudAi}/5
                        </span>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold text-muted">Core Stack</td>
                    {comparedCompanies.map((c) => (
                      <td key={c.id} className="py-2.5 px-3 text-muted">
                        {c.coreStack.slice(0, 4).join(', ')}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {TIER1_COMPANIES.map((company) => {
              const matchedCount = getCompanyMatchCount(company);
              return (
                <div
                  key={company.id}
                  className="clay-card p-5 flex flex-col justify-between gap-4 relative overflow-hidden"
                >
                  <div
                    className="absolute inset-x-0 top-0 h-1"
                    style={{ backgroundColor: company.accentBg }}
                  />
                  <div className="space-y-2.5 pt-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="px-2.5 py-0.5 rounded-full bg-secondary border border-subtle text-[10px] font-bold text-muted">
                          {company.tierLabel}
                        </span>
                        <h4 className="font-display text-lg font-extrabold text-primary mt-1.5 flex items-center gap-1.5">
                          <Building2 className="w-4 h-4 text-accent" />
                          {company.name}
                        </h4>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-secondary border border-subtle text-[11px] font-mono font-bold text-primary tabular-nums">
                        {matchedCount} Qs
                      </span>
                    </div>

                    <p className="text-xs text-primary font-semibold">
                      {company.interviewFormat}
                    </p>
                    <p className="text-xs text-muted leading-relaxed">
                      {company.signatureFocus}
                    </p>

                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {company.coreStack.map((tech) => (
                        <span
                          key={tech}
                          className="px-2 py-0.5 rounded-full bg-secondary border border-subtle text-[10px] font-semibold text-primary"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-subtle">
                    <button
                      type="button"
                      onClick={() => onOpenTrack(company.linkedTracks[0])}
                      className="clay-pill px-3 py-1.5 text-[11px] font-bold text-primary cursor-pointer"
                    >
                      Practice {company.linkedTracks[0].toUpperCase()}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenCompanyBank(company.id === 'google' ? 'google' : company.name)}
                      className="clay-btn-coral px-3.5 py-1.5 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Open Bank</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TRACK B: GOOGLE DATA ENGINEER — ALL 16 STAGES */}
      {subTab === 'google-de' && (
        <div className="space-y-5">
          <div className="clay-card p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h3 className="font-display text-lg font-bold text-primary">
                Google Data Engineer — 16-Stage Mastery Pipeline
              </h3>
              <p className="text-xs text-muted">
                Every stage maps core concepts, common pitfalls, expected interview depth, and direct runnable questions.
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {['ALL', 'Screening', 'Core Coding & SQL', 'Distributed & Cloud', 'Design, AI & Consulting'].map(
                (phase) => (
                  <button
                    key={phase}
                    type="button"
                    onClick={() => setDePhaseFilter(phase)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                      dePhaseFilter === phase ? 'clay-btn-teal' : 'clay-pill'
                    }`}
                  >
                    {phase}
                  </button>
                )
              )}
            </div>
          </div>

          <div className="space-y-3">
            {filteredDeStages.map((stage) => {
              const done = completedStages.has(stage.id);
              const expanded = expandedStageId === stage.id;
              const stageQuestions = stage.mappedTracks
                .flatMap((tid) => QUESTIONS_BY_TRACK[tid] || [])
                .slice(0, 3);
              const stageSolved = stage.mappedTracks
                .flatMap((tid) => QUESTIONS_BY_TRACK[tid] || [])
                .filter((q) => solvedSet.has(q.id)).length;

              return (
                <div
                  key={stage.id}
                  className={`clay-card p-5 transition-all ${
                    done ? 'border-emerald-500/40' : ''
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => onToggleCareerStage(stage.id)}
                        aria-label={`Toggle completion for stage ${stage.stageNumber}`}
                        className="shrink-0 cursor-pointer text-emerald-700 dark:text-emerald-400"
                      >
                        {done ? (
                          <CheckCircle2 className="w-6 h-6" />
                        ) : (
                          <Circle className="w-6 h-6 text-muted" />
                        )}
                      </button>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-secondary border border-subtle text-[10px] font-extrabold text-accent tabular-nums">
                            Stage {String(stage.stageNumber).padStart(2, '0')}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-secondary border border-subtle text-[10px] font-bold text-primary">
                            {stage.phase}
                          </span>
                          <span className="text-[11px] font-mono text-muted">
                            {stage.duration}
                          </span>
                        </div>
                        <h4 className="font-display text-base font-bold text-primary mt-1">
                          {stage.title}
                        </h4>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {stageSolved} solved
                      </span>
                      <button
                        type="button"
                        onClick={() => setExpandedStageId(expanded ? '' : stage.id)}
                        className="clay-pill px-3.5 py-1.5 text-xs font-bold text-primary cursor-pointer"
                      >
                        {expanded ? 'Hide Details' : 'Inspect Stage'}
                      </button>
                    </div>
                  </div>

                  {expanded && (
                    <div className="mt-4 pt-4 border-t border-subtle grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs">
                      <div className="clay-inset p-3.5 space-y-2">
                        <div className="font-bold text-emerald-700 dark:text-emerald-400">Core Concepts</div>
                        <ul className="space-y-1 text-primary">
                          {stage.coreConcepts.map((c) => (
                            <li key={c}>• {c}</li>
                          ))}
                        </ul>
                      </div>

                      <div className="clay-inset p-3.5 space-y-2">
                        <div className="font-bold text-rose-700 dark:text-rose-400">Common Mistakes &amp; Depth</div>
                        <ul className="space-y-1 text-muted">
                          {stage.commonMistakes.map((m) => (
                            <li key={m}>⚠ {m}</li>
                          ))}
                        </ul>
                        <p className="pt-1 text-primary font-medium">
                          <strong>Bar:</strong> {stage.expectedDepth}
                        </p>
                      </div>

                      <div className="clay-inset p-3.5 space-y-2.5">
                        <div className="font-bold text-primary">Sample Scenario &amp; Drills</div>
                        <p className="text-muted italic">
                          &ldquo;{stage.sampleScenarios[0]}&rdquo;
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {stageQuestions.map((q) => (
                            <button
                              key={q.id}
                              type="button"
                              onClick={() => onOpenQuestion(q)}
                              className="clay-pill px-2.5 py-1 text-[11px] font-bold text-primary hover:text-accent cursor-pointer truncate max-w-full"
                            >
                              Solve: {q.title}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TRACK C: GOOGLE CLOUD ENGINEER, DATA & AI — CONFIGURABLE STAGES */}
      {subTab === 'google-ce' && (
        <div className="space-y-5">
          <div className="clay-card p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-accent" />
                <h3 className="font-display text-lg font-bold text-primary">
                  Google Cloud Engineer (Data &amp; AI) — Configurable Pipeline
                </h3>
              </div>
              <p className="text-xs text-muted">
                Reorder stages, toggle focus areas on/off to match your recruiter loop schedule, and filter across the 5 Cloud Data &amp; AI pillars.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onSaveCloudStagesConfig(DEFAULT_CLOUD_ENGINEER_STAGES)}
              className="clay-pill px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default Order</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {PILLARS.map((pillar) => (
              <button
                key={pillar}
                type="button"
                onClick={() => setCePillarFilter(pillar)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                  cePillarFilter === pillar ? 'clay-btn-coral' : 'clay-pill'
                }`}
              >
                {pillar}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {filteredCloudStages.map((stage) => {
              const globalIdx = cloudStages.findIndex((s) => s.id === stage.id);
              const done = completedStages.has(stage.id);
              return (
                <div
                  key={stage.id}
                  className={`clay-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                    !stage.enabled ? 'opacity-60' : ''
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => onToggleCareerStage(stage.id)}
                      className="mt-0.5 shrink-0 cursor-pointer text-emerald-700 dark:text-emerald-400"
                      aria-label={`Mark ${stage.title} complete`}
                    >
                      {done ? (
                        <CheckCircle2 className="w-6 h-6" />
                      ) : (
                        <Circle className="w-6 h-6 text-muted" />
                      )}
                    </button>

                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-secondary border border-subtle text-[10px] font-bold text-accent">
                          Step {globalIdx + 1} · {stage.pillar}
                        </span>
                        <span className="text-[11px] font-mono text-muted">
                          {stage.duration}
                        </span>
                      </div>
                      <h4 className="font-display text-base font-bold text-primary">
                        {stage.title}
                      </h4>
                      <p className="text-xs text-muted">{stage.focusSummary}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={globalIdx <= 0}
                      onClick={() => handleMoveCloudStage(globalIdx, -1)}
                      aria-label="Move stage up"
                      className="clay-pill p-2 disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5 text-primary" />
                    </button>
                    <button
                      type="button"
                      disabled={globalIdx >= cloudStages.length - 1}
                      onClick={() => handleMoveCloudStage(globalIdx, 1)}
                      aria-label="Move stage down"
                      className="clay-pill p-2 disabled:opacity-35 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5 text-primary" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleCloudStageEnabled(stage.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                        stage.enabled ? 'badge-easy' : 'badge-hard'
                      }`}
                    >
                      {stage.enabled ? 'Active' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenTrack(stage.mappedTrackIds[0] || 'cloud')}
                      className="clay-btn-teal px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Practice</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
