import { Problem, TestCaseLabel } from './types';

export interface FixtureValidationIssue {
  problemId: string;
  track: string;
  reason: string;
}

export interface FixtureIntegrityReport {
  valid: boolean;
  checkedCount: number;
  issueCount: number;
  issues: FixtureValidationIssue[];
}

const REQUIRED_LABELS: TestCaseLabel[] = ['Happy Path', 'Scale/Tie', 'Edge Cases'];
const PLACEHOLDER_RE = /verified live against the reference|spark dataframe input\(s\)|passing logical ast validation/i;

export function validateCodingFixtures(problems: Problem[]): FixtureIntegrityReport {
  const issues: FixtureValidationIssue[] = [];
  let checkedCount = 0;

  for (const p of problems) {
    if (
      p.track !== 'SQL' &&
      p.track !== 'Python' &&
      p.track !== 'DSA' &&
      p.track !== 'PySpark'
    ) {
      continue;
    }
    checkedCount++;

    if (!p.datasets || p.datasets.length === 0) {
      issues.push({ problemId: p.id, track: p.track, reason: 'Missing datasets/inputs array.' });
    } else {
      for (const ds of p.datasets) {
        if (!ds.columns || ds.columns.length === 0) {
          issues.push({ problemId: p.id, track: p.track, reason: `Dataset "${ds.name}" has no columns.` });
        }
        if (!ds.sampleRows || ds.sampleRows.length === 0) {
          issues.push({ problemId: p.id, track: p.track, reason: `Dataset "${ds.name}" has no sampleRows.` });
        }
      }
    }

    if (!p.testCases || p.testCases.length < 3) {
      issues.push({
        problemId: p.id,
        track: p.track,
        reason: `Expected at least 3 testCases, found ${p.testCases?.length ?? 0}.`,
      });
    } else {
      const labels = new Set(p.testCases.map((tc) => tc.label));
      for (const req of REQUIRED_LABELS) {
        if (!labels.has(req)) {
          issues.push({ problemId: p.id, track: p.track, reason: `Missing required test case label "${req}".` });
        }
      }
      for (const tc of p.testCases) {
        if (!tc.expectedColumns || tc.expectedColumns.length === 0) {
          issues.push({ problemId: p.id, track: p.track, reason: `Test case "${tc.id}" has empty expectedColumns.` });
        }
        if (tc.expectedRowsOrValue === undefined || tc.expectedRowsOrValue === null) {
          issues.push({ problemId: p.id, track: p.track, reason: `Test case "${tc.id}" missing expectedRowsOrValue.` });
        }
      }
    }

    for (const ex of p.examples) {
      if (PLACEHOLDER_RE.test(ex.input) || PLACEHOLDER_RE.test(ex.output)) {
        issues.push({
          problemId: p.id,
          track: p.track,
          reason: 'Contains forbidden placeholder example prose.',
        });
      }
    }
  }

  return {
    valid: issues.length === 0,
    checkedCount,
    issueCount: issues.length,
    issues,
  };
}
