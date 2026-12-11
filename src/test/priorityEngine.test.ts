import { describe, expect, it } from 'vitest';
import {
  buildCoordinatorPriorityOverride,
  evaluatePriority,
} from '../services/priorityEngine';

describe('Smart Priority Engine', () => {
  it('classifies life-threatening SOS with multiple affected people as HIGH with clear reasons', () => {
    const assessment = evaluatePriority({
      category: 'trapped',
      isSos: true,
      lifeThreatening: true,
      affectedPeople: 5,
      coordinates: {
        lat: 12.97,
        lng: 77.59,
        accuracyMeters: 15,
        capturedAt: '2026-12-11T08:00:00.000Z',
        source: 'gps',
      },
      description: 'Five residents trapped on second floor as water rises.',
      createdAt: '2026-12-11T08:00:00.000Z',
      now: new Date('2026-12-11T08:05:00.000Z'),
    });

    expect(assessment.level).toBe('HIGH');
    expect(assessment.score).toBeGreaterThanOrEqual(60);
    expect(assessment.hasReliabilityWarning).toBe(false);
    expect(assessment.reasons.map((r) => r.code)).toEqual(
      expect.arrayContaining(['SOS_URGENCY', 'LIFE_THREATENING', 'CRITICAL_CATEGORY', 'MULTIPLE_AFFECTED']),
    );
  });

  it('flags missing coordinates, unknown affected count, and sparse description reliably', () => {
    const assessment = evaluatePriority({
      category: 'other',
      isSos: false,
      lifeThreatening: false,
      affectedPeople: null,
      coordinates: null,
      description: 'Need help',
      createdAt: '2026-12-11T08:00:00.000Z',
      now: new Date('2026-12-11T08:02:00.000Z'),
    });

    expect(assessment.level).toBe('LOW');
    expect(assessment.hasReliabilityWarning).toBe(true);
    expect(assessment.reasons.map((r) => r.code)).toEqual(
      expect.arrayContaining([
        'MISSING_COORDINATES',
        'UNKNOWN_AFFECTED_COUNT',
        'SPARSE_DESCRIPTION',
      ]),
    );
  });

  it('escalates aging unresolved reports deterministically', () => {
    const fresh = evaluatePriority({
      category: 'utility',
      isSos: false,
      lifeThreatening: false,
      affectedPeople: 4,
      coordinates: {
        lat: 13.0,
        lng: 77.6,
        accuracyMeters: 10,
        capturedAt: '2026-12-11T07:00:00.000Z',
        source: 'gps',
      },
      description: 'Broken water main flooding residential lane.',
      createdAt: '2026-12-11T07:00:00.000Z',
      now: new Date('2026-12-11T07:05:00.000Z'),
    });

    const aged = evaluatePriority({
      category: 'utility',
      isSos: false,
      lifeThreatening: false,
      affectedPeople: 4,
      coordinates: {
        lat: 13.0,
        lng: 77.6,
        accuracyMeters: 10,
        capturedAt: '2026-12-11T07:00:00.000Z',
        source: 'gps',
      },
      description: 'Broken water main flooding residential lane.',
      createdAt: '2026-12-11T07:00:00.000Z',
      now: new Date('2026-12-11T08:15:00.000Z'),
    });

    expect(aged.score).toBe(fresh.score + 15);
    expect(aged.reasons.some((r) => r.code === 'PROLONGED_UNRESOLVED')).toBe(true);
  });

  it('supports coordinator emergency override while preserving computed level', () => {
    const base = evaluatePriority({
      category: 'supply',
      isSos: false,
      lifeThreatening: false,
      affectedPeople: 2,
      coordinates: null,
      description: 'Medical clinic running low on backup generator fuel.',
      createdAt: '2026-12-11T08:00:00.000Z',
      now: new Date('2026-12-11T08:01:00.000Z'),
    });

    expect(base.level).toBe('LOW');

    const overridden = buildCoordinatorPriorityOverride(
      base,
      'HIGH',
      'COORD-42',
      'ICU patients depend on this clinic generator',
    );

    expect(overridden.level).toBe('HIGH');
    expect(overridden.computedLevel).toBe('LOW');
    expect(overridden.override?.actorId).toBe('COORD-42');
    expect(overridden.reasons[0]?.code).toBe('COORDINATOR_OVERRIDE');
  });
});
