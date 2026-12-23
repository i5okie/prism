/**
 * Sorting events into displayed days once (bucketEventsByDisplayDay), instead
 * of asking eventOccursOnDisplayDay for every day and every event. The answer
 * has to be the same as the old per-day check, day for day; only the number
 * of timezone conversions changes. Runs in every zone of `npm run test:tz`.
 */
import {
  bucketEventsByDisplayDay,
  eventDisplayDayRange,
  eventOccursOnDisplayDay,
  getWallClockFormatter,
} from '../timeFormat';

type Ev = { id: string; startTime: Date; endTime: Date; allDay: boolean };

const timed = (id: string, start: string, end: string): Ev => ({ id, startTime: new Date(start), endTime: new Date(end), allDay: false });
const allDay = (id: string, start: string, end: string): Ev => ({ id, startTime: new Date(start), endTime: new Date(end), allDay: true });
const week = (y: number, m: number, d: number, n = 7) => Array.from({ length: n }, (_, i) => new Date(y, m - 1, d + i));
const ids = (buckets: Ev[][]) => buckets.map((b) => b.map((e) => e.id));

describe('eventDisplayDayRange', () => {
  it('a timed event that ends at midnight does not reach the next day', () => {
    expect(eventDisplayDayRange(new Date('2026-08-18T20:00:00Z'), new Date('2026-08-19T00:00:00Z'), false, 'UTC'))
      .toEqual({ first: '2026-08-18', last: '2026-08-18' });
  });

  it('a timed event is placed on the days of the display zone, not the device', () => {
    // 23:30 UTC is already the next morning in Tokyo, and still the same evening in Chicago.
    const start = new Date('2026-08-18T23:30:00Z');
    const end = new Date('2026-08-19T00:30:00Z');
    expect(eventDisplayDayRange(start, end, false, 'Asia/Tokyo')).toEqual({ first: '2026-08-19', last: '2026-08-19' });
    expect(eventDisplayDayRange(start, end, false, 'America/Chicago')).toEqual({ first: '2026-08-18', last: '2026-08-18' });
  });

  it('an all-day event keeps its floating dates and its exclusive end, in any zone', () => {
    const range = { first: '2026-08-18', last: '2026-08-19' };
    expect(eventDisplayDayRange(new Date('2026-08-18T00:00:00Z'), new Date('2026-08-20T00:00:00Z'), true, 'Pacific/Kiritimati')).toEqual(range);
    expect(eventDisplayDayRange(new Date('2026-08-18T00:00:00Z'), new Date('2026-08-20T00:00:00Z'), true, 'Pacific/Pago_Pago')).toEqual(range);
  });

  it('an all-day event with the older inclusive end-of-day end covers just its day', () => {
    expect(eventDisplayDayRange(new Date('2026-08-18T00:00:00Z'), new Date('2026-08-18T23:59:59.999Z'), true, 'Europe/Warsaw'))
      .toEqual({ first: '2026-08-18', last: '2026-08-18' });
  });

  it('a date it cannot read covers no day', () => {
    expect(eventDisplayDayRange(new Date('nope'), new Date('2026-08-18T00:00:00Z'), false, 'UTC')).toBeNull();
  });
});

describe('bucketEventsByDisplayDay', () => {
  it('puts each event on every day it covers, keeping the order it was given', () => {
    const events = [
      timed('late', '2026-08-18T22:00:00Z', '2026-08-18T23:00:00Z'),
      allDay('trip', '2026-08-17T00:00:00Z', '2026-08-20T00:00:00Z'),
      timed('overnight', '2026-08-18T21:00:00Z', '2026-08-19T09:00:00Z'),
      timed('early', '2026-08-19T08:00:00Z', '2026-08-19T08:30:00Z'),
    ];
    expect(ids(bucketEventsByDisplayDay(events, week(2026, 8, 17, 4), 'UTC'))).toEqual([
      ['trip'],
      ['late', 'trip', 'overnight'],
      ['trip', 'overnight', 'early'],
      [],
    ]);
  });

  it('gives one empty list per day when there are no events, and none for no days', () => {
    expect(bucketEventsByDisplayDay([], week(2026, 8, 17, 3), 'UTC')).toEqual([[], [], []]);
    expect(bucketEventsByDisplayDay([timed('a', '2026-08-18T10:00:00Z', '2026-08-18T11:00:00Z')], [], 'UTC')).toEqual([]);
  });

  it('converts only the events near the days, each once, not once per day', () => {
    const zone = 'America/New_York';
    // Two months of hourly-ish events, as a wall's calendar loads them.
    const events: Ev[] = [];
    for (let d = 0; d < 60; d += 1) {
      for (const h of [13, 16, 19]) {
        const start = new Date(Date.UTC(2026, 7, 1 + d, h));
        events.push({ id: `${d}-${h}`, startTime: start, endTime: new Date(start.getTime() + 3_600_000), allDay: false });
      }
    }
    const spy = jest.spyOn(getWallClockFormatter(zone), 'formatToParts');
    try {
      const buckets = bucketEventsByDisplayDay(events, week(2026, 8, 20), zone);
      expect(buckets.map((b) => b.length)).toEqual([3, 3, 3, 3, 3, 3, 3]);
      // The week plus three days either side: at most 13 days of 3 events, 2 ends each.
      expect(spy.mock.calls.length).toBeLessThanOrEqual(13 * 3 * 2);
      expect(spy.mock.calls.length).toBeLessThan(events.length * 2);
    } finally {
      spy.mockRestore();
    }
  });

  // The whole point: the same days as the old check, for every kind of event,
  // in zones either side of the date line, over the weeks the clocks change.
  describe('says the same as eventOccursOnDisplayDay for every day', () => {
    const zones = [undefined, 'UTC', 'America/New_York', 'America/Los_Angeles', 'Europe/Warsaw', 'Asia/Tokyo', 'Australia/Lord_Howe', 'Pacific/Kiritimati', 'Pacific/Pago_Pago'];
    const weeks: Array<[string, Date[]]> = [
      ['US spring forward', week(2026, 3, 5, 7)],
      ['Europe spring forward', week(2026, 3, 26, 7)],
      ['Europe fall back', week(2026, 10, 22, 7)],
      ['US fall back', week(2026, 10, 29, 7)],
      ['Lord Howe half-hour change', week(2026, 4, 2, 7)],
      ['new year', week(2026, 12, 28, 7)],
    ];

    // A small seeded generator, so a failure always comes back the same.
    function events(seed: number, around: Date): Ev[] {
      let s = seed;
      const rand = () => { s = (s * 1_103_515_245 + 12_345) % 2 ** 31; return s / 2 ** 31; };
      const base = around.getTime() - 5 * 86_400_000;
      const hour = 3_600_000;
      const list: Ev[] = [];
      for (let i = 0; i < 400; i += 1) {
        const kind = Math.floor(rand() * 8);
        // On the hour and half-hour often, so midnights and DST edges are hit exactly.
        const start = base + Math.floor(rand() * 17 * 48) * (hour / 2) + (kind === 7 ? Math.floor(rand() * hour) : 0);
        if (kind <= 1) {
          // All-day: UTC midnight, exclusive end (Google) or inclusive end-of-day (Prism).
          const day = new Date(start);
          const s0 = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate());
          const len = 1 + Math.floor(rand() * 4);
          const end = kind === 0 ? s0 + len * 86_400_000 : s0 + len * 86_400_000 - 1;
          list.push({ id: `a${i}`, startTime: new Date(s0), endTime: new Date(end), allDay: true });
        } else {
          const lengths = [0, hour / 2, hour, 3 * hour, 23 * hour, 26 * hour, 50 * hour, -hour];
          const len = lengths[Math.floor(rand() * lengths.length)]!;
          list.push({ id: `t${i}`, startTime: new Date(start), endTime: new Date(start + len), allDay: false });
        }
      }
      return list;
    }

    for (const [name, days] of weeks) {
      it(name, () => {
        const list = events(days[0]!.getTime() % 9973, days[3]!);
        const mismatches: string[] = [];
        for (const zone of zones) {
          const buckets = bucketEventsByDisplayDay(list, days, zone);
          days.forEach((day, i) => {
            const expected = list.filter((e) => eventOccursOnDisplayDay(e.startTime, e.endTime, e.allDay, day, zone)).map((e) => e.id);
            const got = buckets[i]!.map((e) => e.id);
            if (expected.join() !== got.join()) mismatches.push(`${zone ?? 'device'} ${day.toDateString()}: expected ${expected.join()} got ${got.join()}`);
          });
        }
        expect(mismatches).toEqual([]);
      });
    }
  });
});
