import { Question, TrackId } from '../../types/platform';
import { applyProgressiveChains } from '../progressiveChains';
import { TRACKS_1_TO_4_QUESTIONS } from './tracks1to4';
import { TRACK_DSA_QUESTIONS } from './trackDsa';
import { TRACKS_5_TO_8_QUESTIONS } from './tracks5to8';
import { TRACKS_9_TO_12_QUESTIONS } from './tracks9to12';
import { TRACKS_13_TO_14_QUESTIONS } from './tracks13to14';
import { LEETCODE_SQL_QUESTIONS } from './leetcodeSql';
import { NEETCODE_SQL_QUESTIONS } from './neetcodeSql';
import { LEETNEET_QUESTIONS } from './leetneet';

export const ALL_QUESTIONS: Question[] = applyProgressiveChains([
  ...TRACKS_1_TO_4_QUESTIONS,
  ...TRACK_DSA_QUESTIONS,
  ...TRACKS_5_TO_8_QUESTIONS,
  ...TRACKS_9_TO_12_QUESTIONS,
  ...TRACKS_13_TO_14_QUESTIONS,
  ...LEETCODE_SQL_QUESTIONS,
  ...NEETCODE_SQL_QUESTIONS,
  ...LEETNEET_QUESTIONS,
]);

export const QUESTIONS_BY_TRACK: Record<TrackId, Question[]> = ALL_QUESTIONS.reduce(
  (acc, q) => {
    acc[q.trackId].push(q);
    return acc;
  },
  {
    concepts: [],
    sql: [],
    python: [],
    dsa: [],
    pyspark: [],
    snowflake: [],
    databricks: [],
    cloud: [],
    geospatial: [],
    modeling: [],
    sysdesign: [],
    genai: [],
    mlfeatures: [],
    dataops: [],
    behavioral: [],
    'leetcode-sql': [],
    'neetcode-sql': [],
    leetneet: [],
  } as Record<TrackId, Question[]>
);

export const ALL_CONCEPT_NAMES: string[] = Array.from(
  new Set(ALL_QUESTIONS.map((q) => q.concept))
).sort();

export const ALL_COMPANIES: string[] = Array.from(
  new Set(ALL_QUESTIONS.map((q) => q.company))
).sort();
