import { resolveQuestionDomainAndFormat } from '../data/industryDomainCatalog';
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
    selectedDomain: 'ALL',
    selectedDataFormat: 'ALL',
    sortOrder: 'shuffled',
    statusFilter: 'all',
    confidenceFilter: 'ALL',
    page: 1,
  };
}

function deterministicScore(seedStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministic balanced shuffle across Easy / Medium / Hard & topics so every page
 * feels like a realistic mixed interview drill instead of rigid Easy -> Medium -> Hard blocks.
 */
function shuffleBalancedMix(
  items: SubClusteredQuestionItem[],
  trackId: TrackId
): SubClusteredQuestionItem[] {
  const easy = items
    .filter((i) => i.question.difficulty === 'Easy')
    .sort((a, b) => deterministicScore(`${trackId}-${a.question.id}`) - deterministicScore(`${trackId}-${b.question.id}`));
  const medium = items
    .filter((i) => i.question.difficulty === 'Medium')
    .sort((a, b) => deterministicScore(`${trackId}-${a.question.id}`) - deterministicScore(`${trackId}-${b.question.id}`));
  const hard = items
    .filter((i) => i.question.difficulty === 'Hard')
    .sort((a, b) => deterministicScore(`${trackId}-${a.question.id}`) - deterministicScore(`${trackId}-${b.question.id}`));

  const mixed: SubClusteredQuestionItem[] = [];
  const maxLen = Math.max(easy.length, medium.length, hard.length);
  for (let idx = 0; idx < maxLen; idx++) {
    // Interleave Medium, Easy, Hard with rotating deterministic cadence
    const cycle = idx % 3;
    if (cycle === 0) {
      if (idx < medium.length) mixed.push(medium[idx]);
      if (idx < easy.length) mixed.push(easy[idx]);
      if (idx < hard.length) mixed.push(hard[idx]);
    } else if (cycle === 1) {
      if (idx < easy.length) mixed.push(easy[idx]);
      if (idx < hard.length) mixed.push(hard[idx]);
      if (idx < medium.length) mixed.push(medium[idx]);
    } else {
      if (idx < hard.length) mixed.push(hard[idx]);
      if (idx < medium.length) mixed.push(medium[idx]);
      if (idx < easy.length) mixed.push(easy[idx]);
    }
  }
  return mixed;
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
    const { domain, dataFormat } = resolveQuestionDomainAndFormat(q);

    if (
      filters.selectedDomain &&
      filters.selectedDomain !== 'ALL' &&
      domain.id !== filters.selectedDomain
    ) {
      return false;
    }
    if (
      filters.selectedDataFormat &&
      filters.selectedDataFormat !== 'ALL' &&
      dataFormat.id !== filters.selectedDataFormat
    ) {
      return false;
    }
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
      } ${entry.subCluster} ${domain.label} ${dataFormat.label} ${q.title} ${(
        q.alternateTitles || []
      ).join(' ')} ${(q.alternatePromptWordings || []).join(' ')} ${q.company} ${q.concept} ${
        q.dsaPattern || ''
      } ${q.approachType || ''} ${q.variantOfId ? 'variant different approach' : ''} ${q.tags.join(
        ' '
      )}`.toLowerCase();
      if (!hay.includes(qLower)) return false;
    }
    return true;
  });

  const ordered =
    filters.sortOrder === 'clustered'
      ? filtered
      : shuffleBalancedMix(filtered, selectedTrackId);

  // Re-number sequential listIndex cleanly across active filters
  return ordered.map((entry, idx) => ({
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
