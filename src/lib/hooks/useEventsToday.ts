'use client';

import { useMemo } from 'react';
import { format } from 'date-fns';
import { eventsOnDisplayDay, localDayFromKey, toDisplayDate } from '@/lib/utils/timeFormat';

/**
 * The events on today's displayed date, in their given order. Worked out again
 * only when the events, the date or the zone change, not on every render:
 * Glance's list and arc re-render on each tap, and checking every loaded event
 * against today through the timezone cost tens of milliseconds a time on a
 * wall tablet.
 */
export function useEventsToday<T extends { startTime: Date | number; endTime: Date | number; allDay: boolean }>(
  events: readonly T[],
  now: Date,
  timeZone?: string,
): T[] {
  const todayKey = format(toDisplayDate(now, timeZone), 'yyyy-MM-dd');
  return useMemo(() => eventsOnDisplayDay(events, localDayFromKey(todayKey), timeZone), [events, todayKey, timeZone]);
}
