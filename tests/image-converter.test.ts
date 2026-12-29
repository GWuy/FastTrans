import { afterEach, describe, expect, it, vi } from 'vitest';
import { imageToBlob } from '../src/features/reader/services/image-converter';
import { ImageExtractionError } from '../src/features/reader/services/image-extraction-errors';

function image(source: string, width = 800, height = 1200): HTMLImageElement {
  const element = document.createElement('img');
  element.src = source;
  Object.defineProperties(element, {
    complete: { configurable: true, value: true },
    naturalWidth: { configurable: true, value: width },
    naturalHeight: { configurable: true, value: height },
  });
  return element;
}

describe('imageToBlob', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function response(blob: Blob): Response {
    return { ok: true, blob: vi.fn().mockResolvedValue(blob) } as unknown as Response;
  }

  it('converts a blob URL using fetch', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(new Blob(['image'], { type: 'image/jpeg' }))));
    const result = await imageToBlob(image('blob:https://mangadex.org/page'));
    expect(result.source).toBe('fetch');
    expect(result.mimeType).toBe('image/jpeg');
    expect(result.blob.size).toBeGreaterThan(0);
  });

  it('converts a normal HTTP image', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(new Blob(['png'], { type: 'image/png' }))));
    const result = await imageToBlob(image('https://mangadex.org/page.png'));
    expect(result.blob.type).toBe('image/png');
  });

  it('reports a broken image', async () => {
    await expect(imageToBlob(image('broken.jpg', 0, 0))).rejects.toMatchObject({ code: 'IMAGE_LOAD_FAILED' });
  });

  it('reports an empty image source', async () => {
    const element = image('placeholder.jpg');
    element.removeAttribute('src');
    await expect(imageToBlob(element)).rejects.toMatchObject({ code: 'EMPTY_IMAGE_SOURCE' });
  });

  it('falls back to canvas when fetch fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('CORS')));
    const toBlob = vi.fn((callback: BlobCallback) => callback(new Blob(['canvas'], { type: 'image/png' })));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(toBlob);
    const result = await imageToBlob(image('https://mangadex.org/page.png'));
    expect(result.source).toBe('canvas');
    expect(toBlob).toHaveBeenCalled();
  });

  it('reports canvas security failures after fetch fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('CORS')));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new DOMException('tainted canvas', 'SecurityError');
    });
    await expect(imageToBlob(image('https://mangadex.org/page.jpg'))).rejects.toMatchObject({ code: 'CANVAS_SECURITY_ERROR' });
  });

  it('uses a safe PNG fallback for unsupported formats', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(new Blob(['data'], { type: 'image/avif' }))));
    const result = await imageToBlob(image('https://mangadex.org/page.avif'));
    expect(result.mimeType).toBe('image/png');
    expect(result.blob.type).toBe('image/png');
  });

  it('exposes structured extraction errors', async () => {
    const error = new ImageExtractionError('test', 'IMAGE_FETCH_FAILED');
    expect(error.code).toBe('IMAGE_FETCH_FAILED');
    expect(error.name).toBe('ImageExtractionError');
  });
});
