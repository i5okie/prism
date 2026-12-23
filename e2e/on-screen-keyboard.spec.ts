import { test, expect } from './helpers/test';
import { getFirstParent, loginViaAPI } from './helpers/auth';

/**
 * The on-screen keyboard, measured: its rows fill the height it takes from the
 * screen, its letters grow with the screen, and the drawn symbols are one size.
 * With fixed 52px keys a 1080p wall had a blank band under the space bar.
 */
for (const c of [
  { width: 1920, height: 1080, letter: 28, key: 70 },
  { width: 1024, height: 600, letter: 20, key: 50 },
]) {
  test(`the keyboard fills its space at ${c.width}x${c.height}`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: c.width, height: c.height });
    await page.addInitScript(() => localStorage.setItem('prism:keyboard-on-this-device', '"always"'));
    await loginViaAPI(page, (await getFirstParent(page)).name);
    await page.goto('/shopping');
    await page.getByPlaceholder('Add an item').first().click();
    const keyboard = page.locator('[data-virtual-keyboard]');
    await expect(keyboard).toBeVisible();

    // Once it has finished sliding in.
    await expect.poll(() => keyboard.evaluate((k) => Math.round(k.getBoundingClientRect().bottom))).toBe(c.height);
    const m = await keyboard.evaluate((k) => {
      const box = k.getBoundingClientRect();
      const rows = [...k.querySelectorAll('.hg-row')].map((r) => r.getBoundingClientRect());
      const keys = [...k.querySelectorAll<HTMLElement>('.hg-button')].filter((b) => b.offsetWidth > 0);
      return {
        band: box.bottom - rows[rows.length - 1]!.bottom,
        above: rows[0]!.top - box.top,
        shortest: Math.min(...keys.map((b) => b.getBoundingClientRect().height)),
        letter: parseFloat(getComputedStyle(k.querySelector('[data-skbtn="q" i]')!).fontSize),
        icons: [...k.querySelectorAll('.key-icon')].map((i) => Math.round(i.getBoundingClientRect().width)),
      };
    });
    expect(m.band, 'no blank band under the space bar').toBeLessThanOrEqual(16);
    expect(m.above).toBeLessThanOrEqual(16);
    expect(m.shortest, 'every key is a comfortable touch target').toBeGreaterThanOrEqual(c.key);
    expect(m.letter).toBeGreaterThanOrEqual(c.letter);
    expect(m.icons.length).toBeGreaterThanOrEqual(6);
    expect(new Set(m.icons).size, `icon widths ${m.icons.join(', ')}`).toBe(1);
    expect(m.icons[0]!, 'the symbols are no smaller than the letters').toBeGreaterThanOrEqual(m.letter);
  });
}
