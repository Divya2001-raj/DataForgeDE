import React, { useState } from 'react';
import { CompanyRoleId } from '../data/companyWise';
import { getCompanyRoleMcqs } from '../data/companyWiseMcqs';
import { CompanyWiseMcqPanel } from './CompanyWiseMcqPanel';
import { McqBankView } from './McqBankView';
import {
  McqQuestion,
  McqSet,
  StudyConfidenceTag,
  StudyNote,
  TrackId,
  UserProgressState,
} from '../types/platform';
import { BookOpen, Layers } from 'lucide-react';

interface RoleMcqsHubViewProps {
  progress: UserProgressState;
  initialMode?: 'de-100' | 'ce-100' | 'track-mcqs';
  selectedTrackId: TrackId;
  onSelectTrack: (trackId: TrackId) => void;
  onRecordMcqAnswer: (questionId: string, selectedIndex: number, correct: boolean) => void;
  onResetMcqSet: (questionIds: string[]) => void;
  onMarkMcqBriefingRead: (setId: string, read?: boolean) => void;
  onSetQuestionConfidence: (questionId: string, tag: StudyConfidenceTag | null) => void;
  onAskCopilot: (prompt: string) => void;
  onActiveQuestionChange?: (q: McqQuestion | null, setMeta: McqSet | null) => void;
  onSavePersonalNote?: (note: StudyNote) => void;
  onScheduleRevisionReminder?: (payload: {
    questionId: string;
    title: string;
    trackId: TrackId;
    summary: string;
  }) => void;
}

export const RoleMcqsHubView: React.FC<RoleMcqsHubViewProps> = ({
  progress,
  initialMode = 'de-100',
  selectedTrackId,
  onSelectTrack,
  onRecordMcqAnswer,
  onResetMcqSet,
  onMarkMcqBriefingRead,
  onSetQuestionConfidence,
  onAskCopilot,
  onActiveQuestionChange,
  onSavePersonalNote,
  onScheduleRevisionReminder,
}) => {
  const [mode, setMode] = useState<'de-100' | 'ce-100' | 'track-mcqs'>(initialMode);

  const deCount = getCompanyRoleMcqs('data-engineer').filter(
    (q) => Boolean(progress.mcqAnswers?.[q.id])
  ).length;
  const ceCount = getCompanyRoleMcqs('cloud-engineer-data-ai').filter(
    (q) => Boolean(progress.mcqAnswers?.[q.id])
  ).length;

  return (
    <div className="space-y-5">
      <div className="clay-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-secondary border border-subtle text-[11px] font-bold text-accent">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Role-Calibrated Scenario Drills</span>
          </div>
          <h2 className="font-display text-2xl font-extrabold text-primary">
            100 Role MCQs &amp; Technical Scenario Bank
          </h2>
          <p className="text-xs sm:text-sm text-muted">
            Drill 100 Google Data Engineer MCQs, 100 Cloud Engineer (Data &amp; AI) MCQs, or topic-specific scenario sets with instant debriefs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('de-100')}
            className={`px-4 py-2 text-xs font-bold cursor-pointer ${
              mode === 'de-100' ? 'clay-btn-coral' : 'clay-pill'
            }`}
          >
            Google DE · 100 MCQs ({deCount}/100)
          </button>
          <button
            type="button"
            onClick={() => setMode('ce-100')}
            className={`px-4 py-2 text-xs font-bold cursor-pointer ${
              mode === 'ce-100' ? 'clay-btn-coral' : 'clay-pill'
            }`}
          >
            Cloud Data &amp; AI · 100 MCQs ({ceCount}/100)
          </button>
          <button
            type="button"
            onClick={() => setMode('track-mcqs')}
            className={`px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              mode === 'track-mcqs' ? 'clay-btn-teal' : 'clay-pill'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>All Track MCQ Sets</span>
          </button>
        </div>
      </div>

      {mode === 'de-100' && (
        <CompanyWiseMcqPanel
          roleId={'data-engineer' as CompanyRoleId}
          progress={progress}
          onRecordMcqAnswer={onRecordMcqAnswer}
          onResetMcqSet={onResetMcqSet}
          onSetQuestionConfidence={onSetQuestionConfidence}
          onSavePersonalNote={onSavePersonalNote}
          onScheduleRevisionReminder={onScheduleRevisionReminder}
        />
      )}

      {mode === 'ce-100' && (
        <CompanyWiseMcqPanel
          roleId={'cloud-engineer-data-ai' as CompanyRoleId}
          progress={progress}
          onRecordMcqAnswer={onRecordMcqAnswer}
          onResetMcqSet={onResetMcqSet}
          onSetQuestionConfidence={onSetQuestionConfidence}
          onSavePersonalNote={onSavePersonalNote}
          onScheduleRevisionReminder={onScheduleRevisionReminder}
        />
      )}

      {mode === 'track-mcqs' && (
        <McqBankView
          progress={progress}
          selectedTrackId={selectedTrackId}
          onSelectTrack={onSelectTrack}
          onRecordMcqAnswer={onRecordMcqAnswer}
          onResetMcqSet={onResetMcqSet}
          onMarkMcqBriefingRead={onMarkMcqBriefingRead}
          onAskCopilot={onAskCopilot}
          onActiveQuestionChange={onActiveQuestionChange}
          onSavePersonalNote={onSavePersonalNote}
          onScheduleRevisionReminder={onScheduleRevisionReminder}
        />
      )}
    </div>
  );
};
