import { Problem, TrackId } from './types';

export type EffectiveTrack = Exclude<TrackId, 'Senior DE'>;

/**
 * Resolves the execution/workspace engine track for any problem, including
 * Senior DE (SDE-*) items whose round determines whether they run in the
 * SQL (DuckDB-WASM/sql.js), PySpark Logical Simulator, Python/DSA (Pyodide),
 * or Rubric/Architecture workspace.
 */
export function getEffectiveTrack(problem: Pick<Problem, 'track' | 'seniorDeRound' | 'topic'>): EffectiveTrack {
  if (problem.track !== 'Senior DE') {
    return problem.track;
  }
  switch (problem.seniorDeRound) {
    case 'SQL':
      return 'SQL';
    case 'PySpark':
      return 'PySpark';
    case 'Python/DSA':
      return /graph|heap|tree|interval|hash|dsu|sort|sliding/i.test(problem.topic) ? 'DSA' : 'Python';
    case 'Modeling':
      return 'Data Modelling';
    case 'System Design':
      return 'System Design';
    case 'AI/ML & Behavioral':
    default:
      return 'Data Engineering';
  }
}

export function isCodeExecutionTrack(track: EffectiveTrack): boolean {
  return track === 'SQL' || track === 'Python' || track === 'DSA' || track === 'PySpark';
}

export function isProblemCodeRound(problem: Pick<Problem, 'track' | 'seniorDeRound' | 'topic'>): boolean {
  return isCodeExecutionTrack(getEffectiveTrack(problem));
}
