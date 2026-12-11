import type { Coordinates, IncidentCategory } from '../types/incident';
import type {
  PriorityAssessment,
  PriorityLevel,
  PriorityOverride,
  PriorityReason,
} from '../types/priority';

export interface PriorityEvaluationInput {
  category: IncidentCategory;
  isSos: boolean;
  lifeThreatening: boolean;
  affectedPeople: number | null;
  coordinates: Coordinates | null;
  description: string;
  createdAt: string;
  now?: Date;
  existingOverride?: PriorityOverride | null;
}

const CRITICAL_CATEGORIES: ReadonlySet<IncidentCategory> = new Set([
  'medical',
  'collapse',
  'trapped',
  'fire',
]);

const MODERATE_CATEGORIES: ReadonlySet<IncidentCategory> = new Set([
  'flood',
  'utility',
  'supply',
]);

/**
 * Deterministic, explainable priority classifier.
 * Evaluates urgency, category, people affected, report age, and data reliability.
 */
export function evaluatePriority(input: PriorityEvaluationInput): PriorityAssessment {
  const now = input.now ?? new Date();
  const reasons: PriorityReason[] = [];
  let score = 0;
  let hasReliabilityWarning = false;

  if (input.isSos) {
    const pts = 30;
    score += pts;
    reasons.push({
      code: 'SOS_URGENCY',
      points: pts,
      detail: 'Triggered via Emergency SOS beacon',
    });
  }

  if (input.lifeThreatening) {
    const pts = 45;
    score += pts;
    reasons.push({
      code: 'LIFE_THREATENING',
      points: pts,
      detail: 'Immediate life-threatening risk reported',
    });
  }

  if (CRITICAL_CATEGORIES.has(input.category)) {
    const pts = 25;
    score += pts;
    reasons.push({
      code: 'CRITICAL_CATEGORY',
      points: pts,
      detail: `High-risk incident category (${input.category})`,
    });
  } else if (input.category === 'flood') {
    const pts = 20;
    score += pts;
    reasons.push({
      code: 'CRITICAL_CATEGORY',
      points: pts,
      detail: 'Flood emergency requiring rapid response',
    });
  } else if (MODERATE_CATEGORIES.has(input.category)) {
    const pts = 10;
    score += pts;
    reasons.push({
      code: 'MODERATE_CATEGORY',
      points: pts,
      detail: `Infrastructure or supply disruption (${input.category})`,
    });
  } else {
    const pts = 5;
    score += pts;
    reasons.push({
      code: 'MODERATE_CATEGORY',
      points: pts,
      detail: 'General incident category',
    });
  }

  if (input.affectedPeople !== null) {
    if (input.affectedPeople >= 10) {
      const pts = 25;
      score += pts;
      reasons.push({
        code: 'HIGH_CASUALTY_COUNT',
        points: pts,
        detail: `${input.affectedPeople} people affected (mass impact >= 10)`,
      });
    } else if (input.affectedPeople >= 3) {
      const pts = 15;
      score += pts;
      reasons.push({
        code: 'MULTIPLE_AFFECTED',
        points: pts,
        detail: `${input.affectedPeople} people affected (>= 3)`,
      });
    }
  } else {
    const pts = 5;
    score += pts;
    hasReliabilityWarning = true;
    reasons.push({
      code: 'UNKNOWN_AFFECTED_COUNT',
      points: pts,
      detail: 'Affected people count unknown — flagged for verification',
    });
  }

  const createdMs = Date.parse(input.createdAt);
  if (!Number.isNaN(createdMs)) {
    const elapsedMinutes = Math.max(0, (now.getTime() - createdMs) / 60000);
    if (elapsedMinutes >= 60) {
      const pts = 15;
      score += pts;
      reasons.push({
        code: 'PROLONGED_UNRESOLVED',
        points: pts,
        detail: `Report elapsed ${Math.floor(elapsedMinutes)} min without resolution`,
      });
    } else if (elapsedMinutes >= 20) {
      const pts = 8;
      score += pts;
      reasons.push({
        code: 'AGING_REPORT',
        points: pts,
        detail: `Report elapsed ${Math.floor(elapsedMinutes)} min`,
      });
    }
  }

  if (input.coordinates === null) {
    const pts = 5;
    score += pts;
    hasReliabilityWarning = true;
    reasons.push({
      code: 'MISSING_COORDINATES',
      points: pts,
      detail: 'GPS coordinates unavailable — manual location confirmation needed',
    });
  } else if (
    input.coordinates.accuracyMeters !== null &&
    input.coordinates.accuracyMeters > 150
  ) {
    const pts = 3;
    score += pts;
    hasReliabilityWarning = true;
    reasons.push({
      code: 'LOW_GPS_ACCURACY',
      points: pts,
      detail: `Low GPS precision (±${Math.round(input.coordinates.accuracyMeters)}m)`,
    });
  }

  if (input.description.trim().length < 15) {
    const pts = 3;
    score += pts;
    hasReliabilityWarning = true;
    reasons.push({
      code: 'SPARSE_DESCRIPTION',
      points: pts,
      detail: 'Short incident description — details may be incomplete',
    });
  }

  const computedLevel: PriorityLevel =
    score >= 60 ? 'HIGH' : score >= 30 ? 'MEDIUM' : 'LOW';

  const override = input.existingOverride ?? null;
  const effectiveLevel = override ? override.level : computedLevel;

  if (override) {
    reasons.unshift({
      code: 'COORDINATOR_OVERRIDE',
      points: 0,
      detail: `Coordinator ${override.actorId} overrode ${override.previousLevel} -> ${override.level}: ${override.reason}`,
    });
  }

  return {
    level: effectiveLevel,
    computedLevel,
    score,
    reasons,
    hasReliabilityWarning,
    evaluatedAt: now.toISOString(),
    override,
  };
}

/**
 * Applies an authorized coordinator override while preserving the computed score and reasons.
 */
export function buildCoordinatorPriorityOverride(
  current: PriorityAssessment,
  newLevel: PriorityLevel,
  actorId: string,
  reason: string,
  now: Date = new Date(),
): PriorityAssessment {
  const cleanActor = actorId.trim();
  const cleanReason = reason.trim();

  if (!cleanActor) {
    throw new Error('Coordinator actor ID is required for priority override.');
  }
  if (cleanReason.length < 5) {
    throw new Error('Override reason must be at least 5 characters.');
  }

  const override: PriorityOverride = {
    level: newLevel,
    previousLevel: current.level,
    actorId: cleanActor,
    reason: cleanReason,
    overriddenAt: now.toISOString(),
  };

  const baseReasons = current.reasons.filter((r) => r.code !== 'COORDINATOR_OVERRIDE');

  return {
    ...current,
    level: newLevel,
    evaluatedAt: now.toISOString(),
    override,
    reasons: [
      {
        code: 'COORDINATOR_OVERRIDE',
        points: 0,
        detail: `Coordinator ${cleanActor} overrode ${current.level} -> ${newLevel}: ${cleanReason}`,
      },
      ...baseReasons,
    ],
  };
}
