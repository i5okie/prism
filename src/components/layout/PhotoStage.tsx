'use client';

/**
 * One photo stage for the wallpaper and the screensaver (#954).
 *
 * A true crossfade: the photo on screen stays fully opaque underneath while
 * the next one fades in over it, so the picture never dips towards the black
 * behind it (fading both layers at once would). The next photo is decoded
 * before its fade starts, so a slow load never shows a blank or half-drawn
 * frame. Under reduced motion the fade is short.
 *
 * Each photo is shown whole, over a blurred copy of itself where it leaves
 * the screen bare, unless it is already the screen's shape (frame.ts). Both
 * are backgrounds of the one layer, so they fade and zoom together.
 *
 * Each photo also zooms slowly over its whole time on screen (#955), in or
 * out by turns, anchored on its focal point (#956). Off under reduced motion
 * and below the full performance level; each swap is timed like the idle
 * fade, so a screen that cannot keep up steps down and loses the zoom.
 */
import { useEffect, useRef, useState } from 'react';
import { CENTRED, layerBackground, photoFrame, type Frame } from '@/lib/photos/frame';
import { blurredCopy } from '@/lib/photos/backdrop';
import type { FocalPoint } from '@/lib/photos/focalPoint';
import { zoomFor, zoomOn, zoomOrigin } from '@/lib/photos/zoom';
import { judgeMotion, usePerformanceLevel } from '@/lib/hooks/usePerformanceMode';

export const CROSSFADE_MS = 2200;
export const REDUCED_FADE_MS = 300;

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Resolves with the image once it is decoded and ready to paint. */
function decoded(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  if (typeof img.decode === 'function') return img.decode().then(() => img);
  return new Promise((resolve, reject) => { img.onload = () => resolve(img); img.onerror = reject; });
}

/** Per photo, fixed when it first arrives so a re-render never changes it. */
type Shown = { n: number; focal?: FocalPoint; frame: Frame; backdrop: string | null; ready: boolean };

export function PhotoStage({ src, className = '', focalFor, zoomMs = 0 }: {
  src: string | null;
  className?: string;
  /** Where a photo's subject is (#956), for the zoom's anchor; asked once, when it arrives. */
  focalFor?: (src: string) => FocalPoint | undefined;
  /** How long each photo is on screen, for the zoom; 0 for no zoom. */
  zoomMs?: number;
}) {
  const level = usePerformanceLevel();
  const zooming = zoomMs > 0 && zoomOn(level, prefersReducedMotion());
  // Per photo: which way it zooms, how it is fitted and its blurred copy.
  const shown = useRef(new Map<string, Shown>());
  const count = useRef(0);
  const started = useRef(new WeakSet<Element>());
  const [front, setFront] = useState<string | null>(null);
  const [incoming, setIncoming] = useState<{ src: string; shown: boolean } | null>(null);
  const frontRef = useRef<string | null>(null);
  useEffect(() => { frontRef.current = front; }, [front]);
  const fadeMs = prefersReducedMotion() ? REDUCED_FADE_MS : CROSSFADE_MS;

  useEffect(() => {
    if (!src || src === frontRef.current) return;
    // Fixed now, before its layer exists: a re-render never flips or restarts it.
    if (!shown.current.has(src)) {
      shown.current.set(src, { n: count.current++, focal: focalFor?.(src), frame: CENTRED, backdrop: null, ready: false });
      if (shown.current.size > 8) shown.current.delete(shown.current.keys().next().value!);
    }
    let cancelled = false;
    let raf = 0;
    decoded(src).then(async (img) => {
      if (cancelled) return;
      // Fitted from the photo itself, as the browser decoded it (so turned
      // the right way up), and its blurred copy made, before it is shown.
      const info = shown.current.get(src);
      if (info && !info.ready) {
        const screen = { width: window.innerWidth, height: window.innerHeight };
        info.frame = photoFrame({ aspect: img.naturalWidth / Math.max(1, img.naturalHeight), screen, focal: info.focal });
        info.backdrop = info.frame.fit === 'contain'
          ? await blurredCopy(src, { width: img.naturalWidth, height: img.naturalHeight }, screen.width / Math.max(1, screen.height))
          : null;
        info.ready = true;
      }
      if (cancelled) return;
      // The first photo has nothing under it: it simply appears (the page
      // or overlay around it does its own fade in).
      if (frontRef.current === null) { frontRef.current = src; setFront(src); return; }
      setIncoming({ src, shown: false });
      // Two frames so the browser paints it transparent before it fades in.
      raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(() => {
          if (cancelled) return;
          setIncoming({ src, shown: true });
          // The swap, with its zoom, is the screen's heaviest moment: time it.
          judgeMotion();
        });
      });
    }).catch(() => {
      // Undecodable: keep what is on screen; the caller's validator skips it.
    });
    return () => { cancelled = true; cancelAnimationFrame(raf); };
    // Only a new photo starts this; its focal point is read with it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  // Once per layer, when it is attached: the photo, fitted as worked out
  // when it arrived, then its zoom (#955) anchored where its subject landed.
  // Set here rather than through React's style, so a re-render never
  // rewrites a background the browser has already painted.
  const setUp = (url: string) => (el: HTMLDivElement | null) => {
    if (!el || started.current.has(el)) return;
    started.current.add(el);
    const info = shown.current.get(url) ?? { n: 0, frame: CENTRED, backdrop: null, ready: true };
    Object.assign(el.style, layerBackground(url, info.frame.fit, info.backdrop));
    el.style.transformOrigin = zoomOrigin(info.frame.origin);
    el.dataset.fit = info.frame.fit;
    el.dataset.subjectX = info.frame.origin.x.toFixed(3);
    el.dataset.subjectY = info.frame.origin.y.toFixed(3);
    if (!zooming || typeof el.animate !== 'function') return;
    const [from, to] = zoomFor(info.n);
    el.animate([{ transform: `scale(${from})` }, { transform: `scale(${to})` }], {
      duration: zoomMs + fadeMs, easing: 'linear', fill: 'forwards',
    });
  };

  const layer = (key: string, url: string, role: 'front' | 'incoming', opacity: number) => (
    <div
      key={key}
      ref={setUp(url)}
      data-zoom={zooming ? 'on' : 'off'}
      className="absolute inset-0"
      style={{ opacity, transition: role === 'incoming' ? `opacity ${fadeMs}ms linear` : undefined }}
      data-photo-layer={role}
      onTransitionEnd={role === 'incoming' ? () => { setFront(url); setIncoming(null); } : undefined}
    />
  );

  return (
    <div className={`pointer-events-none absolute inset-0 ${className}`} data-photo-stage>
      {/* One keyed list, so the photo that finishes fading in stays the
          same element when it becomes the front one (no remount, no flash). */}
      {src && [
        front ? layer(front, front, 'front', 1) : null,
        // Only the photo asked for now fades in; a stale one is dropped.
        incoming && incoming.src === src && incoming.src !== front ? layer(incoming.src, incoming.src, 'incoming', incoming.shown ? 1 : 0) : null,
      ]}
    </div>
  );
}
