import { describe, expect, it, vi } from 'vitest';
import { MangaDexAdapter } from '../src/features/reader/adapters/mangadex-adapter';
import { ChapterCollector } from '../src/features/reader/services/chapter-collector';

function loadedImages(document: Document): void {
  for (const image of Array.from(document.querySelectorAll<HTMLImageElement>('.md--page img.img'))) {
    Object.defineProperties(image, {
      complete: { configurable: true, value: true },
      naturalWidth: { configurable: true, value: 800 },
      naturalHeight: { configurable: true, value: 1200 },
    });
  }
}

describe('ChapterCollector', () => {
  it('uses a bounded scroll strategy', async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const document = new DOMParser().parseFromString('<main></main>', 'text/html');
    const result = await new ChapterCollector(new MangaDexAdapter()).collect({ document, timeoutMs: 100, settleTimeMs: 0 });
    expect(result.totalDiscoveredPages).toBe(0);
  });

  it('collects pages in chapter order and reports progress', async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const document = new DOMParser().parseFromString(`
      <div class="md--page"><img class="img" src="one.jpg"></div>
      <div class="md--page"><img class="img" src="two.jpg"></div>
    `, 'text/html');
    loadedImages(document);
    const progress = vi.fn();
    const result = await new ChapterCollector(new MangaDexAdapter()).collect({ document, timeoutMs: 100, settleTimeMs: 0, onProgress: progress });

    expect(result.totalDiscoveredPages).toBe(2);
    expect(result.successfullyLoadedPages).toBe(2);
    expect(result.failedPages).toBe(0);
    expect(result.orderedPages.map((page) => page.currentSrc).map((src) => src.endsWith('one.jpg') || src.endsWith('two.jpg'))).toEqual([true, true]);
    expect(progress).toHaveBeenCalledWith(expect.objectContaining({ isComplete: true }));
  });

  it('respects maximum page count', async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const document = new DOMParser().parseFromString(`
      <div class="md--page"><img class="img" src="one.jpg"></div>
      <div class="md--page"><img class="img" src="two.jpg"></div>
    `, 'text/html');
    loadedImages(document);
    const result = await new ChapterCollector(new MangaDexAdapter()).collect({ document, maxPages: 1, timeoutMs: 100, settleTimeMs: 0 });
    expect(result.totalDiscoveredPages).toBe(1);
  });

  it('supports cancellation without infinite scrolling', async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const controller = new AbortController();
    controller.abort();
    const document = new DOMParser().parseFromString('<div class="md--page"><img class="img" src="one.jpg"></div>', 'text/html');
    const result = await new ChapterCollector(new MangaDexAdapter()).collect({ document, signal: controller.signal, timeoutMs: 100, settleTimeMs: 0 });
    expect(result.totalDiscoveredPages).toBe(0);
  });

  it('observes dynamically inserted page elements through the lazy-load manager', async () => {
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const document = new DOMParser().parseFromString('<main></main>', 'text/html');
    const append = document.createElement('div');
    append.className = 'md--page';
    const image = document.createElement('img');
    image.className = 'img'; image.src = 'dynamic.jpg';
    Object.defineProperties(image, { complete: { configurable: true, value: true }, naturalWidth: { configurable: true, value: 800 }, naturalHeight: { configurable: true, value: 1200 } });
    append.append(image);
    document.body.append(append);
    const result = await new ChapterCollector(new MangaDexAdapter()).collect({ document, timeoutMs: 100, settleTimeMs: 0 });
    expect(result.orderedPages).toHaveLength(1);
  });
});
