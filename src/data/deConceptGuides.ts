import { DE_CONCEPT_GUIDES_DAYS_1_TO_3 } from './deConceptGuidesPart1a';
import { DE_CONCEPT_GUIDES_DAYS_4_TO_7 } from './deConceptGuidesPart1b';
import { DE_CONCEPT_GUIDES_DAYS_8_TO_10 } from './deConceptGuidesPart2a';
import { DE_CONCEPT_GUIDES_DAYS_11_TO_14 } from './deConceptGuidesPart2b';
import { DeConceptGuide } from './deConceptGuidesTypes';

export {
  PLAYBOOK_LAYERS,
  type DeConceptGuide,
  type PlaybookEntry,
  type PlaybookLayerId,
  type PlaybookLayerMeta,
} from './deConceptGuidesTypes';

export const DE_CONCEPT_GUIDES: DeConceptGuide[] = [
  ...DE_CONCEPT_GUIDES_DAYS_1_TO_3,
  ...DE_CONCEPT_GUIDES_DAYS_4_TO_7,
  ...DE_CONCEPT_GUIDES_DAYS_8_TO_10,
  ...DE_CONCEPT_GUIDES_DAYS_11_TO_14,
];

export function getDeConceptGuideByDay(dayNumber: number): DeConceptGuide | null {
  return DE_CONCEPT_GUIDES.find((g) => g.dayNumber === dayNumber) || null;
}

export function getDeConceptGuideByQuestionId(
  questionId: string,
  preferredDay?: number
): DeConceptGuide | null {
  if (typeof preferredDay === 'number') {
    const byDay = DE_CONCEPT_GUIDES.find(
      (g) => g.dayNumber === preferredDay && g.questionId === questionId
    );
    if (byDay) return byDay;
  }
  return DE_CONCEPT_GUIDES.find((g) => g.questionId === questionId) || null;
}
