/**
 * How a photo is fitted to the screen.
 *
 * The whole photo is shown (like CSS background-size: contain), centred, and
 * the space it leaves is filled with a blurred, enlarged copy of the same
 * photo rather than black bars. A photo already within a few percent of the
 * screen's shape simply covers it, since the sliver a cover would crop is not
 * worth a frame of blur.
 *
 * This replaces cropping a covering photo so its subject lands clear of the
 * widgets (#957). That crop leaned on the focal-point guess (#956), which has
 * no face detection and often picked a table or a shirt, and a phone photo
 * under cover loses a quarter (4:3) to over half (portrait) of its height:
 * on a wall the tops of heads went missing.
 *
 * The focal point still anchors the slow zoom (#955), at the spot where the
 * subject lands on screen.
 */
import { CENTRE, type FocalPoint } from './focalPoint';

export interface Rect { left: number; top: number; width: number; height: number }

export type Fit = 'cover' | 'contain';

export interface Frame {
  fit: Fit;
  /** Where the subject lands, as fractions of the screen: the zoom's anchor. */
  origin: FocalPoint;
}

export const CENTRED: Frame = { fit: 'cover', origin: { x: 0.5, y: 0.5 } };

/**
 * Most of a photo a cover may crop, as a share of its width or height. Under
 * it the photo covers the screen; over it, it is shown whole. On a 16:9
 * screen a 16:9 photo covers it, and 16:10, 3:2, 4:3 and portrait photos are
 * shown whole.
 */
export const COVER_TOLERANCE = 0.05;

/** The share of the photo a cover would crop on this screen. */
export function coverCrop(aspect: number, screenAspect: number): number {
  if (!(aspect > 0) || !(screenAspect > 0)) return 0;
  return 1 - Math.min(aspect, screenAspect) / Math.max(aspect, screenAspect);
}

export function photoFrame(opts: {
  /** The photo's width over its height. */
  aspect: number;
  screen: { width: number; height: number };
  /** Where the subject is in the photo; the centre when unknown. */
  focal?: FocalPoint;
}): Frame {
  const { aspect, screen } = opts;
  const focal = opts.focal ?? CENTRE;
  const W = screen.width; const H = screen.height;
  if (!(aspect > 0) || W <= 0 || H <= 0) return CENTRED;
  const fit: Fit = coverCrop(aspect, W / H) <= COVER_TOLERANCE ? 'cover' : 'contain';
  // The photo's box on screen, centred either way.
  const sw = fit === 'cover' ? Math.max(W, H * aspect) : Math.min(W, H * aspect);
  const sh = sw / aspect;
  const left = (W - sw) / 2; const top = (H - sh) / 2;
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  return { fit, origin: { x: clamp((left + focal.x * sw) / W), y: clamp((top + focal.y * sh) / H) } };
}

/**
 * The part of a photo that covers a screen of this shape, centred: what the
 * blurred copy behind a contained photo is made from.
 */
export function coverRect(width: number, height: number, screenAspect: number): Rect {
  if (width <= 0 || height <= 0 || !(screenAspect > 0)) return { left: 0, top: 0, width, height };
  if (width / height > screenAspect) {
    const w = height * screenAspect;
    return { left: (width - w) / 2, top: 0, width: w, height };
  }
  const h = width / screenAspect;
  return { left: 0, top: (height - h) / 2, width, height: h };
}

/** How much the blurred copy is darkened, so the photo itself stands out. */
export const BACKDROP_DIM = 0.35;

/**
 * The background of one photo layer: the photo, and when it is shown whole,
 * the dimmed blurred copy behind it. One element, so the two fade and zoom
 * together. Without a blurred copy (it could not be made) the bars stay the
 * stage's black.
 */
export function layerBackground(url: string, fit: Fit, backdrop: string | null): {
  backgroundImage: string; backgroundSize: string; backgroundPosition: string; backgroundRepeat: string;
} {
  const photo = `url("${url}")`;
  if (fit === 'cover') return { backgroundImage: photo, backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' };
  if (!backdrop) return { backgroundImage: photo, backgroundSize: 'contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' };
  const dim = `linear-gradient(rgb(0 0 0 / ${BACKDROP_DIM}), rgb(0 0 0 / ${BACKDROP_DIM}))`;
  return {
    backgroundImage: [photo, dim, `url("${backdrop}")`].join(', '),
    backgroundSize: 'contain, cover, cover',
    backgroundPosition: 'center, center, center',
    backgroundRepeat: 'no-repeat, no-repeat, no-repeat',
  };
}
