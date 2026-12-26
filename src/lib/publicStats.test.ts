import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computePublicAggregates, sanitizePublicAggregates, viewPublicStats } from './publicStats';

const M = 60000;
const session = (id: string, end: Date, minutes: number) =>
  ({ id, kind: 'focus', phase: 'focus', start: end.getTime() - minutes * M, end: end.getTime(), ms: minutes * M, completed: true }) as any;
const now = new Date(2026, 11, 26, 14, 0);
const midnight = new Date(2026, 11, 27).getTime();

test("today counts only the owner's current day", () => {
  const a = computePublicAggregates([session('a', new Date(2026, 11, 25, 12), 60), session('b', new Date(2026, 11, 26, 12), 30)], 25, now);
  assert.equal(a.todayFocusMs, 30 * M);
  assert.equal(a.todayEndsAt, midnight);
  assert.equal(a.dailyAverageFocusMs, 45 * M);
});

test('a viewer sees 0 once the owner day is over, whatever the viewer timezone', () => {
  const p = { ...computePublicAggregates([session('b', new Date(2026, 11, 26, 12), 30)], 25, now), streakDays: 1 };
  assert.equal(viewPublicStats(p, midnight - 1).todayFocusMs, 30 * M);
  assert.equal(viewPublicStats(p, midnight).todayFocusMs, 0);
});

test('streak expires: goal met survives the next day, unmet ends today', () => {
  const met = computePublicAggregates([session('b', new Date(2026, 11, 26, 12), 30)], 25, now);
  assert.equal(viewPublicStats({ ...met, streakDays: 3 }, midnight).streakDays, 3);
  assert.equal(viewPublicStats({ ...met, streakDays: 3 }, met.streakEndsAt).streakDays, 0);
  const unmet = computePublicAggregates([], 25, now);
  assert.equal(viewPublicStats({ ...unmet, streakDays: 3 }, midnight).streakDays, 0);
});

test('profiles not yet published show unknown, not a fake zero', () => {
  assert.deepEqual(viewPublicStats({ streakDays: 4 }), { todayFocusMs: null, streakDays: 4, dailyAverageFocusMs: null });
  assert.deepEqual(sanitizePublicAggregates({ todayFocusMs: -1, todayEndsAt: NaN } as any), {});
});
