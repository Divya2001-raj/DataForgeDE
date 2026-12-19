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

export function getPlainEnglishGoal(
  q: Pick<Question, 'title' | 'prompt' | 'goalSummary' | 'difficulty'> & {
    concept?: string;
    workspaceType?: Question['workspaceType'];
  }
): string {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

  const normalizedTitle = norm(q.title);

  if (q.goalSummary && q.goalSummary.trim().length > 0) {
    const cleaned = cleanGoalText(q.goalSummary);
    if (norm(cleaned) !== normalizedTitle) {
      return /[.!?]$/.test(cleaned) ? cleaned : `${cleaned}.`;
    }
  }

  let source = cleanGoalText(q.prompt || '');

  // Strip boilerplate trailing edge-case instruction sentences
  source = source
    .replace(/Handle edge cases including empty inputs, nulls, ties, and late-arriving records\.?/gi, '')
    .replace(/Ensure deterministic output, clean empty-input handling, and production-grade edge-case safety\.?/gi, '')
    .replace(/Implement\s+solve\([^)]*\)\s+in Python using the\s+[^.]+\s+pattern\s+for\s+/gi, 'Write a Python function for ')
    .trim();

  // Extract first clear sentence that doesn't simply repeat the title
  const sentences = source
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 12);

  let candidate =
    sentences.find((s) => norm(s) !== normalizedTitle && !normalizedTitle.startsWith(norm(s))) || '';

  if (!candidate || norm(candidate) === normalizedTitle) {
    const conceptPart = q.concept ? cleanGoalText(q.concept) : 'the core engineering pattern';
    if (q.workspaceType === 'conceptual') {
      candidate = `Explain the mechanics, trade-offs, and production failure modes of ${conceptPart}.`;
    } else if (q.workspaceType === 'architecture') {
      candidate = `Design a reliable, scalable end-to-end architecture applying ${conceptPart}.`;
    } else if (q.workspaceType === 'modeling') {
      candidate = `Define clean grain, keys, and relationships to model ${conceptPart}.`;
    } else {
      candidate = `Produce the expected deterministic result using ${conceptPart}.`;
    }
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
