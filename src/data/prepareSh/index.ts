import { Problem } from '../types';
import { PREPARE_SQL_DEFS, materializePrepareSql } from './sql';
import { PREPARE_SNOWFLAKE_DEFS } from './snowflake';
import { PREPARE_SH_SQL_SNAPSHOTS } from './sqlSnapshots';
import { PREPARE_SH_PYSPARK_PROBLEMS } from './pyspark';
import { PREPARE_SH_PYTHON_PROBLEMS } from './python';
import { PREPARE_SH_GIT_PROBLEMS } from './git';
import { PREPARE_SH_DEVOPS_PROBLEMS } from './devops';
import { PREPARE_SH_DSA_PROBLEMS } from './dsa';

export const PREPARE_SH_SQL_PROBLEMS: Problem[] = materializePrepareSql(
  PREPARE_SQL_DEFS,
  'SQL',
  'SQL',
  PREPARE_SH_SQL_SNAPSHOTS
);

export const PREPARE_SH_SNOWFLAKE_PROBLEMS: Problem[] = materializePrepareSql(
  PREPARE_SNOWFLAKE_DEFS,
  'Data Engineering',
  'Snowflake',
  PREPARE_SH_SQL_SNAPSHOTS
);

export {
  PREPARE_SH_PYSPARK_PROBLEMS,
  PREPARE_SH_PYTHON_PROBLEMS,
  PREPARE_SH_GIT_PROBLEMS,
  PREPARE_SH_DEVOPS_PROBLEMS,
  PREPARE_SH_DSA_PROBLEMS,
};

function dedupeById(items: Problem[]): Problem[] {
  const seen = new Set<string>();
  const out: Problem[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

export const PREPARE_SH_PROBLEMS: Problem[] = dedupeById([
  ...PREPARE_SH_SQL_PROBLEMS,
  ...PREPARE_SH_SNOWFLAKE_PROBLEMS,
  ...PREPARE_SH_PYSPARK_PROBLEMS,
  ...PREPARE_SH_PYTHON_PROBLEMS,
  ...PREPARE_SH_GIT_PROBLEMS,
  ...PREPARE_SH_DEVOPS_PROBLEMS,
  ...PREPARE_SH_DSA_PROBLEMS,
]);

export const PREPARE_SH_SECTIONS = [
  'All',
  'SQL',
  'Snowflake',
  'PySpark',
  'Python',
  'Git',
  'DevOps',
  'DSA',
  'More',
] as const;

export type PrepareShSectionFilter = (typeof PREPARE_SH_SECTIONS)[number];
