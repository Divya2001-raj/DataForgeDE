import fs from 'node:fs';
import path from 'node:path';
import initSqlJs from 'sql.js';
import {
  AI_PROBLEMS,
  ALL_PROBLEMS,
  ALL_DE_SCENARIOS,
  DSA_PROBLEMS,
  MODELING_PROBLEMS,
  PYSPARK_PROBLEMS,
  PYTHON_PROBLEMS,
  SENIOR_DE_PROBLEMS,
  SQL_PROBLEMS,
  SYSTEM_DESIGN_PROBLEMS,
} from '../src/data/index';
import { PREPARE_SH_PROBLEMS } from '../src/data/prepareSh';
import { PROJECTS } from '../src/data/projects';
import { SPRINT_30_DAYS, assertSprint30Integrity } from '../src/data/sprint30';
import { SQL_BOOTSTRAP_SCRIPT } from '../src/engines/sqlDatasets';
import {
  analyzeSqlFailureDiagnostics,
  transpileSqlForLocalEngine,
} from '../src/engines/sqlDialectTranspiler';
import { validatePySparkCode } from '../src/engines/pysparkSimulator';
import { getCompanyMeta } from '../src/components/CompanyLogo';

const ROOT = process.cwd();
const errors: string[] = [];
const warnings: string[] = [];

function check(condition: boolean, label: string, detail?: string) {
  if (condition) {
    console.log(`PASS  ${label}${detail ? ` — ${detail}` : ''}`);
  } else {
    const msg = `${label}${detail ? ` — ${detail}` : ''}`;
    console.error(`FAIL  ${msg}`);
    errors.push(msg);
  }
}

function warn(label: string, detail: string) {
  console.warn(`WARN  ${label} — ${detail}`);
  warnings.push(`${label} — ${detail}`);
}

function walkFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

async function main() {
  console.log('=== Practice Quality Gate ===\n');

  // 1. Legacy & 12-day remnant scan
  const forbiddenRe = /DataForge|DECODE|Shutdown Sprint|dataforge_de_|dailyPlan|12-day|12 Day|144 unique|144 daily|144-problem|144 problems/;
  const targets = [
    ...walkFiles(path.join(ROOT, 'src')),
    path.join(ROOT, 'index.html'),
    path.join(ROOT, 'server.ts'),
    path.join(ROOT, 'vite.config.ts'),
    path.join(ROOT, 'metadata.json'),
  ].filter((f) => fs.existsSync(f));

  const legacyHits: string[] = [];
  for (const file of targets) {
    const content = fs.readFileSync(file, 'utf8');
    const lines = content.split('\n');
    lines.forEach((line, idx) => {
      if (forbiddenRe.test(line)) {
        legacyHits.push(`${path.relative(ROOT, file)}:${idx + 1}: ${line.trim().slice(0, 100)}`);
      }
    });
  }
  check(
    legacyHits.length === 0,
    'Zero legacy/12-day sprint references',
    legacyHits.length === 0 ? `scanned ${targets.length} files` : legacyHits.join(' | ')
  );

  // 2. Problem catalog uniqueness & expected bank sizes
  const idCounts = new Map<string, number>();
  for (const p of ALL_PROBLEMS) {
    idCounts.set(p.id, (idCounts.get(p.id) ?? 0) + 1);
  }
  const duplicateProblemIds = Array.from(idCounts.entries())
    .filter(([, count]) => count > 1)
    .map(([id, count]) => `${id}(x${count})`);
  check(
    duplicateProblemIds.length === 0,
    'All ALL_PROBLEMS IDs are unique',
    `${ALL_PROBLEMS.length} total problems`
  );

  const prepareShIds = new Set(PREPARE_SH_PROBLEMS.map((p) => p.id));
  check(
    prepareShIds.size === PREPARE_SH_PROBLEMS.length && PREPARE_SH_PROBLEMS.length === 189,
    'prepare.sh bank intact & unique',
    `${PREPARE_SH_PROBLEMS.length} items (${prepareShIds.size} unique)`
  );

  const seniorDeIds = new Set(SENIOR_DE_PROBLEMS.map((p) => p.id));
  check(
    seniorDeIds.size === SENIOR_DE_PROBLEMS.length && SENIOR_DE_PROBLEMS.length === 90,
    'Senior DE bank intact & unique',
    `${SENIOR_DE_PROBLEMS.length} items (${seniorDeIds.size} unique)`
  );

  const seniorWithSprintDay = SENIOR_DE_PROBLEMS.filter((p) => typeof p.sprintDay === 'number');
  check(
    seniorWithSprintDay.length === 30,
    'Senior DE sprintDay links',
    `${seniorWithSprintDay.length} paired items tagged sprintDay 1..30`
  );

  check(
    MODELING_PROBLEMS.length >= 30 && SYSTEM_DESIGN_PROBLEMS.length >= 30,
    'Modeling & System Design banks cover 30 days',
    `Modeling=${MODELING_PROBLEMS.length}, SystemDesign=${SYSTEM_DESIGN_PROBLEMS.length}`
  );

  const aiIds = new Set(AI_PROBLEMS.map((p) => p.id));
  check(
    aiIds.size === AI_PROBLEMS.length && AI_PROBLEMS.length === 30,
    'AI / GenAI bank intact & unique (AI-001..AI-030)',
    `${AI_PROBLEMS.length} items (${aiIds.size} unique)`
  );

  console.log(
    `INFO  Track counts — SQL:${SQL_PROBLEMS.length} Python:${PYTHON_PROBLEMS.length} DSA:${DSA_PROBLEMS.length} PySpark:${PYSPARK_PROBLEMS.length} Modeling:${MODELING_PROBLEMS.length} Design:${SYSTEM_DESIGN_PROBLEMS.length} DE:${ALL_DE_SCENARIOS.length} SeniorDE:${SENIOR_DE_PROBLEMS.length} AI:${AI_PROBLEMS.length}`
  );

  // 3. 30-day sprint integrity
  const sprintReport = assertSprint30Integrity();
  check(
    sprintReport.valid &&
      sprintReport.dayCount === 30 &&
      sprintReport.slotsPerDay === 9 &&
      sprintReport.uniqueCoreCount === 240 &&
      sprintReport.uniqueSeniorDeCount === 30 &&
      sprintReport.totalItems === 270,
    '30-day sprint integrity (9 slots/day = 270 unique assignments)',
    `days=${sprintReport.dayCount} core=${sprintReport.uniqueCoreCount} senior=${sprintReport.uniqueSeniorDeCount} total=${sprintReport.totalItems} missing=${sprintReport.missingIds.length} dupes=${sprintReport.duplicateIds.length}`
  );

  const phases = new Set(SPRINT_30_DAYS.map((d) => d.phase));
  check(phases.size === 5, '30-day sprint covers 5 phases', `${phases.size} phases`);

  // 4. Zero hardcoded generic constraint strings check
  const genericConstraintRe =
    /Tables available:|Floating-point numeric outputs are compared within 0\.01|Row order is verified strictly\.|Row order is ignored during comparison\.|Executed locally inside Pyodide|Runs live in browser via Pyodide\.|Runs locally in Python 3 \(Pyodide\)|Validated locally via PySpark Logical Simulator/;
  const genericConstraintHits: string[] = [];
  for (const p of ALL_PROBLEMS) {
    for (const c of p.constraints ?? []) {
      if (genericConstraintRe.test(c)) {
        genericConstraintHits.push(`${p.id}: ${c.slice(0, 60)}`);
      }
    }
  }
  check(
    genericConstraintHits.length === 0,
    'Zero hardcoded generic runtime/grading constraints in catalog',
    genericConstraintHits.length === 0
      ? `checked ${ALL_PROBLEMS.length} problems`
      : `${genericConstraintHits.length} hit(s): ${genericConstraintHits.slice(0, 3).join(' | ')}`
  );

  // 4b. Projects & CompanyLogo checks
  const projectIds = new Set(PROJECTS.map((p) => p.id));
  check(
    PROJECTS.length === 18 && projectIds.size === 18,
    '18 unique Hands-On Projects catalog',
    `${PROJECTS.length} projects, ${PROJECTS.reduce((a, p) => a + p.tasks.length, 0)} total tasks`
  );
  const allCompanies = new Set<string>();
  for (const p of ALL_PROBLEMS) for (const c of p.companies) if (c) allCompanies.add(c);
  for (const proj of PROJECTS) for (const c of proj.companies) if (c) allCompanies.add(c);
  const unresolvedLogos = Array.from(allCompanies).filter((c) => !getCompanyMeta(c).abbr);
  check(
    unresolvedLogos.length === 0,
    'All referenced companies resolve offline CompanyLogo badges',
    `${allCompanies.size} unique companies verified`
  );

  // Check duplicate constraints summary (informational warning)
  const constraintGroups = new Map<string, string[]>();
  for (const p of ALL_PROBLEMS) {
    if (!p.constraints || p.constraints.length === 0) continue;
    const key = p.constraints.map((c) => c.trim()).join(' || ');
    if (key.length < 25) continue;
    const arr = constraintGroups.get(key) ?? [];
    arr.push(p.id);
    constraintGroups.set(key, arr);
  }
  const dupConstraintGroups = Array.from(constraintGroups.entries()).filter(
    ([, ids]) => ids.length > 2
  );
  if (dupConstraintGroups.length > 0) {
    warn(
      'Repeated constraints detected',
      `${dupConstraintGroups.length} constraint template(s) shared by >2 problems (top: ${dupConstraintGroups
        .sort((a, b) => b[1].length - a[1].length)
        .slice(0, 3)
        .map(([, ids]) => `${ids.length}x [${ids.slice(0, 3).join(',')}...]`)
        .join('; ')})`
    );
  } else {
    check(true, 'No excessive duplicate constraints (>2x)');
  }

  // Check Modeling & System Design constraints specifically are all unique
  const modelingConstraintSet = new Set(
    MODELING_PROBLEMS.map((p) => (p.constraints ?? []).join(' || '))
  );
  check(
    modelingConstraintSet.size === MODELING_PROBLEMS.length,
    'Data Modelling problems have distinct constraints',
    `${modelingConstraintSet.size}/${MODELING_PROBLEMS.length}`
  );
  const designConstraintSet = new Set(
    SYSTEM_DESIGN_PROBLEMS.map((p) => (p.constraints ?? []).join(' || '))
  );
  check(
    designConstraintSet.size === SYSTEM_DESIGN_PROBLEMS.length,
    'System Design problems have distinct constraints',
    `${designConstraintSet.size}/${SYSTEM_DESIGN_PROBLEMS.length}`
  );
  const aiConstraintSet = new Set(
    AI_PROBLEMS.map((p) => (p.constraints ?? []).join(' || '))
  );
  check(
    aiConstraintSet.size === AI_PROBLEMS.length,
    'AI / GenAI problems have distinct constraints',
    `${aiConstraintSet.size}/${AI_PROBLEMS.length}`
  );

  // Check SQL dialect attachment
  const sqlWithoutDialects = SQL_PROBLEMS.filter(
    (p) => !p.dialects || !p.dialects.mysql || !p.dialects.postgresql || !p.dialects.snowflake
  );
  check(
    sqlWithoutDialects.length === 0,
    'All SQL problems include mysql/postgresql/snowflake dialects',
    `${SQL_PROBLEMS.length - sqlWithoutDialects.length}/${SQL_PROBLEMS.length}`
  );

  // 5. Offline WASM & Workbox config check
  const wasmPublicPath = path.join(ROOT, 'public', 'wasm', 'sql-wasm.wasm');
  const wasmRootPath = path.join(ROOT, 'public', 'sql-wasm.wasm');
  check(
    fs.existsSync(wasmPublicPath) && fs.statSync(wasmPublicPath).size > 100_000,
    'public/wasm/sql-wasm.wasm present',
    fs.existsSync(wasmPublicPath) ? `${fs.statSync(wasmPublicPath).size} bytes` : 'missing'
  );
  check(
    fs.existsSync(wasmRootPath) && fs.statSync(wasmRootPath).size > 100_000,
    'public/sql-wasm.wasm fallback present',
    fs.existsSync(wasmRootPath) ? `${fs.statSync(wasmRootPath).size} bytes` : 'missing'
  );
  const viteConfig = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
  check(
    /globPatterns[\s\S]*wasm/.test(viteConfig),
    'vite.config.ts Workbox globPatterns precaches .wasm'
  );

  // 6. Golden-query offline smoke tests
  // 6a. sql.js direct execution from public/wasm/sql-wasm.wasm
  const wasmBuf = fs.readFileSync(wasmPublicPath);
  const wasmBinary = wasmBuf.buffer.slice(wasmBuf.byteOffset, wasmBuf.byteOffset + wasmBuf.byteLength);
  const SQL = await initSqlJs({ wasmBinary });
  const db = new SQL.Database();
  db.run(SQL_BOOTSTRAP_SCRIPT);

  const sampleSqlProblems = SQL_PROBLEMS.filter((p) => Boolean(p.sqlExpectedQuery)).slice(0, 5);
  let sqlPassCount = 0;
  for (const sp of sampleSqlProblems) {
    try {
      const res = db.exec(sp.sqlExpectedQuery!);
      if (res.length > 0 && res[0].columns.length > 0) sqlPassCount += 1;
    } catch (e) {
      errors.push(`SQL smoke test failed on ${sp.id}: ${(e as Error).message}`);
    }
  }
  check(
    sqlPassCount === sampleSqlProblems.length && sampleSqlProblems.length > 0,
    'SQL golden-query offline smoke tests (sql.js WASM)',
    `${sqlPassCount}/${sampleSqlProblems.length} passed`
  );

  // 6b. Snowflake/dbt transpiler shim tests
  const shimTests: { name: string; dialect: 'snowflake' | 'postgresql' | 'mysql'; sql: string; expectMode: string; mustMatch: RegExp }[] = [
    {
      name: 'QUALIFY rewrite',
      dialect: 'snowflake',
      sql: 'SELECT customer_id, amount, ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY amount DESC) AS rn FROM orders QUALIFY rn = 1;',
      expectMode: 'shim-adapted',
      mustMatch: /WHERE\s+rn\s*=\s*1/i,
    },
    {
      name: 'dbt ref + TRY_TO_DATE + ::TIMESTAMP_NTZ',
      dialect: 'snowflake',
      sql: "SELECT TRY_TO_DATE(created_at::TIMESTAMP_NTZ) AS d FROM {{ ref('stg_orders') }};",
      expectMode: 'shim-adapted',
      mustMatch: /FROM\s+stg_orders/i,
    },
    {
      name: 'LISTAGG rewrite',
      dialect: 'snowflake',
      sql: "SELECT customer_id, LISTAGG(status, ',') AS statuses FROM orders GROUP BY customer_id;",
      expectMode: 'shim-adapted',
      mustMatch: /GROUP_CONCAT/i,
    },
    {
      name: 'MySQL DAYOFWEEK rewrite',
      dialect: 'mysql',
      sql: 'SELECT DAYOFWEEK(order_date) AS dow FROM orders;',
      expectMode: 'shim-adapted',
      mustMatch: /strftime/i,
    },
    {
      name: 'Warehouse-only FLATTEN flagged syntax-checked',
      dialect: 'snowflake',
      sql: 'SELECT f.value FROM raw_events, LATERAL FLATTEN(input => raw_events.payload) f;',
      expectMode: 'syntax-checked',
      mustMatch: /FLATTEN/i,
    },
  ];
  for (const t of shimTests) {
    const res = transpileSqlForLocalEngine(t.sql, t.dialect);
    check(
      res.executionMode === t.expectMode && t.mustMatch.test(res.sql),
      `SQL shim: ${t.name}`,
      `mode=${res.executionMode} transforms=[${res.appliedTransforms.join(', ')}]`
    );
  }

  // Diagnostic hints smoke test
  const diagHints = analyzeSqlFailureDiagnostics(
    'SELECT id FROM orders GROUP BY id ORDER BY amount;',
    ['customer_id', 'total_amount'],
    ['id'],
    [['C1', 100.5]],
    [['C1', 100.2]],
    [{ row: 0, col: 1, columnName: 'total_amount', expected: '100.5', actual: '100.2' }],
    true
  );
  check(
    diagHints.length > 0,
    'SQL diff-first diagnostic hints generated',
    `${diagHints.length} hint(s)`
  );

  // 6c. PySpark simulator smoke test
  const sampleSpark = PYSPARK_PROBLEMS.find((p) => p.solutionCode && (p.pysparkRules?.length ?? 0) > 0);
  if (sampleSpark) {
    const sparkRes = validatePySparkCode(
      sampleSpark.solutionCode!,
      sampleSpark.pysparkRules ?? [],
      sampleSpark.pysparkAntiPatterns ?? []
    );
    check(
      sparkRes.syntaxErrors.length === 0,
      `PySpark simulator smoke test (${sampleSpark.id})`,
      `passed=${sparkRes.passed} ops=[${sparkRes.detectedOps.slice(0, 4).join(', ')}]`
    );
  } else {
    warn('PySpark simulator smoke test', 'No PySpark problem with solutionCode & rules found');
  }

  // 6d. Python & DSA fixture snapshots sanity
  const pyWithTests = [...PYTHON_PROBLEMS, ...DSA_PROBLEMS].filter(
    (p) => (p.pythonTests?.length ?? 0) > 0
  );
  let badJsonFixtures = 0;
  for (const p of pyWithTests) {
    for (const tc of p.pythonTests ?? []) {
      try {
        JSON.parse(tc.expectedJson);
      } catch {
        badJsonFixtures += 1;
      }
    }
  }
  check(
    pyWithTests.length > 0 && badJsonFixtures === 0,
    'Python/DSA fixture expectedJson validity',
    `${pyWithTests.length} problems checked, ${badJsonFixtures} invalid JSON`
  );

  // Summary
  console.log(`\n=== Summary: ${errors.length} error(s), ${warnings.length} warning(s) ===`);
  if (errors.length > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
