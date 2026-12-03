import { Question } from '../../types/platform';
import { buildCuratedSqlQuestions } from './leetcodeSqlHelpers';
import { LEETCODE_SQL_PART_1 } from './leetcodeSqlPart1';
import { LEETCODE_SQL_PART_2 } from './leetcodeSqlPart2';

export const LEETCODE_SQL_QUESTIONS: Question[] = buildCuratedSqlQuestions('leetcode-sql', [
  ...LEETCODE_SQL_PART_1,
  ...LEETCODE_SQL_PART_2,
]);
