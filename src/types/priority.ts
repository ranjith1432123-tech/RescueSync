export type PriorityLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export type PriorityReasonCode =
  | 'SOS_URGENCY'
  | 'LIFE_THREATENING'
  | 'CRITICAL_CATEGORY'
  | 'MODERATE_CATEGORY'
  | 'HIGH_CASUALTY_COUNT'
  | 'MULTIPLE_AFFECTED'
  | 'PROLONGED_UNRESOLVED'
  | 'AGING_REPORT'
  | 'MISSING_COORDINATES'
  | 'LOW_GPS_ACCURACY'
  | 'UNKNOWN_AFFECTED_COUNT'
  | 'SPARSE_DESCRIPTION'
  | 'BASELINE_ASSESSMENT'
  | 'COORDINATOR_OVERRIDE';

export interface PriorityReason {
  code: PriorityReasonCode;
  points: number;
  detail: string;
}

export interface PriorityOverride {
  level: PriorityLevel;
  previousLevel: PriorityLevel;
  actorId: string;
  reason: string;
  overriddenAt: string;
}

export interface PriorityAssessment {
  level: PriorityLevel;
  computedLevel: PriorityLevel;
  score: number;
  reasons: PriorityReason[];
  hasReliabilityWarning: boolean;
  evaluatedAt: string;
  override: PriorityOverride | null;
}
