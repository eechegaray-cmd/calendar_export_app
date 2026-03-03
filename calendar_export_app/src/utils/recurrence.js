import {
  addDays,
  addWeeks,
  addMonths,
  addYears,
  isAfter,
  isBefore,
  parseISO,
} from 'date-fns';

const MAX_OCCURRENCES = 200;

function advance(date, recurrence) {
  switch (recurrence) {
    case 'daily':   return addDays(date, 1);
    case 'weekly':  return addWeeks(date, 1);
    case 'monthly': return addMonths(date, 1);
    case 'yearly':  return addYears(date, 1);
    default:        return null;
  }
}

function toDateStr(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function isExcluded(ev, dateStr) {
  return Array.isArray(ev.excludedDates) && ev.excludedDates.includes(dateStr);
}

function isPastUntil(ev, date) {
  if (!ev.repeatUntil) return false;
  const until = typeof ev.repeatUntil === 'string' ? parseISO(ev.repeatUntil) : ev.repeatUntil;
  return isAfter(date, until);
}

/**
 * Expands stored events into calendar-ready instances for [rangeStart, rangeEnd].
 *
 * Supports:
 *   excludedDates  — array of "yyyy-MM-dd" strings; matching occurrences are skipped
 *   repeatUntil    — ISO timestamp; no occurrences are generated after this point
 *   dailyTimes     — array of "HH:mm" strings for intra-day repetition (daily recurrence only)
 */
export function expandEvents(rawEvents, rangeStart, rangeEnd) {
  const expanded = [];

  for (const ev of rawEvents) {
    const start = typeof ev.start === 'string' ? parseISO(ev.start) : ev.start;
    const end   = typeof ev.end   === 'string' ? parseISO(ev.end)   : ev.end;
    const duration = end - start;

    // ── Non-recurring ────────────────────────────────────────────────
    if (ev.recurrence === 'none' || !ev.recurrence) {
      if (!isAfter(start, rangeEnd) && !isBefore(end, rangeStart)) {
        expanded.push({ ...ev, start, end });
      }
      continue;
    }

    // ── Daily with multiple intra-day times ──────────────────────────
    if (ev.recurrence === 'daily' && Array.isArray(ev.dailyTimes) && ev.dailyTimes.length > 0) {
      let currentDay = start;
      let dayCount = 0;

      while (!isAfter(currentDay, rangeEnd) && dayCount < MAX_OCCURRENCES) {
        if (isPastUntil(ev, currentDay)) break;

        const dateStr = toDateStr(currentDay);

        if (!isExcluded(ev, dateStr)) {
          for (const timeStr of ev.dailyTimes) {
            const instanceStart = new Date(`${dateStr}T${timeStr}:00`);
            const instanceEnd   = new Date(instanceStart.getTime() + duration);

            if (!isAfter(instanceStart, rangeEnd) && !isBefore(instanceEnd, rangeStart)) {
              expanded.push({
                ...ev,
                start: instanceStart,
                end: instanceEnd,
                id: `${ev.id}_${dateStr}_${timeStr}`,
                sourceId: ev.id,
              });
            }
          }
        }

        currentDay = addDays(currentDay, 1);
        dayCount++;
      }
      continue;
    }

    // ── All other recurrences (weekly / monthly / yearly / plain daily) ──
    let current = start;
    let count = 0;
    while (!isAfter(current, rangeEnd) && count < MAX_OCCURRENCES) {
      if (isPastUntil(ev, current)) break;

      const dateStr = toDateStr(current);
      const instanceEnd = new Date(current.getTime() + duration);

      if (!isExcluded(ev, dateStr) && !isBefore(instanceEnd, rangeStart)) {
        expanded.push({
          ...ev,
          start: new Date(current),
          end: instanceEnd,
          id: `${ev.id}_${current.getTime()}`,
          sourceId: ev.id,
        });
      }

      const next = advance(current, ev.recurrence);
      if (!next) break;
      current = next;
      count++;
    }
  }

  return expanded;
}
