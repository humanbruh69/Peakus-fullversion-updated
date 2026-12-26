/**
 * publicStats.ts
 *
 * Aggregate numbers shown on another pilot's Wanted Poster. Pure (no Firebase).
 *
 * "Today" is the OWNER's local day. Instead of a date string (ambiguous across
 * timezones) the owner publishes the absolute instant their day ends; any viewer,
 * anywhere, shows 0 once that instant has passed.
 */
import type { Session } from '../types';
import { addLocalDays, computeStats, getLocalStartOfDay } from './statsEngine';
import { DAY_MS } from './sessionLog';

export interface PublicAggregates {
  todayFocusMs: number;
  todayEndsAt: number;
  /** The published streak is only alive until this instant unless the owner focuses again. */
  streakEndsAt: number;
  dailyAverageFocusMs: number;
}

export function computePublicAggregates(
  sessions: Session[],
  streakGoalMinutes = 25,
  now: Date = new Date()
): PublicAggregates {
  const stats = computeStats(sessions, [], streakGoalMinutes, now);
  const tomorrow = addLocalDays(getLocalStartOfDay(now), 1);
  return {
    todayFocusMs: Math.round(Math.min(DAY_MS, stats.todayFocusMs)),
    todayEndsAt: tomorrow.getTime(),
    // Goal already met today -> the streak survives through tomorrow as well.
    streakEndsAt: (stats.todayGoalMet ? addLocalDays(tomorrow, 1) : tomorrow).getTime(),
    dailyAverageFocusMs: Math.round(Math.min(DAY_MS, stats.dailyAverageFocusMs)),
  };
}

/** Keep only well-formed aggregate fields; absent stays absent (never `undefined` keys). */
export function sanitizePublicAggregates(input: Partial<PublicAggregates>): Partial<PublicAggregates> {
  const out: Partial<PublicAggregates> = {};
  const keys = ['todayFocusMs', 'todayEndsAt', 'streakEndsAt', 'dailyAverageFocusMs'] as const;
  for (const key of keys) {
    const value = input[key];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) continue;
    const isDuration = key === 'todayFocusMs' || key === 'dailyAverageFocusMs';
    out[key] = Math.round(isDuration ? Math.min(DAY_MS, value) : value);
  }
  return out;
}

/** What a viewer should display right now. `null` = the owner has not published it yet. */
export function viewPublicStats(
  profile: Partial<PublicAggregates> & { streakDays: number },
  now = Date.now()
): { todayFocusMs: number | null; streakDays: number; dailyAverageFocusMs: number | null } {
  const { todayFocusMs, todayEndsAt, streakEndsAt, dailyAverageFocusMs } = profile;
  return {
    todayFocusMs:
      typeof todayFocusMs === 'number' && typeof todayEndsAt === 'number'
        ? now < todayEndsAt
          ? todayFocusMs
          : 0
        : null,
    streakDays: typeof streakEndsAt === 'number' && now >= streakEndsAt ? 0 : profile.streakDays,
    dailyAverageFocusMs: typeof dailyAverageFocusMs === 'number' ? dailyAverageFocusMs : null,
  };
}
