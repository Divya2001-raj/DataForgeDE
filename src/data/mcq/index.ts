import { McqQuestion, McqSet, TrackId } from '../../types/platform';
import { BEHAVIORAL_SETS_2_3 } from './behavioral_2_3';
import { CLOUD_SETS_1_2 } from './cloud_1_2';
import { CLOUD_SETS_3_4 } from './cloud_3_4';
import { CONCEPTS_SETS_1_2 } from './concepts_1_2';
import { CONCEPTS_SETS_3_4 } from './concepts_3_4';
import { CONCEPTS_SETS_5_6 } from './concepts_5_6';
import { CONCEPTS_3_DSA_1_SETS } from './concepts_3_dsa_1';
import { DATABRICKS_SETS_2_3 } from './databricks_2_3';
import { DATAOPS_SETS_1_2 } from './dataops_1_2';
import { DATAOPS_3_BEHAVIORAL_1_SETS } from './dataops_3_behavioral_1';
import { DSA_SETS_2_3 } from './dsa_2_3';
import { GENAI_SETS_1_2 } from './genai_1_2';
import { GENAI_3_MLFEATURES_1_SETS } from './genai_3_mlfeatures_1';
import { GEOSPATIAL_SETS_1_2 } from './geospatial_1_2';
import { GEOSPATIAL_3_MODELING_1_SETS } from './geospatial_3_modeling_1';
import { MLFEATURES_SETS_2_3 } from './mlfeatures_2_3';
import { MODELING_SETS_2_3 } from './modeling_2_3';
import { PYSPARK_SETS_1_2 } from './pyspark_1_2';
import { PYSPARK_SETS_3_4 } from './pyspark_3_4';
import { PYTHON_SETS_1_2 } from './python_1_2';
import { PYTHON_SETS_3_4 } from './python_3_4';
import { SNOWFLAKE_SETS_1_2 } from './snowflake_1_2';
import { SNOWFLAKE_3_DATABRICKS_1_SETS } from './snowflake_3_databricks_1';
import { SQL_SETS_1_2 } from './sql_1_2';
import { SQL_SETS_3_4 } from './sql_3_4';
import { SYSDESIGN_SETS_1_2 } from './sysdesign_1_2';
import { SYSDESIGN_SETS_3_4 } from './sysdesign_3_4';

export const ALL_MCQ_SETS: McqSet[] = [
  ...SQL_SETS_1_2,
  ...SQL_SETS_3_4,
  ...PYTHON_SETS_1_2,
  ...PYTHON_SETS_3_4,
  ...PYSPARK_SETS_1_2,
  ...PYSPARK_SETS_3_4,
  ...CLOUD_SETS_1_2,
  ...CLOUD_SETS_3_4,
  ...SYSDESIGN_SETS_1_2,
  ...SYSDESIGN_SETS_3_4,
  ...CONCEPTS_SETS_1_2,
  ...CONCEPTS_SETS_3_4,
  ...CONCEPTS_SETS_5_6,
  ...CONCEPTS_3_DSA_1_SETS,
  ...DSA_SETS_2_3,
  ...SNOWFLAKE_SETS_1_2,
  ...SNOWFLAKE_3_DATABRICKS_1_SETS,
  ...DATABRICKS_SETS_2_3,
  ...GEOSPATIAL_SETS_1_2,
  ...GEOSPATIAL_3_MODELING_1_SETS,
  ...MODELING_SETS_2_3,
  ...GENAI_SETS_1_2,
  ...GENAI_3_MLFEATURES_1_SETS,
  ...MLFEATURES_SETS_2_3,
  ...DATAOPS_SETS_1_2,
  ...DATAOPS_3_BEHAVIORAL_1_SETS,
  ...BEHAVIORAL_SETS_2_3,
].sort((a, b) => a.setNumber - b.setNumber);

export const ALL_MCQ_QUESTIONS: McqQuestion[] = ALL_MCQ_SETS.flatMap((set) => set.questions);

export const MCQ_SETS_BY_TRACK: Record<TrackId, McqSet[]> = ALL_MCQ_SETS.reduce(
  (acc, set) => {
    if (!acc[set.trackId]) {
      acc[set.trackId] = [];
    }
    acc[set.trackId].push(set);
    return acc;
  },
  {} as Record<TrackId, McqSet[]>
);

export function getMcqSetById(setId: string): McqSet | undefined {
  return ALL_MCQ_SETS.find((s) => s.id === setId);
}

export function getMcqSetsForTrack(trackId: TrackId): McqSet[] {
  return MCQ_SETS_BY_TRACK[trackId] ?? [];
}
