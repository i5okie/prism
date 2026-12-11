'use client';

/**
 * The coming days as sentences, bottom left of Today (#805): the day in bold
 * in its own column, the sentence beside it, wrapping under itself and never
 * under the day. Words come from src/lib/today/sentences.ts.
 */
import { useEffect, useMemo, useState } from 'react';
import { useLocale } from 'next-intl';
import { format } from 'date-fns';
import type { CalendarEvent } from '@/types/calendar';
import { useTimeFormat } from '@/components/providers';
import { bucketEventsByDisplayDay, formatBareTime, localDayFromKey, toDisplayDate } from '@/lib/utils/timeFormat';
import { comingDays, SENTENCES, type SentenceLocale } from '@/lib/today/sentences';

/** Calendar group id to the person's name, for groups that belong to a person. */
function useCalendarPeople(): Map<string, string> {
  const [people, setPeople] = useState<Map<string, string>>(new Map());
  useEffect(() => {
    let active = true;
    fetch('/api/calendar-groups')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { groups?: Array<{ id: string; name: string; userId?: string | null }> } | null) => {
        if (!active || !data?.groups) return;
        setPeople(new Map(data.groups.filter((g) => g.userId).map((g) => [g.id, g.name])));
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);
  return people;
}

export function ComingDays({ events, now, daysAhead = SENTENCES.daysAheadDefault }: {
  events: CalendarEvent[];
  now: Date;
  daysAhead?: number;
}) {
  const locale = useLocale();
  const { timeFormat, displayTimezone } = useTimeFormat();
  const people = useCalendarPeople();
  const todayKey = format(toDisplayDate(now, displayTimezone), 'yyyy-MM-dd');

  // The week after today, so days past the limit can fold into "later this
  // week". Sorted into days once per change of events, day or zone, not on
  // every render: on a wall tablet the old per-day, per-event check was a
  // quarter of a second each time anything on the screen changed.
  const week = useMemo(() => {
    const today = localDayFromKey(todayKey);
    const days = Array.from({ length: 7 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i + 1));
    const buckets = bucketEventsByDisplayDay(events, days, displayTimezone);
    return days.map((day, i) => ({
      day,
      events: buckets[i]!.sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.startTime.getTime() - b.startTime.getTime()),
    }));
  }, [events, todayKey, displayTimezone]);

  const days = week.map(({ day, events: dayEvents }) => ({
    label: day.toLocaleDateString(locale, { weekday: 'long' }),
    events: dayEvents.map((e) => ({ title: e.title, start: e.startTime, allDay: e.allDay, who: e.groupId ? people.get(e.groupId) : undefined })),
  }));
  const { lines } = comingDays(days, {
    locale: (locale.startsWith('de') ? 'de' : 'en') as SentenceLocale,
    time: (d) => formatBareTime(d, timeFormat, displayTimezone),
    daysAhead,
  });
  if (lines.length === 0) return null;

  return (
    <div data-today-coming>
      <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-6 gap-y-2 text-prose">
        {lines.map((l) => (
          <div key={l.day} className="contents">
            <dt className="font-semibold">{l.day}</dt>
            <dd className="m-0 [text-wrap:balance]">{l.sentence}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
