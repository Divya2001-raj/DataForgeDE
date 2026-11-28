import { Difficulty, McqBriefing, McqDebrief, McqQuestion, McqSet, TrackId } from '../../types/platform';

export interface RawMcqInput {
  difficulty: Difficulty;
  conceptTag: string;
  scenarioPrompt: string;
  codeSnippet?: string;
  codeLanguage?: McqQuestion['codeLanguage'];
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  debrief: McqDebrief;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createPrng(seed: number): () => number {
  let state = seed || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithPrng<T>(items: T[], rand: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildMcqSet(params: {
  id: string;
  setNumber: number;
  trackId: TrackId;
  trackSetIndex: number;
  title: string;
  focusSummary: string;
  briefing: McqBriefing;
  items: RawMcqInput[];
}): McqSet {
  const rand = createPrng(hashSeed(`${params.id}:${params.setNumber}`));
  const balancedTargetSlots = shuffleWithPrng(
    params.items.map((_, idx) => (idx % 4) as 0 | 1 | 2 | 3),
    rand
  );

  return {
    id: params.id,
    setNumber: params.setNumber,
    trackId: params.trackId,
    trackSetIndex: params.trackSetIndex,
    title: params.title,
    focusSummary: params.focusSummary,
    briefing: params.briefing,
    questions: params.items.map((item, idx) => {
      const targetCorrectSlot = balancedTargetSlots[idx];
      const wrongOrigIndices = shuffleWithPrng(
        ([0, 1, 2, 3] as const).filter((origIdx) => origIdx !== item.correctIndex),
        rand
      );

      const perm: [number, number, number, number] = [0, 0, 0, 0];
      let wrongCursor = 0;
      for (let slot = 0; slot < 4; slot += 1) {
        if (slot === targetCorrectSlot) {
          perm[slot] = item.correctIndex;
        } else {
          perm[slot] = wrongOrigIndices[wrongCursor];
          wrongCursor += 1;
        }
      }

      const permutedOptions: [string, string, string, string] = [
        item.options[perm[0]],
        item.options[perm[1]],
        item.options[perm[2]],
        item.options[perm[3]],
      ];

      const permutedWhyOptionsFail: [string, string, string, string] = [
        item.debrief.whyOptionsFail[perm[0]],
        item.debrief.whyOptionsFail[perm[1]],
        item.debrief.whyOptionsFail[perm[2]],
        item.debrief.whyOptionsFail[perm[3]],
      ];

      return {
        id: `${params.id}-q${String(idx + 1).padStart(2, '0')}`,
        setId: params.id,
        trackId: params.trackId,
        numberInSet: idx + 1,
        difficulty: item.difficulty,
        conceptTag: item.conceptTag,
        scenarioPrompt: item.scenarioPrompt,
        codeSnippet: item.codeSnippet,
        codeLanguage: item.codeLanguage,
        options: permutedOptions,
        correctIndex: targetCorrectSlot,
        debrief: {
          whyCorrectWorks: item.debrief.whyCorrectWorks,
          whyOptionsFail: permutedWhyOptionsFail,
          interviewerFollowUp: item.debrief.interviewerFollowUp,
        },
      };
    }),
  };
}
