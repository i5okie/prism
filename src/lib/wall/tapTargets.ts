/**
 * What a tap on the wall is meant for when it lands on it: a control, not the
 * background. With the dock tucked, a tap on one of these does what it says
 * and brings up the Menu tab; a tap anywhere else only brings the tab.
 *
 * A month's day cells are left out on purpose: they cover the whole grid, so
 * a tap to bring the Menu would pick a day instead. So is <label>: a tap on a
 * field's label focuses the field, and on a wall tablet that brings up the
 * on-screen keyboard; the field itself still counts.
 *
 * Plain data, no React, so the browser tests can find a spot that is not one.
 */
export const TAP_TARGETS = [
  'a[href]', 'button', 'input', 'select', 'textarea', 'summary', '[contenteditable="true"]',
  '[role="button"]', '[role="link"]', '[role="checkbox"]', '[role="switch"]', '[role="radio"]',
  '[role="tab"]', '[role="menuitem"]', '[role="option"]', '[role="slider"]',
  // Opens something without being a control of its own (the Today arc's events).
  '[data-tap-target]',
].join(', ');

/** Whether a tap that landed on `target` is meant for a control under it. */
export function isTapTarget(target: EventTarget | null): boolean {
  return !!target && typeof (target as Element).closest === 'function' && !!(target as Element).closest(TAP_TARGETS);
}
