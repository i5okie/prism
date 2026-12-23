/**
 * @jest-environment jsdom
 */
/**
 * Today's events for Glance's list and arc: the same events the old check
 * against today found, worked out once per change of events, date or zone.
 */
import { renderHook } from '@testing-library/react';
import { useEventsToday } from '../useEventsToday';
import { getWallClockFormatter } from '@/lib/utils/timeFormat';

const ZONE = 'America/Chicago';
type Ev = { id: string; startTime: Date; endTime: Date; allDay: boolean };
// Chicago is UTC-5 in June.
const chicago = (d: number, h: number, m = 0) => new Date(Date.UTC(2026, 5, d, h + 5, m));
const timed = (id: string, from: Date, to: Date): Ev => ({ id, startTime: from, endTime: to, allDay: false });
const allDay = (id: string, from: number, toExclusive: number): Ev => ({
  id, startTime: new Date(Date.UTC(2026, 5, from)), endTime: new Date(Date.UTC(2026, 5, toExclusive)), allDay: true,
});

const events: Ev[] = [
  timed('morning', chicago(17, 9), chicago(17, 10)),
  // Overnight from yesterday into this morning: on today too.
  timed('overnight', chicago(16, 22), chicago(17, 6)),
  // Ends at midnight going into today: yesterday only.
  timed('till-midnight', chicago(16, 20), chicago(17, 0)),
  // 11 pm in Chicago is already tomorrow in UTC: still today here.
  timed('late', chicago(17, 23), chicago(17, 23, 30)),
  allDay('fair', 16, 18),
  allDay('tomorrow', 18, 19),
  timed('next-week', chicago(24, 9), chicago(24, 10)),
];
const ids = (list: Ev[]) => list.map((e) => e.id);

describe('useEventsToday', () => {
  it("finds today's events in the display zone, in the order given", () => {
    const { result } = renderHook(() => useEventsToday(events, chicago(17, 12), ZONE));
    expect(ids(result.current)).toEqual(['morning', 'overnight', 'late', 'fair']);
  });

  it('works it out once: a later minute of the same day gives back the same list without converting the events again', () => {
    const formatter = getWallClockFormatter(ZONE);
    const { result, rerender } = renderHook(({ now }) => useEventsToday(events, now, ZONE), { initialProps: { now: chicago(17, 12) } });
    const first = result.current;
    const spy = jest.spyOn(formatter, 'formatToParts');
    try {
      rerender({ now: chicago(17, 12, 1) });
      expect(result.current).toBe(first);
      // Only today's date is read.
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });

  it('moves on at midnight', () => {
    const { result, rerender } = renderHook(({ now }) => useEventsToday(events, now, ZONE), { initialProps: { now: chicago(17, 23, 59) } });
    expect(ids(result.current)).toContain('late');
    rerender({ now: chicago(18, 0, 1) });
    expect(ids(result.current)).toEqual(['tomorrow']);
  });
});
