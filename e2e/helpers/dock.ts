import { expect, type Page } from '@playwright/test';
import { TAP_TARGETS } from '../../src/lib/wall/tapTargets';

/**
 * A spot on the screen with nothing to press under it, to tap for the Menu
 * tab. On the wall a tap on a control presses it as well as bringing the tab,
 * so the middle of the screen will not do: it can be a widget's title link or
 * an event on the Today arc. Tries the middle first, then spots around it.
 */
export async function backgroundSpot(page: Page): Promise<{ x: number; y: number }> {
  const v = page.viewportSize() ?? { width: 1280, height: 720 };
  const spot = await page.evaluate(({ selector, width, height }) => {
    for (const fy of [0.5, 0.35, 0.65, 0.2, 0.8, 0.1]) {
      for (const fx of [0.5, 0.3, 0.7, 0.1, 0.9]) {
        const x = Math.round(width * fx);
        const y = Math.round(height * fy);
        const el = document.elementFromPoint(x, y);
        if (el && !el.closest(selector) && !el.closest('nav[data-dock], [data-dock-menu], [role="dialog"]')) return { x, y };
      }
    }
    return null;
  }, { selector: TAP_TARGETS, width: v.width, height: v.height });
  if (!spot) throw new Error('no spot on the screen without a control under it');
  return spot;
}

/** Tap (or click) the background, as a person reaching for the Menu tab would. */
export async function tapBackground(page: Page, opts: { touch?: boolean } = {}): Promise<void> {
  const { x, y } = await backgroundSpot(page);
  if (opts.touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

/**
 * Bring the dock up, as a person would (#1446). On the wall it rests out of
 * sight: a tap on the background shows the Menu tab (and presses nothing), and
 * the tab opens the dock. A dock already on screen, as on every other page, is
 * left as it is.
 */
export async function openDock(page: Page, opts: { touch?: boolean } = {}): Promise<void> {
  const dock = page.locator('nav[data-dock]');
  await dock.waitFor({ state: 'attached', timeout: 60_000 });
  if ((await dock.getAttribute('aria-hidden')) !== 'true') return;
  const tab = page.locator('[data-dock-menu]');
  if (!(await tab.isVisible())) {
    await tapBackground(page, opts);
    await expect(tab).toBeVisible();
  }
  if (opts.touch) await tab.tap();
  else await tab.click();
  await expect(dock).not.toHaveAttribute('aria-hidden', 'true');
}
