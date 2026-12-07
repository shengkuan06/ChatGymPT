import { describe, expect, test } from 'vitest';
import type { Profile } from '../types';
import { getExercise } from '../exercises/library';
import { filterExercises } from '../safety/filter';
import { statusOf } from './LibraryScreen';

// Plan Phase 2: each card says why an exercise is or is not in her plans.
const NO = { heartCondition: false, chestPain: false, dizziness: false, recentSurgery: false };
const profile = (o: Partial<Profile> = {}): Profile => ({
  name: 'Ah Ma', language: 'en', ageBand: '70-79', mobility: 'independent', painAreas: [],
  activityLevel: '1-2', usualExercise: [], usualDuration: '10-20', fellPast12m: false,
  screening: NO, doctorCleared: false, schedule: { time: '09:00', days: [1] }, sessionMinutes: 10,
  emergencyContact: { name: 'Mei', relationship: 'daughter', phone: '0123456789' },
  cameraConsent: true, equipment: [], createdAt: '2026-12-07T09:00:00+08:00', ...o,
});
const status = (id: string, p: Profile) =>
  statusOf(getExercise(id)!, p, new Set(filterExercises(p).allowed.map((e) => e.id)));

describe('statusOf', () => {
  test('allowed → ok; above her level → locked', () => {
    expect(status('calf_raise', profile())).toBe('ok'); // level 2
    expect(status('one_leg_stand', profile())).toBe('locked');
  });
  test('weighted move without that equipment → equipment, with it → ok', () => {
    expect(status('hammer_curl', profile())).toBe('equipment');
    expect(status('hammer_curl', profile({ equipment: ['dumbbells'] }))).toBe('ok');
  });
  test('pain or seated-only → unsuited, not locked', () => {
    expect(status('mini_squat', profile({ painAreas: ['knee'] }))).toBe('unsuited');
    expect(status('calf_raise', profile({ mobility: 'aid' }))).toBe('unsuited');
  });
});
