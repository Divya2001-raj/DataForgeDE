import { TrackId } from '../types/platform';
import { SelfContainedStudyGuide } from './studyGuideGlossary';
import { TRACK_STUDY_GUIDES_PART_1 } from './trackStudyGuidesPart1';
import { TRACK_STUDY_GUIDES_PART_2 } from './trackStudyGuidesPart2';
import { TRACK_STUDY_GUIDES_CURATED } from './trackStudyGuidesCurated';

export const TRACK_STUDY_GUIDES: Record<TrackId, SelfContainedStudyGuide> = {
  ...TRACK_STUDY_GUIDES_PART_1,
  ...TRACK_STUDY_GUIDES_PART_2,
  ...TRACK_STUDY_GUIDES_CURATED,
} as Record<TrackId, SelfContainedStudyGuide>;

export function getTrackStudyGuide(trackId: TrackId): SelfContainedStudyGuide {
  return TRACK_STUDY_GUIDES[trackId] || TRACK_STUDY_GUIDES.sql;
}
