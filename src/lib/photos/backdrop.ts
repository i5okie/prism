'use client';

/**
 * The blurred copy behind a photo shown whole (see frame.ts).
 *
 * Made once per photo as a tiny image, which the browser stretches over the
 * screen: stretching a 96px picture to 1920px blurs it for free. A live CSS
 * blur over a full-screen layer would cost a wall tablet every frame of a
 * crossfade or zoom; this costs one small draw when the photo arrives.
 *
 * The shrink runs in createImageBitmap from the photo's file, which the
 * browser decodes and shrinks off the main thread. From the decoded <img> it
 * does the same work on the main thread instead: at 10x CPU throttle a
 * 12-megapixel phone photo blocked it for a third of a second, where the file
 * blocks it for nothing. The file comes from the browser's cache, as the
 * photo was just loaded. A few pixels of canvas blur then smooth the steps the
 * stretch would otherwise show.
 */
import { coverRect } from './frame';

/** Width of the tiny copy; its height follows the screen's shape. */
export const BACKDROP_PX = 96;
/** Canvas blur on the tiny copy, in its own pixels. */
const BLUR_PX = 3;

/**
 * A data URL of the tiny blurred copy, or null when it cannot be made. `size`
 * is the photo's size as the browser shows it (its decoded <img>).
 */
export async function blurredCopy(src: string, size: { width: number; height: number }, screenAspect: number): Promise<string | null> {
  try {
    if (typeof document === 'undefined' || typeof createImageBitmap !== 'function' || typeof fetch !== 'function') return null;
    if (size.width <= 0 || size.height <= 0 || !(screenAspect > 0)) return null;
    const w = BACKDROP_PX;
    const h = Math.max(1, Math.round(w / screenAspect));
    const crop = coverRect(size.width, size.height, screenAspect);
    const res = await fetch(src);
    if (!res.ok) return null;
    const file = await res.blob();
    const small = await createImageBitmap(file, crop.left, crop.top, crop.width, crop.height, {
      resizeWidth: w, resizeHeight: h, resizeQuality: 'medium',
    });
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) { small.close(); return null; }
    ctx.filter = `blur(${BLUR_PX}px)`;
    // Drawn a little past each edge, so the blur does not pull in a dark rim.
    const pad = BLUR_PX * 2;
    ctx.drawImage(small, -pad, -pad, w + 2 * pad, h + 2 * pad);
    small.close();
    return canvas.toDataURL('image/jpeg', 0.8);
  } catch {
    // An unreadable photo: the bars stay black.
    return null;
  }
}
