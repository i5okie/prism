import { BACKDROP_DIM, CENTRED, COVER_TOLERANCE, coverCrop, coverRect, layerBackground, photoFrame } from '../frame';

const screen = { width: 1920, height: 1080 };

describe('photoFrame: shown whole unless it is already the screen\'s shape', () => {
  it.each([
    ['a 16:9 photo', 16 / 9],
    ['a photo a little narrower, cropping 3%', (16 / 9) * 0.97],
    ['a slightly wider photo', 1.85],
  ])('%s covers the screen', (_, aspect) => {
    expect(photoFrame({ aspect, screen }).fit).toBe('cover');
  });

  it.each([
    ['a 16:10 photo, which a cover would crop by a tenth', 16 / 10],
    ['a 3:2 photo', 3 / 2],
    ['a 4:3 phone photo', 4 / 3],
    ['a portrait phone photo', 3 / 4],
    ['a 9:16 portrait', 9 / 16],
    ['a panorama', 4],
  ])('%s is shown whole', (_, aspect) => {
    expect(photoFrame({ aspect, screen }).fit).toBe('contain');
  });

  it('switches at the tolerance', () => {
    const s = 1920 / 1080;
    expect(coverCrop(s * (1 - COVER_TOLERANCE + 0.001), s)).toBeLessThan(COVER_TOLERANCE);
    expect(photoFrame({ aspect: s * (1 - COVER_TOLERANCE + 0.001), screen }).fit).toBe('cover');
    expect(photoFrame({ aspect: s * (1 - COVER_TOLERANCE - 0.01), screen }).fit).toBe('contain');
    // The same on the wide side.
    expect(photoFrame({ aspect: s / (1 - COVER_TOLERANCE - 0.01), screen }).fit).toBe('contain');
  });

  it('says how much a cover would crop', () => {
    expect(coverCrop(16 / 9, 16 / 9)).toBe(0);
    expect(coverCrop(4 / 3, 16 / 9)).toBeCloseTo(0.25);
    expect(coverCrop(3 / 4, 16 / 9)).toBeCloseTo(1 - (3 / 4) / (16 / 9));
    expect(coverCrop(0, 16 / 9)).toBe(0);
  });

  it('anchors the zoom where the subject lands in a photo shown whole', () => {
    // 3:4 on 1920x1080: 810 wide, from x=555. A subject a quarter across and
    // a fifth down lands at 555 + 202.5 across and 216 down.
    const f = photoFrame({ aspect: 3 / 4, screen, focal: { x: 0.25, y: 0.2 } });
    expect(f.origin.x * 1920).toBeCloseTo(555 + 0.25 * 810);
    expect(f.origin.y * 1080).toBeCloseTo(0.2 * 1080);
    // A panorama is letterboxed: full width, centred down the screen.
    const p = photoFrame({ aspect: 4, screen, focal: { x: 0.5, y: 0 } });
    expect(p.origin.x).toBeCloseTo(0.5);
    expect(p.origin.y * 1080).toBeCloseTo((1080 - 480) / 2);
  });

  it('anchors the zoom where the subject lands in a covering photo, held on the screen', () => {
    // 1.85 on 1920x1080: 1998 wide, 39px cropped each side.
    const f = photoFrame({ aspect: 1.85, screen, focal: { x: 0.5, y: 0.5 } });
    expect(f.origin).toEqual({ x: 0.5, y: 0.5 });
    const edge = photoFrame({ aspect: 1.85, screen, focal: { x: 0, y: 0 } });
    expect(edge.origin).toEqual({ x: 0, y: 0 });
  });

  it('uses the centre without a focal point, and falls back without a usable shape', () => {
    expect(photoFrame({ aspect: 3 / 4, screen }).origin).toEqual({ x: 0.5, y: 0.5 });
    expect(photoFrame({ aspect: 0, screen, focal: { x: 0.2, y: 0.2 } })).toEqual(CENTRED);
    expect(photoFrame({ aspect: NaN, screen })).toEqual(CENTRED);
    expect(photoFrame({ aspect: 1, screen: { width: 0, height: 0 } })).toEqual(CENTRED);
  });
});

describe('coverRect: the part of a photo the blurred copy is made from', () => {
  it('takes the centre band of a photo taller than the screen', () => {
    // 3000x4000 portrait on 16:9: full width, 1687.5 tall, centred.
    const r = coverRect(3000, 4000, 16 / 9);
    expect(r.width).toBe(3000);
    expect(r.height).toBeCloseTo(3000 / (16 / 9));
    expect(r.top).toBeCloseTo((4000 - r.height) / 2);
    expect(r.left).toBe(0);
  });

  it('takes the centre of a photo wider than the screen', () => {
    const r = coverRect(4000, 1000, 16 / 9);
    expect(r.height).toBe(1000);
    expect(r.width).toBeCloseTo(1000 * 16 / 9);
    expect(r.left).toBeCloseTo((4000 - r.width) / 2);
  });

  it('keeps the whole photo when it cannot tell', () => {
    expect(coverRect(0, 0, 16 / 9)).toEqual({ left: 0, top: 0, width: 0, height: 0 });
    expect(coverRect(100, 50, 0)).toEqual({ left: 0, top: 0, width: 100, height: 50 });
  });
});

describe('layerBackground: one element holds the photo and its blurred copy', () => {
  it('a covering photo is just the photo', () => {
    expect(layerBackground('/api/photos/a/file', 'cover', null)).toEqual({
      backgroundImage: 'url("/api/photos/a/file")', backgroundSize: 'cover', backgroundPosition: 'center', backgroundRepeat: 'no-repeat',
    });
  });

  it('a photo shown whole sits on a dimmed blurred copy that covers the screen', () => {
    const b = layerBackground('/api/photos/a/file', 'contain', 'data:image/jpeg;base64,AAAA');
    // The photo first, so it is drawn on top.
    expect(b.backgroundImage.startsWith('url("/api/photos/a/file")')).toBe(true);
    expect(b.backgroundImage).toContain(`rgb(0 0 0 / ${BACKDROP_DIM})`);
    expect(b.backgroundImage.endsWith('url("data:image/jpeg;base64,AAAA")')).toBe(true);
    expect(b.backgroundSize).toBe('contain, cover, cover');
    expect(b.backgroundRepeat).toBe('no-repeat, no-repeat, no-repeat');
  });

  it('without a blurred copy, the photo is still shown whole', () => {
    const b = layerBackground('/x.webp', 'contain', null);
    expect(b.backgroundImage).toBe('url("/x.webp")');
    expect(b.backgroundSize).toBe('contain');
  });
});
