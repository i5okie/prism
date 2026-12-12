/**
 * @jest-environment jsdom
 */
/**
 * The coming days as sentences (#805). The events are sorted into days once,
 * and only again when the events, the day or the zone change: on a wall
 * tablet the per-day check over every event cost a quarter of a second on
 * each re-render (a tap, a refresh, the next photo).
 */
import { render } from '@testing-library/react';
import { ComingDays } from '../ComingDays';
import { getWallClockFormatter } from '@/lib/utils/timeFormat';
import type { CalendarEvent } from '@/types/calendar';

const ZONE = 'America/Chicago';
jest.mock('@/components/providers', () => ({
  useTimeFormat: () => ({ timeFormat: '12h', displayTimezone: 'America/Chicago' }),
}));

beforeEach(() => {
  global.fetch = jest.fn(() => Promise.resolve({ ok: false })) as unknown as typeof fetch;
});

// Wednesday 17 June 2026 in Chicago (UTC-5).
const chicago = (d: number, h: number, m = 0) => new Date(Date.UTC(2026, 5, d, h + 5, m));
const now = chicago(17, 10);
const timed = (id: string, title: string, d: number, from: number, to: number): CalendarEvent => ({
  id, title, startTime: chicago(d, from), endTime: chicago(d, to), allDay: false, calendarId: 'c', color: '#3b82f6',
} as unknown as CalendarEvent);
const allDay = (id: string, title: string, from: number, toExclusive: number): CalendarEvent => ({
  id, title, startTime: new Date(Date.UTC(2026, 5, from)), endTime: new Date(Date.UTC(2026, 5, toExclusive)), allDay: true, calendarId: 'c', color: '#3b82f6',
} as unknown as CalendarEvent);

const events = [
  timed('piano', 'Piano lesson', 18, 16, 17),
  allDay('fair', 'Book fair', 18, 20),
  timed('late', 'Late show', 18, 22, 23),
  // 11 pm Friday in Chicago is already Saturday in UTC: it belongs to Friday.
  timed('stargazing', 'Stargazing', 19, 23, 23.5),
  // Long past and far ahead: never on the coming days.
  timed('old', 'Old thing', 1, 9, 10),
  timed('far', 'Far thing', 30, 9, 10),
];

const lines = (c: HTMLElement) => [...c.querySelectorAll('dt')].map((dt) => `${dt.textContent}: ${dt.nextElementSibling?.textContent}`);

describe('the coming days', () => {
  it('says each day what is on it, all-day things first, in the display zone', () => {
    const { container } = render(<ComingDays events={events} now={now} daysAhead={3} />);
    const said = lines(container);
    expect(said[0]).toMatch(/^Tomorrow: Book fair.*Piano lesson at 4/);
    expect(said[1]).toMatch(/^Friday: Book fair.*Stargazing at 11/);
    expect(said.join('\n')).not.toMatch(/Old thing|Far thing/);
  });

  it('does not sort the events into days again when nothing it depends on changed', () => {
    const formatter = getWallClockFormatter(ZONE);
    const { rerender } = render(<ComingDays events={events} now={now} daysAhead={3} />);
    const spy = jest.spyOn(formatter, 'formatToParts');
    try {
      // A minute later, same events: only today's date and the shown times are read.
      rerender(<ComingDays events={events} now={chicago(17, 10, 1)} daysAhead={3} />);
      const quiet = spy.mock.calls.length;
      expect(quiet).toBeLessThan(10);
      // New events: sorted again, but only those near the week, each end
      // once (four of the six), on top of what a quiet render reads.
      spy.mockClear();
      rerender(<ComingDays events={[...events]} now={now} daysAhead={3} />);
      expect(spy.mock.calls.length).toBeLessThanOrEqual(quiet + 4 * 2);
    } finally {
      spy.mockRestore();
    }
  });
});
