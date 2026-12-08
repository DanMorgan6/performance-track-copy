import { addWeeks, differenceInCalendarWeeks, format, parseISO, startOfWeek } from 'date-fns';

const MONDAY = { weekStartsOn: 1 };

export const PERIODISATION_STREAMS = [
  { name: 'Motor control', style: 'border-violet-400/50 bg-violet-900 text-violet-100' },
  { name: 'Hypertrophy', style: 'border-pink-400/50 bg-pink-950 text-pink-100' },
  { name: 'Strength', style: 'border-blue-400/50 bg-blue-950 text-blue-100' },
  { name: 'Plyometrics', style: 'border-amber-400/50 bg-amber-950 text-amber-100' },
  { name: 'Return to running', style: 'border-emerald-400/50 bg-emerald-950 text-emerald-100' },
  { name: 'Return to training', style: 'border-lime-400/50 bg-lime-950 text-lime-100' },
];

export function periodisationWeekStart(date) {
  return format(startOfWeek(typeof date === 'string' ? parseISO(date) : date, MONDAY), 'yyyy-MM-dd');
}

export function shiftPeriodisationWeek(week, count) {
  return format(addWeeks(parseISO(week), count), 'yyyy-MM-dd');
}

export function getPeriodisationPlacement(block, firstWeek, weeksVisible, offset = 0) {
  const start = differenceInCalendarWeeks(parseISO(block.week_start), parseISO(firstWeek), MONDAY) + offset;
  const end = start + block.duration_weeks;
  if (end <= 0 || start >= weeksVisible) return null;
  return { start: Math.max(0, start), end: Math.min(weeksVisible, end), clippedStart: start < 0, clippedEnd: end > weeksVisible };
}
