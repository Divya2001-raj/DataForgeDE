import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { analyzeJobDescription } from '../data/careerTracks';
import { ALL_QUESTIONS } from '../data/questions';
import {
  JobApplicationRecord,
  MistakeLogEntry,
  Question,
  StudyNote,
  TrackId,
  UserProgressState,
} from '../types/platform';
import { renderCleanMultiline, renderCleanText } from './CleanFormattedText';
import {
  AlertTriangle,
  Bookmark,
  Briefcase,
  CheckCircle2,
  FileSearch,
  NotebookPen,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';

interface JobTrackerNotesViewProps {
  progress: UserProgressState;
  onUpsertJob: (job: JobApplicationRecord) => void;
  onDeleteJob: (jobId: string) => void;
  onAddNote: (note: StudyNote) => void;
  onDeleteNote: (noteId: string) => void;
  onToggleBookmark: (item: {
    id: string;
    itemType: 'question' | 'concept' | 'cheat-sheet';
    refId: string;
    title: string;
    technology: string;
    company: string;
    summary: string;
    createdAt: string;
  }) => void;
  onAddMistakeLog: (entry: MistakeLogEntry) => void;
  onDeleteMistakeLog: (entryId: string) => void;
  onOpenTrack: (trackId: TrackId) => void;
  onOpenQuestion: (q: Question) => void;
  initialSubTab?: 'tracker' | 'jd-analyzer' | 'knowledge';
}

const CHEAT_SHEETS = [
  {
    id: 'cs-bigquery',
    title: 'BigQuery Partitioning, Clustering & Slot FinOps',
    technology: 'BigQuery / SQL',
    company: 'Google',
    summary:
      'Use DATE(_PARTITIONTIME) or DAY partitioning + up to 4 clustering columns ordered low-to-high cardinality. Avoid wrapping partition columns in functions (DATE(ts) =) to keep pruning sargable.',
  },
  {
    id: 'cs-spark-skew',
    title: 'PySpark Skew Salting & AQE Cheat Sheet',
    technology: 'Apache Spark',
    company: 'Databricks / Walmart',
    summary:
      'Enable spark.sql.adaptive.enabled=true and skewJoin. For manual salting, append random 0..N suffix to skewed keys and explode N copies on the small dimension side.',
  },
  {
    id: 'cs-dbt-airflow',
    title: 'dbt Incremental insert_overwrite & Airflow Idempotency',
    technology: 'dbt / Airflow',
    company: 'Atlassian / Google',
    summary:
      'Never use datetime.now() inside DAG SQL; pass {{ data_interval_start }}. In dbt on BigQuery, prefer incremental_strategy="insert_overwrite" scoped by partitions for deterministic backfills.',
  },
  {
    id: 'cs-vertex-rag',
    title: 'Vertex AI Hybrid RAG & ACL Pre-Filtering',
    technology: 'GenAI / Vertex AI',
    company: 'Google / Microsoft',
    summary:
      'Combine dense embeddings + BM25 sparse lexical matching, enforce user RBAC group filters inside Vector Search metadata predicates before Top-K scoring, and track groundedness recall@K.',
  },
];

const JOB_STAGES: JobApplicationRecord['stage'][] = [
  'Saved',
  'Applied',
  'Recruiter Screen',
  'Technical Loop',
  'Onsite / Final',
  'Offer',
];

export const JobTrackerNotesView: React.FC<JobTrackerNotesViewProps> = ({
  progress,
  onUpsertJob,
  onDeleteJob,
  onAddNote,
  onDeleteNote,
  onToggleBookmark,
  onAddMistakeLog,
  onDeleteMistakeLog,
  onOpenTrack,
  onOpenQuestion,
  initialSubTab,
}) => {
  const [subTab, setSubTab] = useState<'tracker' | 'jd-analyzer' | 'knowledge'>(
    initialSubTab || 'tracker'
  );

  React.useEffect(() => {
    if (initialSubTab) {
      setSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  const [companyInput, setCompanyInput] = useState('');
  const [roleInput, setRoleInput] = useState('');
  const [stageInput, setStageInput] = useState<JobApplicationRecord['stage']>('Applied');
  const [locationInput, setLocationInput] = useState('Bengaluru / Hybrid');
  const [jdInput, setJdInput] = useState('');

  const [analyzerText, setAnalyzerText] = useState(
    () =>
      progress.jobApplications?.[0]?.jdText ||
      'Design scalable batch and streaming pipelines on GCP using BigQuery, Dataflow, Pub/Sub, Apache Spark, dbt, Airflow, SQL window tuning, Kimball star schemas, and Vertex AI RAG.'
  );

  const [kbQuery, setKbQuery] = useState('');
  const [kbTechFilter, setKbTechFilter] = useState('ALL');
  const [kbCompanyFilter, setKbCompanyFilter] = useState('ALL');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteTech, setNoteTech] = useState('BigQuery / SQL');
  const [noteBody, setNoteBody] = useState('');
  const [mistakeTitle, setMistakeTitle] = useState('');
  const [mistakeTech, setMistakeTech] = useState('SQL');
  const [mistakeCompany, setMistakeCompany] = useState('Google');
  const [mistakeCause, setMistakeCause] = useState('');
  const [mistakeFix, setMistakeFix] = useState('');

  const jobs = progress.jobApplications || [];
  const bookmarks = progress.knowledgeBookmarks || [];
  const mistakeLogs = progress.mistakeLogs || [];
  const notes = progress.savedNotes || [];

  const jdAnalysis = useMemo(
    () => analyzeJobDescription(analyzerText, progress, ALL_QUESTIONS),
    [analyzerText, progress]
  );

  const jdChartData = useMemo(
    () =>
      [...jdAnalysis.matchedSkills, ...jdAnalysis.gapSkills].map((item) => ({
        name: item.cluster.name.split(' ')[0],
        fullName: item.cluster.name,
        readiness: item.readinessPct,
      })),
    [jdAnalysis]
  );

  const handleAddJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyInput.trim() || !roleInput.trim()) return;
    onUpsertJob({
      id: `job-${Date.now()}`,
      company: companyInput.trim(),
      roleTitle: roleInput.trim(),
      stage: stageInput,
      location: locationInput.trim() || 'Remote / Hybrid',
      jdText: jdInput.trim(),
      targetDate: new Date(Date.now() + 21 * 86400000).toISOString().slice(0, 10),
      nextStepNote: 'Run JD Skill-Gap Analyzer to prioritize tracks',
      updatedAt: new Date().toISOString(),
    });
    setCompanyInput('');
    setRoleInput('');
    setJdInput('');
  };

  const handleCreateNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim() || !noteBody.trim()) return;
    onAddNote({
      id: `note-${Date.now()}`,
      title: noteTitle.trim(),
      concept: noteTech,
      content: noteBody.trim(),
      createdAt: new Date().toISOString(),
    });
    setNoteTitle('');
    setNoteBody('');
  };

  const handleCreateMistake = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mistakeTitle.trim() || !mistakeCause.trim()) return;
    onAddMistakeLog({
      id: `err-${Date.now()}`,
      title: mistakeTitle.trim(),
      technology: mistakeTech,
      company: mistakeCompany,
      rootCause: mistakeCause.trim(),
      fixTakeaway: mistakeFix.trim() || 'Add defensive unit test and dry run.',
      createdAt: new Date().toISOString(),
    });
    setMistakeTitle('');
    setMistakeCause('');
    setMistakeFix('');
  };

  const filteredNotes = useMemo(() => {
    const q = kbQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (kbTechFilter !== 'ALL' && !n.concept.toLowerCase().includes(kbTechFilter.toLowerCase())) {
        return false;
      }
      if (!q) return true;
      return `${n.title} ${n.concept} ${n.content}`.toLowerCase().includes(q);
    });
  }, [notes, kbQuery, kbTechFilter]);

  const filteredMistakes = useMemo(() => {
    const q = kbQuery.trim().toLowerCase();
    return mistakeLogs.filter((m) => {
      if (kbTechFilter !== 'ALL' && !m.technology.toLowerCase().includes(kbTechFilter.toLowerCase())) {
        return false;
      }
      if (kbCompanyFilter !== 'ALL' && m.company !== kbCompanyFilter) return false;
      if (!q) return true;
      return `${m.title} ${m.technology} ${m.company} ${m.rootCause} ${m.fixTakeaway}`
        .toLowerCase()
        .includes(q);
    });
  }, [mistakeLogs, kbQuery, kbTechFilter, kbCompanyFilter]);

  const filteredCheatSheets = useMemo(() => {
    const q = kbQuery.trim().toLowerCase();
    return CHEAT_SHEETS.filter((c) => {
      if (kbTechFilter !== 'ALL' && !c.technology.toLowerCase().includes(kbTechFilter.toLowerCase())) {
        return false;
      }
      if (!q) return true;
      return `${c.title} ${c.technology} ${c.company} ${c.summary}`.toLowerCase().includes(q);
    });
  }, [kbQuery, kbTechFilter]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="clay-card p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary border border-subtle text-[11px] font-bold text-accent">
            <Briefcase className="w-3.5 h-3.5" />
            <span>Applications, JD Skill-Gaps &amp; Personal Wiki</span>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-primary">
            Job Tracker, JD Analyzer &amp; Knowledge Base
          </h2>
          <p className="text-xs sm:text-sm text-muted">
            Track interview pipelines, match job descriptions against DataForge modules, and manage your mistake log &amp; cheat sheets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'tracker' as const, label: `Job Tracker (${jobs.length})` },
            { id: 'jd-analyzer' as const, label: 'JD Skill-Gap Analyzer' },
            { id: 'knowledge' as const, label: `Knowledge Base (${notes.length + mistakeLogs.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`px-4 py-2 text-xs font-bold cursor-pointer ${
                subTab === tab.id ? 'clay-btn-coral' : 'clay-pill'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: JOB APPLICATION TRACKER */}
      {subTab === 'tracker' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form onSubmit={handleAddJob} className="xl:col-span-4 clay-card p-5 space-y-3 h-fit">
            <h3 className="font-display text-base font-bold text-primary flex items-center gap-2">
              <Plus className="w-4 h-4 text-accent" />
              <span>Add Target Application</span>
            </h3>
            <input
              type="text"
              value={companyInput}
              onChange={(e) => setCompanyInput(e.target.value)}
              placeholder="Company (e.g., Google, Snowflake, Databricks)"
              className="w-full clay-inset px-3.5 py-2 text-xs text-primary focus:outline-none"
            />
            <input
              type="text"
              value={roleInput}
              onChange={(e) => setRoleInput(e.target.value)}
              placeholder="Role Title (e.g., Senior Data Engineer)"
              className="w-full clay-inset px-3.5 py-2 text-xs text-primary focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={stageInput}
                onChange={(e) => setStageInput(e.target.value as JobApplicationRecord['stage'])}
                className="clay-inset px-3 py-2 text-xs font-semibold text-primary"
              >
                {JOB_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                placeholder="Location"
                className="clay-inset px-3 py-2 text-xs text-primary"
              />
            </div>
            <textarea
              rows={4}
              value={jdInput}
              onChange={(e) => setJdInput(e.target.value)}
              placeholder="Paste role job description to run Skill-Gap analysis..."
              className="w-full clay-inset p-3 text-xs text-primary focus:outline-none"
            />
            <button
              type="submit"
              className="w-full clay-btn-coral py-2.5 text-xs font-bold cursor-pointer"
            >
              Save Application
            </button>
          </form>

          <div className="xl:col-span-8 space-y-3">
            {jobs.map((job) => (
              <div key={job.id} className="clay-card p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-base font-extrabold text-primary">
                        {job.company} · {job.roleTitle}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full badge-easy text-[11px] font-bold">
                        {job.location}
                      </span>
                    </div>
                    <p className="text-xs text-muted mt-1">{job.nextStepNote}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Stage for ${job.company}`}
                      value={job.stage}
                      onChange={(e) =>
                        onUpsertJob({
                          ...job,
                          stage: e.target.value as JobApplicationRecord['stage'],
                          updatedAt: new Date().toISOString(),
                        })
                      }
                      className="clay-pill px-3 py-1 text-xs font-bold text-primary"
                    >
                      {JOB_STAGES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => onDeleteJob(job.id)}
                      aria-label={`Delete ${job.company} application`}
                      className="p-2 rounded-full text-rose-700 dark:text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {job.jdText && (
                  <p className="clay-inset p-3 text-xs text-muted line-clamp-2">
                    {job.jdText}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAnalyzerText(job.jdText || `${job.company} ${job.roleTitle} SQL Python BigQuery Spark dbt Airflow`);
                      setSubTab('jd-analyzer');
                    }}
                    className="clay-btn-teal px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileSearch className="w-3.5 h-3.5" />
                    <span>Analyze JD Skill Gaps</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: JD SKILL-GAP ANALYZER */}
      {subTab === 'jd-analyzer' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-5 clay-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-bold text-primary">
                  Paste Target Job Description
                </h3>
                <span className="px-2.5 py-1 rounded-full badge-easy text-xs font-bold tabular-nums">
                  {jdAnalysis.overallMatchScore}% Match
                </span>
              </div>
              <textarea
                rows={8}
                value={analyzerText}
                onChange={(e) => setAnalyzerText(e.target.value)}
                placeholder="Paste any Data Engineer or Cloud AI Engineer JD..."
                className="w-full clay-inset p-3.5 text-xs text-primary focus:outline-none leading-relaxed"
              />
              <div className="flex flex-wrap gap-1.5">
                {jobs.slice(0, 3).map((j) => (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => setAnalyzerText(j.jdText || j.roleTitle)}
                    className="clay-pill px-3 py-1 text-[11px] font-bold cursor-pointer"
                  >
                    Load: {j.company} ({j.roleTitle.split(' ')[0]})
                  </button>
                ))}
              </div>
            </div>

            <div className="xl:col-span-7 clay-card p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-primary">
                Skill Coverage vs. JD Requirements
              </h3>
              {jdChartData.length === 0 ? (
                <div className="clay-inset p-6 text-xs text-muted">
                  Paste a job description mentioning SQL, Python, BigQuery, Spark, dbt, Airflow, Kafka, or Vertex AI to generate a live skill-gap chart.
                </div>
              ) : (
                <div className="h-56 clay-inset p-3">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={jdChartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                      <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                      <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderRadius: '14px',
                          border: '1px solid var(--border-subtle)',
                          color: 'var(--text-primary)',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="readiness" name="Readiness %" fill="var(--accent-primary)" radius={[10, 10, 4, 4]} maxBarSize={36} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            <div className="clay-card p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-rose-700 dark:text-rose-400 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                <span>Priority Skill Gaps ({jdAnalysis.gapSkills.length})</span>
              </h3>
              {jdAnalysis.gapSkills.length === 0 ? (
                <p className="clay-inset p-4 text-xs text-emerald-700 dark:text-emerald-400">
                  Zero unmet clusters detected across the pasted keywords!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {jdAnalysis.gapSkills.map((g) => (
                    <div
                      key={g.cluster.id}
                      className="clay-inset px-4 py-3 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-primary">{g.cluster.name}</div>
                        <div className="text-[11px] text-muted">
                          Keywords: {g.matchedKeywords.join(', ')} · {g.solvedCount}/{g.totalCount} solved ({g.readinessPct}%)
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          g.recommendedQuestion
                            ? onOpenQuestion(g.recommendedQuestion)
                            : onOpenTrack(g.cluster.targetTrackId)
                        }
                        className="clay-btn-coral px-3 py-1.5 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Practice Gap</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="clay-card p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                <span>Matched Strengths ({jdAnalysis.matchedSkills.length})</span>
              </h3>
              {jdAnalysis.matchedSkills.length === 0 ? (
                <p className="clay-inset p-4 text-xs text-muted">
                  Solve 3+ questions (or 20%+) in a required module to graduate it into Matched Strengths.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {jdAnalysis.matchedSkills.map((m) => (
                    <div
                      key={m.cluster.id}
                      className="clay-inset px-4 py-3 flex items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-primary">{m.cluster.name}</div>
                        <div className="text-[11px] text-muted">
                          Matched: {m.matchedKeywords.join(', ')} · {m.solvedCount}/{m.totalCount} solved
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenTrack(m.cluster.targetTrackId)}
                        className="px-3 py-1 rounded-full badge-easy text-[11px] font-bold cursor-pointer"
                      >
                        Open Module
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PERSONAL KNOWLEDGE BASE */}
      {subTab === 'knowledge' && (
        <div className="space-y-5">
          <div className="clay-card p-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={kbQuery}
                onChange={(e) => setKbQuery(e.target.value)}
                placeholder="Search notes, bookmarks, cheat sheets, mistake logs..."
                className="w-full clay-inset pl-10 pr-4 py-2 text-xs text-primary focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter by technology"
              value={kbTechFilter}
              onChange={(e) => setKbTechFilter(e.target.value)}
              className="clay-pill px-3.5 py-2 text-xs font-bold text-primary"
            >
              <option value="ALL">All Technologies</option>
              <option value="SQL">SQL &amp; BigQuery</option>
              <option value="Spark">Apache Spark / PySpark</option>
              <option value="dbt">dbt &amp; Airflow</option>
              <option value="Vertex">Vertex AI &amp; GenAI</option>
            </select>

            <select
              aria-label="Filter by company"
              value={kbCompanyFilter}
              onChange={(e) => setKbCompanyFilter(e.target.value)}
              className="clay-pill px-3.5 py-2 text-xs font-bold text-primary"
            >
              <option value="ALL">All Companies</option>
              <option value="Google">Google</option>
              <option value="Snowflake">Snowflake</option>
              <option value="Databricks">Databricks</option>
              <option value="Amazon">Amazon</option>
            </select>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {/* Quick Add Study Note */}
            <div className="clay-card p-5 space-y-4">
              <h3 className="font-display text-base font-bold text-primary flex items-center gap-2">
                <NotebookPen className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>Add Study Note</span>
              </h3>
              <form onSubmit={handleCreateNote} className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder="Note title..."
                    className="clay-inset px-3 py-2 text-xs text-primary"
                  />
                  <input
                    type="text"
                    value={noteTech}
                    onChange={(e) => setNoteTech(e.target.value)}
                    placeholder="Technology tag"
                    className="clay-inset px-3 py-2 text-xs text-primary"
                  />
                </div>
                <textarea
                  rows={2}
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                  placeholder="Key insight, SQL pattern, or architecture trade-off..."
                  className="w-full clay-inset p-3 text-xs text-primary"
                />
                <button type="submit" className="clay-btn-teal px-4 py-2 text-xs font-bold cursor-pointer">
                  Save Study Note
                </button>
              </form>

              <div className="pt-3 border-t border-subtle space-y-2">
                {filteredNotes.map((note) => (
                  <div key={note.id} className="clay-inset p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-primary">{note.title}</span>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-full badge-easy text-[10px] font-bold">
                          {note.concept}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteNote(note.id)}
                          aria-label="Delete note"
                          className="text-rose-700 dark:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="text-xs text-muted">{renderCleanMultiline(note.content)}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Mistake Log */}
            <div className="clay-card p-5 space-y-4">
              <h3 className="font-display text-base font-bold text-primary flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-accent" />
                <span>Mistake Log &amp; Postmortems</span>
              </h3>
              <form onSubmit={handleCreateMistake} className="space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={mistakeTitle}
                    onChange={(e) => setMistakeTitle(e.target.value)}
                    placeholder="Bug / Trap title"
                    className="clay-inset px-3 py-2 text-xs text-primary"
                  />
                  <input
                    type="text"
                    value={mistakeTech}
                    onChange={(e) => setMistakeTech(e.target.value)}
                    placeholder="Tech"
                    className="clay-inset px-3 py-2 text-xs text-primary"
                  />
                  <input
                    type="text"
                    value={mistakeCompany}
                    onChange={(e) => setMistakeCompany(e.target.value)}
                    placeholder="Company"
                    className="clay-inset px-3 py-2 text-xs text-primary"
                  />
                </div>
                <input
                  type="text"
                  value={mistakeCause}
                  onChange={(e) => setMistakeCause(e.target.value)}
                  placeholder="Root cause (e.g., NOT IN failed on NULL department_id)"
                  className="w-full clay-inset px-3 py-2 text-xs text-primary"
                />
                <input
                  type="text"
                  value={mistakeFix}
                  onChange={(e) => setMistakeFix(e.target.value)}
                  placeholder="Fix / guard (e.g., Use NOT EXISTS or COALESCE anti-join)"
                  className="w-full clay-inset px-3 py-2 text-xs text-primary"
                />
                <button type="submit" className="clay-btn-coral px-4 py-2 text-xs font-bold cursor-pointer">
                  Log Mistake
                </button>
              </form>

              <div className="pt-3 border-t border-subtle space-y-2">
                {filteredMistakes.map((m) => (
                  <div key={m.id} className="clay-inset p-3 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-primary">{m.title}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full badge-hard text-[10px] font-bold">
                          {m.technology}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-card border border-subtle text-[10px] font-bold text-muted">
                          {m.company}
                        </span>
                        <button
                          type="button"
                          onClick={() => onDeleteMistakeLog(m.id)}
                          aria-label="Delete mistake log"
                          className="text-rose-700 dark:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] text-rose-700 dark:text-rose-400">
                      Cause: {renderCleanText(m.rootCause)}
                    </p>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      Fix: {renderCleanText(m.fixTakeaway)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Bookmarks & Reference Cheat Sheets */}
          <div className="clay-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-primary flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-accent" />
                <span>Saved Bookmarks ({bookmarks.length}) &amp; Quick Cheat Sheets</span>
              </h3>
            </div>

            {bookmarks.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {bookmarks.map((bm) => (
                  <div key={bm.id} className="clay-inset p-3.5 flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-primary">{bm.title}</div>
                      <div className="text-[11px] text-muted">
                        {bm.technology} · {bm.company}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleBookmark(bm)}
                      className="text-accent cursor-pointer"
                      aria-label="Remove bookmark"
                    >
                      <Bookmark className="w-4 h-4 fill-current" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredCheatSheets.map((cs) => {
                const isSaved = bookmarks.some((b) => b.refId === cs.id);
                return (
                  <div key={cs.id} className="clay-inset p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-extrabold text-primary">{cs.title}</div>
                        <div className="text-[11px] font-semibold text-accent">
                          {cs.technology} · {cs.company}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onToggleBookmark({
                            id: `bm-${cs.id}`,
                            itemType: 'cheat-sheet',
                            refId: cs.id,
                            title: cs.title,
                            technology: cs.technology,
                            company: cs.company,
                            summary: cs.summary,
                            createdAt: new Date().toISOString(),
                          })
                        }
                        aria-label={`Bookmark ${cs.title}`}
                        className="p-1.5 rounded-full bg-card border border-subtle text-accent cursor-pointer"
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                    <p className="text-xs text-muted leading-relaxed">
                      {renderCleanText(cs.summary)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
