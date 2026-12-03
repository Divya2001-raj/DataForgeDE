import { Question } from '../../types/platform';
import { buildCuratedSqlQuestions } from './leetcodeSqlHelpers';
import { NEETCODE_SQL_PART_1 } from './neetcodeSqlPart1';
import { NEETCODE_SQL_PART_2 } from './neetcodeSqlPart2';

export const NEETCODE_SQL_QUESTIONS: Question[] = buildCuratedSqlQuestions('neetcode-sql', [
  ...NEETCODE_SQL_PART_1,
  ...NEETCODE_SQL_PART_2,
]);
