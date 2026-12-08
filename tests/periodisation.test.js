import { describe, expect, it } from 'vitest';
import { getPeriodisationPlacement, periodisationWeekStart, shiftPeriodisationWeek } from '@/lib/periodisation';

describe('periodisation calendar weeks', () => {
  it('normalises the chosen date to Monday and moves by local calendar weeks', () => {
    expect(periodisationWeekStart('2026-12-13')).toBe('2026-12-07');
    expect(shiftPeriodisationWeek('2026-12-28', 1)).toBe('2027-01-04');
    expect(shiftPeriodisationWeek('2026-03-30', -1)).toBe('2026-03-23');
  });

  it('keeps the full block duration when a clinician moves its start', () => {
    const original = { week_start: '2026-12-07', duration_weeks: 4, goal: 'Build strength' };
    const moved = { ...original, week_start: shiftPeriodisationWeek(original.week_start, 2) };
    expect(getPeriodisationPlacement(moved, '2026-12-07', 12)).toMatchObject({ start: 2, end: 6 });
    expect(getPeriodisationPlacement(original, '2026-12-07', 12)).toMatchObject({ start: 0, end: 4 });
  });

  it('clips blocks at either edge of the visible timeline without changing their dates', () => {
    const block = { week_start: '2026-12-07', duration_weeks: 6 };
    expect(getPeriodisationPlacement(block, '2026-12-21', 2)).toEqual({ start: 0, end: 2, clippedStart: true, clippedEnd: true });
    expect(getPeriodisationPlacement(block, '2027-01-18', 12)).toBeNull();
  });
});
