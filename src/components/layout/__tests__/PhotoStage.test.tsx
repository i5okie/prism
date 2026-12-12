/**
 * @jest-environment jsdom
 */
/**
 * The photo stage shows a photo whole over a blurred copy of itself, on one
 * layer, unless the photo is already the screen's shape.
 */
import { act, render } from '@testing-library/react';
import { PhotoStage } from '../PhotoStage';

jest.mock('@/lib/hooks/usePerformanceMode', () => ({
  usePerformanceLevel: () => 'reduced',
  judgeMotion: jest.fn(),
}));
const blurredCopy = jest.fn(async () => 'data:image/jpeg;base64,BLUR');
jest.mock('@/lib/photos/backdrop', () => ({ blurredCopy: (...a: unknown[]) => blurredCopy(...(a as [])) }));

/** Photos by URL, as width x height. */
const sizes: Record<string, [number, number]> = {
  '/portrait.jpg': [3000, 4000],
  '/wide.jpg': [1920, 1080],
};

class FakeImage {
  src = '';
  get naturalWidth() { return sizes[this.src]?.[0] ?? 0; }
  get naturalHeight() { return sizes[this.src]?.[1] ?? 0; }
  decode() { return Promise.resolve(); }
}

beforeAll(() => {
  Object.defineProperty(window, 'innerWidth', { value: 1920, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: 1080, configurable: true });
  (global as unknown as { Image: unknown }).Image = FakeImage;
});
beforeEach(() => blurredCopy.mockClear());

async function show(src: string) {
  const r = render(<PhotoStage src={src} focalFor={() => ({ x: 0.5, y: 0.25 })} />);
  await act(async () => { await Promise.resolve(); await Promise.resolve(); await Promise.resolve(); });
  return r.container.querySelector<HTMLElement>('[data-photo-layer="front"]')!;
}

describe('PhotoStage', () => {
  it('shows a portrait photo whole, over its blurred copy, on the one layer', async () => {
    const layer = await show('/portrait.jpg');
    expect(layer).not.toBeNull();
    expect(layer.dataset.fit).toBe('contain');
    expect(blurredCopy).toHaveBeenCalledTimes(1);
    expect(layer.style.backgroundImage).toContain('/portrait.jpg');
    expect(layer.style.backgroundImage).toContain('data:image/jpeg;base64,BLUR');
    expect(layer.style.backgroundSize).toBe('contain, cover, cover');
    // The zoom's anchor is where the subject lands: 810px wide from x=555.
    expect(Number(layer.dataset.subjectX)).toBeCloseTo(0.5, 2);
    expect(Number(layer.dataset.subjectY)).toBeCloseTo(0.25, 2);
    // Nothing else draws the photo: the layer is the whole picture.
    expect(layer.children).toHaveLength(0);
  });

  it('lets a photo of the screen\'s shape cover it, with no blurred copy made', async () => {
    const layer = await show('/wide.jpg');
    expect(layer.dataset.fit).toBe('cover');
    expect(blurredCopy).not.toHaveBeenCalled();
    expect(layer.style.backgroundImage).toBe('url("/wide.jpg")');
    expect(layer.style.backgroundSize).toBe('cover');
  });
});
