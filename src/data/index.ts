import { Problem, ProblemDataset, TrackId } from './types';
import { SQL_PROBLEMS as RAW_SQL_PROBLEMS } from './sqlProblems';
import { PYTHON_PROBLEMS as RAW_PYTHON_PROBLEMS } from './pythonProblems';
import { DSA_PROBLEMS as RAW_DSA_PROBLEMS, NEETCODE_12_TOPICS } from './dsaProblems';
import { PYSPARK_PROBLEMS as RAW_PYSPARK_PROBLEMS } from './pysparkProblems';
import { MODELING_PROBLEMS } from './modelingProblems';
import { SYSTEM_DESIGN_PROBLEMS, SYSTEM_DESIGN_CHECKLIST_13 } from './systemDesignProblems';
import { DE_SCENARIOS } from './deScenarios';
import { AI_PROBLEMS, AI_PROBLEM_ITEMS } from './aiProblems';
import { DE_KNOWLEDGE_CATEGORIES, DE_KNOWLEDGE_ITEMS } from './deKnowledge';
import {
  SENIOR_DE_PROBLEMS as RAW_SENIOR_DE_PROBLEMS,
  SENIOR_DE_ROUNDS,
  getDailySeniorDeProblem,
  getLocalDateKey,
} from './seniorDeProblems';
import { SDE_SQL_DEFS } from './seniorDeSqlDefs';
import { SDE_SQL_SNAPSHOTS } from './seniorDeSqlSnapshots';
import { SDE_PY_DEFS, SDE_PYSPARK_FIXTURES } from './seniorDeCodeDefs';
import { SDE_PY_SNAPSHOTS } from './seniorDePySnapshots';
import { SQL_TABLE_CATALOG } from '../engines/sqlDatasets';
import { SQL_SEED_TABLE_ROWS, SQL_TEST_CASE_SNAPSHOTS } from './sqlFixtureSnapshots';
import { PY_DSA_FIXTURE_SNAPSHOTS } from './pyDsaFixtureSnapshots';
import { getPySparkFixtures } from './pysparkFixtures';
import { validateCodingFixtures } from './fixtureValidator';
import { buildDialectConfigsForSqlProblem } from '../engines/sqlDialectTranspiler';
import { enrichProblemComplexity } from './complexityMetadata';
import {
  PREPARE_SH_DEVOPS_PROBLEMS,
  PREPARE_SH_DSA_PROBLEMS,
  PREPARE_SH_GIT_PROBLEMS,
  PREPARE_SH_PROBLEMS,
  PREPARE_SH_PYSPARK_PROBLEMS,
  PREPARE_SH_PYTHON_PROBLEMS,
  PREPARE_SH_SECTIONS,
  PREPARE_SH_SNOWFLAKE_PROBLEMS,
  PREPARE_SH_SQL_PROBLEMS,
} from './prepareSh';

const SDE_SQL_DEF_MAP = Object.fromEntries(SDE_SQL_DEFS.map((d) => [d.id, d]));
const SDE_PY_DEF_MAP = Object.fromEntries(SDE_PY_DEFS.map((d) => [d.id, d]));

function hydrateSeniorDeProblem(p: Problem): Problem {
  // SQL round (SDE-001..SDE-015)
  const sqlDef = SDE_SQL_DEF_MAP[p.id];
  if (sqlDef) {
    const testCases = SDE_SQL_SNAPSHOTS[p.id] ?? [];
    const firstTc = testCases[0];
    const exampleOutput =
      firstTc && Array.isArray(firstTc.expectedRowsOrValue)
        ? `${firstTc.expectedColumns.join(' | ')} (${firstTc.expectedRowsOrValue.length} row${firstTc.expectedRowsOrValue.length === 1 ? '' : 's'})`
        : 'See structured output table below.';
    const tableNames = sqlDef.datasets.map((d) => d.name);
    const baseSdeSql: Problem = {
      ...p,
      sqlTables: tableNames,
      sqlOrderMatters: sqlDef.orderSensitive,
      sqlExpectedQuery: sqlDef.expectedQuery,
      starterCode: sqlDef.starterCode,
      solutionCode: sqlDef.expectedQuery,
      datasets: sqlDef.datasets,
      testCases,
      examples: [
        {
          input: `Tables: ${sqlDef.datasets.map((d) => `${d.name} (${d.sampleRows.length} sample rows)`).join(', ')}`,
          output: exampleOutput,
        },
      ],
    };
    const dialectMeta = buildDialectConfigsForSqlProblem(baseSdeSql);
    return {
      ...baseSdeSql,
      defaultDialect: dialectMeta.defaultDialect,
      dialects: dialectMeta.dialects,
    };
  }

  // PySpark round (SDE-016..SDE-030)
  const sparkFx = SDE_PYSPARK_FIXTURES[p.id];
  if (sparkFx) {
    const firstTc = sparkFx.testCases[0];
    return {
      ...p,
      datasets: sparkFx.datasets,
      testCases: sparkFx.testCases,
      starterCode: sparkFx.starterCode,
      solutionCode: sparkFx.solutionCode,
      pysparkRules: sparkFx.pysparkRules,
      pysparkAntiPatterns: sparkFx.pysparkAntiPatterns,
      examples: [
        {
          input: sparkFx.datasets
            .map((d) => `${d.name}(${d.columns.map((c) => `${c.name}:${c.type}`).join(', ')})`)
            .join(' · '),
          output:
            firstTc && Array.isArray(firstTc.expectedRowsOrValue)
              ? `${firstTc.expectedColumns.join(' | ')} (${firstTc.expectedRowsOrValue.length} sample row${firstTc.expectedRowsOrValue.length === 1 ? '' : 's'})`
              : 'Structured DataFrame output',
        },
      ],
    };
  }

  // Python/DSA round (SDE-031..SDE-045)
  const pyDef = SDE_PY_DEF_MAP[p.id];
  if (pyDef) {
    const testCases = SDE_PY_SNAPSHOTS[p.id] ?? [];
    const firstTc = testCases[0];
    return {
      ...p,
      starterCode: pyDef.starter,
      solutionCode: pyDef.solution,
      datasets: [
        {
          name: pyDef.inputName,
          description: `Executable Python input fixture for ${p.id}`,
          columns: [
            { name: 'expression', type: 'str', role: 'Input', nullable: false },
            { name: 'expected_json', type: 'json', role: 'Output', nullable: false },
          ],
          sampleRows: testCases.map((tc) => [
            tc.pythonExpression ?? '',
            tc.expectedJson ?? '',
          ]),
        },
      ],
      testCases,
      pythonTests: testCases.map((tc) => ({
        name: tc.label,
        expression: tc.pythonExpression ?? '',
        expectedJson: tc.expectedJson ?? 'null',
      })),
      examples: firstTc
        ? [
            {
              input: firstTc.pythonExpression ?? '',
              output: firstTc.expectedJson ?? '',
            },
          ]
        : p.examples,
    };
  }

  return p;
}

const SQL_CATALOG_MAP = Object.fromEntries(SQL_TABLE_CATALOG.map((t) => [t.name, t]));

function hydrateSqlProblem(p: Problem): Problem {
  const tableNames = p.sqlTables && p.sqlTables.length > 0 ? p.sqlTables : ['customers'];
  const datasets: ProblemDataset[] = tableNames.map((tName) => {
    const meta = SQL_CATALOG_MAP[tName];
    const rows = SQL_SEED_TABLE_ROWS[tName] ?? [];
    return {
      name: tName,
      description: meta?.description,
      columns: (meta?.columns ?? []).map((c) => ({
        name: c.name,
        type: c.type,
        role: c.key === 'PK' ? 'PK' : c.key === 'FK' ? 'FK' : 'Input',
        nullable: c.key !== 'PK',
        constraint: c.key === 'PK' ? 'PRIMARY KEY · NOT NULL' : c.key === 'FK' ? 'FOREIGN KEY' : 'NULLABLE',
      })),
      sampleRows: rows.slice(0, 6),
    };
  });

  const testCases = SQL_TEST_CASE_SNAPSHOTS[p.id] ?? [];
  const firstTc = testCases[0];
  const exampleOutput =
    firstTc && Array.isArray(firstTc.expectedRowsOrValue)
      ? `${firstTc.expectedColumns.join(' | ')} (${firstTc.expectedRowsOrValue.length} row${firstTc.expectedRowsOrValue.length === 1 ? '' : 's'})`
      : 'See structured output table below.';

  const cleanStarter = [
    `-- Available tables: ${tableNames.join(', ')}`,
    firstTc?.expectedColumns?.length
      ? `-- Expected columns: ${firstTc.expectedColumns.join(', ')}`
      : '',
    `-- Write your SQL query below (press Ctrl/Cmd+Enter to Run)`,
    `SELECT`,
    `  -- columns`,
    `FROM ${tableNames[0]}`,
    `;`,
  ]
    .filter(Boolean)
    .join('\n');

  const baseSql: Problem = {
    ...p,
    starterCode: cleanStarter,
    datasets,
    testCases,
    examples: [
      {
        input: `Tables: ${tableNames.map((t) => `${t} (${(SQL_SEED_TABLE_ROWS[t] ?? []).length} rows)`).join(', ')}`,
        output: exampleOutput,
      },
    ],
  };
  const dialectMeta = buildDialectConfigsForSqlProblem(baseSql);
  return {
    ...baseSql,
    defaultDialect: dialectMeta.defaultDialect,
    dialects: dialectMeta.dialects,
  };
}

function hydratePyDsaProblem(p: Problem): Problem {
  const snap = PY_DSA_FIXTURE_SNAPSHOTS[p.id];
  if (!snap) return p;
  const edgeRe = /empty|null|none|zero|single|cant|fail|cycle|min|boundary/i;
  const ordered = [...snap.testCases].sort((a, b) => {
    const ae = edgeRe.test(a.description || '') || a.pythonExpression?.includes('([])') || a.pythonExpression?.includes('("")') ? 1 : 0;
    const be = edgeRe.test(b.description || '') || b.pythonExpression?.includes('([])') || b.pythonExpression?.includes('("")') ? 1 : 0;
    return ae - be;
  });
  const labels = ['Happy Path', 'Scale/Tie', 'Edge Cases'] as const;
  const relabeled = ordered.map((tc, i) => ({
    ...tc,
    id: `${p.id}-TC${i + 1}`,
    label: labels[i] ?? 'Edge Cases',
  }));
  return {
    ...p,
    datasets: snap.datasets,
    testCases: relabeled,
    pythonTests: relabeled.map((tc) => ({
      name: tc.label,
      expression: tc.pythonExpression || (typeof tc.inputData === 'string' ? tc.inputData : ''),
      expectedJson: tc.expectedJson || (typeof tc.expectedRowsOrValue === 'string' ? tc.expectedRowsOrValue : '[]'),
    })),
    examples: relabeled.slice(0, 2).map((tc) => ({
      input: tc.pythonExpression || (typeof tc.inputData === 'string' ? tc.inputData : ''),
      output: tc.expectedJson || (typeof tc.expectedRowsOrValue === 'string' ? tc.expectedRowsOrValue : ''),
    })),
  };
}

function hydratePySparkProblem(p: Problem): Problem {
  const bundle = getPySparkFixtures(
    p.id,
    p.title,
    p.topic,
    p.prompt,
    (p.pysparkRules ?? []).map((r) => r.label)
  );
  const firstTc = bundle.testCases[0];
  return {
    ...p,
    datasets: bundle.datasets,
    testCases: bundle.testCases,
    examples: [
      {
        input: bundle.datasets.map((d) => `${d.name}(${d.columns.map((c) => `${c.name}:${c.type}`).join(', ')})`).join(' · '),
        output: firstTc
          ? `${firstTc.expectedColumns.join(' | ')} (${Array.isArray(firstTc.expectedRowsOrValue) ? firstTc.expectedRowsOrValue.length : 1} sample rows)`
          : 'Structured DataFrame output',
      },
    ],
  };
}

function attachSqlDialects(p: Problem): Problem {
  const dialectMeta = buildDialectConfigsForSqlProblem(p);
  return {
    ...p,
    defaultDialect: p.defaultDialect ?? dialectMeta.defaultDialect,
    dialects: p.dialects ?? dialectMeta.dialects,
  };
}

// Deterministically select 30 unique Senior DE problems (5 from each of the 6 rounds)
// so every 6-day cycle rotates through SQL, PySpark, Python/DSA, Modeling, System Design, and AI/ML & Behavioral.
export const SPRINT_30_SENIOR_DE_IDS: string[] = Array.from({ length: 30 }, (_, idx) => {
  const roundIdx = idx % 6; // 0..5 -> 15 items per round (SDE-001..015, 016..030, ...)
  const pickInRound = Math.floor(idx / 6); // 0..4
  const sdeNum = roundIdx * 15 + pickInRound + 1;
  return `SDE-${String(sdeNum).padStart(3, '0')}`;
});

const SPRINT_DAY_BY_SDE_ID = new Map<string, number>(
  SPRINT_30_SENIOR_DE_IDS.map((id, idx) => [id, idx + 1])
);

export const SQL_PROBLEMS: Problem[] = [
  ...RAW_SQL_PROBLEMS.map(hydrateSqlProblem),
  ...PREPARE_SH_SQL_PROBLEMS.map(attachSqlDialects),
].map(enrichProblemComplexity);
export const PYTHON_PROBLEMS: Problem[] = [
  ...RAW_PYTHON_PROBLEMS.map(hydratePyDsaProblem),
  ...PREPARE_SH_PYTHON_PROBLEMS,
].map(enrichProblemComplexity);
export const DSA_PROBLEMS: Problem[] = [
  ...RAW_DSA_PROBLEMS.map(hydratePyDsaProblem),
  ...PREPARE_SH_DSA_PROBLEMS,
].map(enrichProblemComplexity);
export const PYSPARK_PROBLEMS: Problem[] = [
  ...RAW_PYSPARK_PROBLEMS.map(hydratePySparkProblem),
  ...PREPARE_SH_PYSPARK_PROBLEMS,
].map(enrichProblemComplexity);
export const ALL_DE_SCENARIOS: Problem[] = [
  ...DE_SCENARIOS,
  ...PREPARE_SH_SNOWFLAKE_PROBLEMS.map(attachSqlDialects),
  ...PREPARE_SH_GIT_PROBLEMS,
  ...PREPARE_SH_DEVOPS_PROBLEMS,
].map(enrichProblemComplexity);
export const SENIOR_DE_PROBLEMS: Problem[] = RAW_SENIOR_DE_PROBLEMS.map((p) => {
  const hydrated = hydrateSeniorDeProblem(p);
  const sprintDay = SPRINT_DAY_BY_SDE_ID.get(hydrated.id);
  return enrichProblemComplexity(sprintDay ? { ...hydrated, sprintDay } : hydrated);
});

export {
  NEETCODE_12_TOPICS,
  MODELING_PROBLEMS,
  SYSTEM_DESIGN_PROBLEMS,
  SYSTEM_DESIGN_CHECKLIST_13,
  DE_SCENARIOS,
  AI_PROBLEMS,
  AI_PROBLEM_ITEMS,
  DE_KNOWLEDGE_ITEMS,
  DE_KNOWLEDGE_CATEGORIES,
  SENIOR_DE_ROUNDS,
  getDailySeniorDeProblem,
  getLocalDateKey,
  PREPARE_SH_PROBLEMS,
  PREPARE_SH_SECTIONS,
};

function dedupeProblemsById(list: Problem[]): Problem[] {
  const seen = new Set<string>();
  const result: Problem[] = [];
  for (const item of list) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    result.push(item);
  }
  return result;
}

export const ALL_PROBLEMS: Problem[] = dedupeProblemsById([
  ...SQL_PROBLEMS,
  ...PYTHON_PROBLEMS,
  ...DSA_PROBLEMS,
  ...PYSPARK_PROBLEMS,
  ...MODELING_PROBLEMS,
  ...SYSTEM_DESIGN_PROBLEMS,
  ...ALL_DE_SCENARIOS,
  ...SENIOR_DE_PROBLEMS,
  ...AI_PROBLEMS,
]);

export const FIXTURE_INTEGRITY_REPORT = validateCodingFixtures(ALL_PROBLEMS);
if (!FIXTURE_INTEGRITY_REPORT.valid) {
  console.error('[Practice] Coding fixture validation FAILED:', FIXTURE_INTEGRITY_REPORT.issues.slice(0, 10));
}

export const PROBLEMS_BY_ID: Record<string, Problem> = Object.fromEntries(
  ALL_PROBLEMS.map((p) => [p.id, p])
);

export const PROBLEMS_BY_TRACK: Record<TrackId, Problem[]> = {
  SQL: SQL_PROBLEMS,
  Python: PYTHON_PROBLEMS,
  DSA: DSA_PROBLEMS,
  PySpark: PYSPARK_PROBLEMS,
  'Data Modelling': MODELING_PROBLEMS,
  'System Design': SYSTEM_DESIGN_PROBLEMS,
  'Data Engineering': ALL_DE_SCENARIOS,
  'Senior DE': SENIOR_DE_PROBLEMS,
  'AI / GenAI': AI_PROBLEMS,
};

export const TARGET_COMPANIES = [
  'Google',
  'Amazon',
  'Microsoft',
  'Walmart',
  'JPMorgan',
  'Goldman Sachs',
  'EPAM',
  'Deloitte',
  'EY',
  'NielsenIQ',
  'Accenture',
] as const;

export function getProblemById(id: string): Problem | undefined {
  return PROBLEMS_BY_ID[id];
}
