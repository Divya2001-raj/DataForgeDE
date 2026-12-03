import {
  Question,
  QuestionBankFilterState,
  TrackId,
  UserProgressState,
} from '../types/platform';

export const QUESTION_BANK_PAGE_SIZE = 25;

export function createDefaultBankFilters(): QuestionBankFilterState {
  return {
    searchQuery: '',
    selectedDiffs: [],
    selectedCompanies: [],
    selectedConcept: 'ALL',
    selectedPattern: 'ALL',
    statusFilter: 'all',
    confidenceFilter: 'ALL',
    page: 1,
  };
}

export function filterQuestionsForBank(
  trackQuestions: Question[],
  selectedTrackId: TrackId,
  filters: QuestionBankFilterState,
  progress: UserProgressState
): Question[] {
  const solvedSet = new Set(progress.solvedQuestionIds);
  const isDsaPatternTrack = selectedTrackId === 'dsa' || selectedTrackId === 'leetneet';
  const qLower = filters.searchQuery.trim().toLowerCase();

  return trackQuestions.filter((q) => {
    if (
      isDsaPatternTrack &&
      filters.selectedPattern !== 'ALL' &&
      q.dsaPattern !== filters.selectedPattern
    ) {
      return false;
    }
    if (filters.selectedDiffs.length > 0 && !filters.selectedDiffs.includes(q.difficulty)) {
      return false;
    }
    if (
      filters.selectedCompanies.length > 0 &&
      !filters.selectedCompanies.includes(q.company)
    ) {
      return false;
    }
    if (filters.selectedConcept !== 'ALL' && q.concept !== filters.selectedConcept) {
      return false;
    }
    if (filters.statusFilter === 'solved' && !solvedSet.has(q.id)) return false;
    if (filters.statusFilter === 'unsolved' && solvedSet.has(q.id)) return false;
    if (
      filters.confidenceFilter !== 'ALL' &&
      progress.questionConfidence?.[q.id] !== filters.confidenceFilter
    ) {
      return false;
    }
    if (qLower) {
      const hay = `${q.number} #${q.number} ${
        q.leetcodeNumber ? `lc ${q.leetcodeNumber} #${q.leetcodeNumber}` : ''
      } ${q.title} ${(q.alternateTitles || []).join(' ')} ${(
        q.alternatePromptWordings || []
      ).join(' ')} ${q.company} ${q.concept} ${q.dsaPattern || ''} ${q.tags.join(
        ' '
      )}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  });
}
