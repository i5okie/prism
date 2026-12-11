/**
 * @jest-environment jsdom
 */
/**
 * The day as the sun's path (#909): today's timed events are beads on the
 * line, those still ahead also carry a label. Both open the event, and both
 * are marked as tap targets, so on the wall a first tap on one opens it even
 * while the dock is tucked away.
 */
import { render } from '@testing-library/react';
import { SunArc } from '../SunArc';
import type { CalendarEvent } from '@/types/calendar';

jest.mock('@/components/providers', () => ({
  useTimeFormat: () => ({ timeFormat: '12h', displayTimezone: 'America/Chicago' }),
}));
jest.mock('@/components/widgets/WeatherWidget', () => ({ MoonGlyph: () => null }));

// jsdom lays nothing out: give the arc a size, and no canvas to measure with.
beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 1600 });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', { configurable: true, get: () => 240 });
  global.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} } as unknown as typeof ResizeObserver;
  HTMLCanvasElement.prototype.getContext = (() => null) as unknown as typeof HTMLCanvasElement.prototype.getContext;
});
afterAll(() => {
  delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth;
  delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientHeight;
});

// A June day in Chicago (UTC-5).
const chicago = (d: number, h: number) => new Date(Date.UTC(2026, 5, d, h + 5));
const event = (id: string, title: string, d: number, from: number, to: number, allDay = false): CalendarEvent => ({
  id, title, startTime: chicago(d, from), endTime: chicago(d, to), allDay, calendarId: 'c', color: '#3b82f6',
} as unknown as CalendarEvent);

const events = [
  event('done', 'Breakfast club', 17, 7, 8),
  event('ahead', 'Swim practice', 17, 15, 16),
  event('tomorrow', 'Bake sale', 18, 15, 16),
  event('yesterday', 'Book club', 16, 19, 20),
];
const now = chicago(17, 10);

describe('the sun arc', () => {
  it("draws only today's events, and marks each bead and label as something a tap opens", () => {
    const { container } = render(<SunArc events={events} now={now} onOpenEvent={jest.fn()} />);
    const beads = [...container.querySelectorAll('[data-arc-bead-hit]')];
    expect(beads.map((b) => b.getAttribute('data-title')).sort()).toEqual(['Breakfast club', 'Swim practice']);
    expect(beads.every((b) => b.hasAttribute('data-tap-target'))).toBe(true);
    const labels = [...container.querySelectorAll('[data-arc-label]')];
    expect(labels.map((l) => l.textContent)).toEqual([expect.stringContaining('Swim practice')]);
    expect(labels.every((l) => l.hasAttribute('data-tap-target'))).toBe(true);
  });

  it('with nothing to open, nothing is marked as a tap target', () => {
    const { container } = render(<SunArc events={events} now={now} />);
    expect(container.querySelectorAll('[data-arc-bead-hit]')).toHaveLength(0);
    expect(container.querySelectorAll('[data-arc-label]').length).toBeGreaterThan(0);
    expect(container.querySelectorAll('[data-tap-target]')).toHaveLength(0);
  });
});
