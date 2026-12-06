import {
  Question,
  QuestionBankFilterState,
  TrackId,
  UserProgressState,
} from '../types/platform';
import {
  organizeQuestionsBySubCluster,
  SubClusteredQuestionItem,
} from './questionSubClusters';

export const QUESTION_BANK_PAGE_SIZE = 25;

export function createDefaultBankFilters(): QuestionBankFilterState {
  return {
    searchQuery: '',
    selectedDiffs: [],
    selectedCompanies: [],
    selectedConcept: 'ALL',
    selectedPattern: 'ALL',
    selectedSubCluster: 'ALL',
    selectedApproachType: 'ALL',
    statusFilter: 'all',
    confidenceFilter: 'ALL',
    page: 1,
  };
}

export function filterQuestionItemsForBank(
  trackQuestions: Question[],
  selectedTrackId: TrackId,
  filters: QuestionBankFilterState,
  progress: UserProgressState
): SubClusteredQuestionItem[] {
  const solvedSet = new Set(progress.solvedQuestionIds);
  const isDsaPatternTrack = selectedTrackId === 'dsa' || selectedTrackId === 'leetneet';
  const qLower = filters.searchQuery.trim().toLowerCase();

  // Group existing track questions into progressive topic sub-clusters first
  const subClustered = organizeQuestionsBySubCluster(trackQuestions, selectedTrackId);

  const filtered = subClustered.filter((entry) => {
    const q = entry.question;
    if (
      filters.selectedSubCluster !== 'ALL' &&
      entry.subCluster !== filters.selectedSubCluster
    ) {
      return false;
    }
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
    if (
      filters.selectedApproachType &&
      filters.selectedApproachType !== 'ALL' &&
      q.approachType !== filters.selectedApproachType
    ) {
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
      const hay = `${entry.listIndex} #${entry.listIndex} ${q.number} #${q.number} ${
        q.leetcodeNumber ? `lc ${q.leetcodeNumber} lc#${q.leetcodeNumber} #${q.leetcodeNumber}` : ''
      } ${entry.subCluster} ${q.title} ${(q.alternateTitles || []).join(' ')} ${(
        q.alternatePromptWordings || []
      ).join(' ')} ${q.company} ${q.concept} ${q.dsaPattern || ''} ${q.approachType || ''} ${
        q.variantOfId ? 'variant different approach' : ''
      } ${q.tags.join(' ')}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  });

  // Re-number sequential listIndex cleanly across active filters
  return filtered.map((entry, idx) => ({
    ...entry,
    listIndex: idx + 1,
  }));
}

export function filterQuestionsForBank(
  trackQuestions: Question[],
  selectedTrackId: TrackId,
  filters: QuestionBankFilterState,
  progress: UserProgressState
): Question[] {
  return filterQuestionItemsForBank(trackQuestions, selectedTrackId, filters, progress).map(
    (entry) => entry.question
  );
}
