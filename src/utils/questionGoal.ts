import { Question } from '../types/platform';

function cleanGoalText(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#+\s*/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getPlainEnglishGoal(q: Pick<Question, 'title' | 'prompt' | 'goalSummary' | 'difficulty'>): string {
  if (q.goalSummary && q.goalSummary.trim().length > 0) {
    const cleaned = cleanGoalText(q.goalSummary);
    return /[.!?]$/.test(cleaned) ? cleaned : `${cleaned}.`;
  }

  let source = cleanGoalText(q.prompt || q.title);

  // Strip boilerplate trailing edge-case instruction sentences
  source = source
    .replace(/Handle edge cases including empty inputs, nulls, ties, and late-arriving records\.?/gi, '')
    .replace(/Ensure deterministic output, clean empty-input handling, and production-grade edge-case safety\.?/gi, '')
    .replace(/Implement\s+solve\([^)]*\)\s+in Python using the\s+[^.]+\s+pattern\s+for\s+/gi, 'Write a Python function for ')
    .trim();

  // Extract first clear sentence
  const firstSentenceMatch = source.match(/^(.{12,180}?[.!?])(?:\s|$)/);
  let candidate = firstSentenceMatch ? firstSentenceMatch[1].trim() : source;

  // Fallback to concise title-derived goal if sentence is still empty or overly long
  if (!candidate || candidate.length < 10) {
    candidate = cleanGoalText(q.title);
  }

  if (candidate.length > 165) {
    const trimmed = candidate.slice(0, 162);
    const lastSpace = trimmed.lastIndexOf(' ');
    candidate = `${(lastSpace > 80 ? trimmed.slice(0, lastSpace) : trimmed).replace(/[,:;.\s]+$/, '')}.`;
  }

  if (!/[.!?]$/.test(candidate)) {
    candidate = `${candidate}.`;
  }

  return candidate;
}
