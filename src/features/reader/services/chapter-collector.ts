import type { MangaPage, WebsiteAdapter } from '../adapters/website-adapter';
import { ImageExtractionError } from './image-extraction-errors';
import { LazyLoadManager, type LazyLoadManagerOptions } from './lazy-load-manager';
import type { ChapterCollectionResult, CollectionProgress } from './collection-progress';

export interface ChapterCollectorOptions extends LazyLoadManagerOptions {
  document?: Document;
  timeoutMs?: number;
  maxPages?: number;
  imageLoadTimeoutMs?: number;
  onProgress?: (progress: CollectionProgress) => void;
}

export class ChapterCollector {
  constructor(private readonly adapter: WebsiteAdapter) {}

  async collect(options: ChapterCollectorOptions = {}): Promise<ChapterCollectionResult> {
    const document = options.document ?? window.document;
    const signal = options.signal;
    const deadline = Date.now() + (options.timeoutMs ?? 30_000);
    const maxPages = options.maxPages ?? 500;
    const manager = new LazyLoadManager({ ...options, document });
    const observer = manager.observe(() => undefined);
    const discovered = new Map<HTMLImageElement, MangaPage>();
    const failed = new Set<HTMLImageElement>();
    let noGrowthPasses = 0;

    try {
      while (!this.isCancelled(signal) && Date.now() < deadline && discovered.size < maxPages) {
        const before = discovered.size;
        for (const page of this.adapter.extractPages(document)) {
          if (!discovered.has(page.image) && discovered.size < maxPages) discovered.set(page.image, page);
        }

        const pages = [...discovered.values()];
        for (const page of pages) {
          if (failed.has(page.image) || page.image.complete) continue;
          try {
            await this.waitForImage(page.image, options.imageLoadTimeoutMs ?? 5_000, signal);
          } catch {
            failed.add(page.image);
          }
        }

        const loaded = [...discovered.values()].filter((page) => page.image.complete && page.image.naturalWidth > 0).length;
        options.onProgress?.({ totalDiscoveredPages: discovered.size, successfullyLoadedPages: loaded, failedPages: failed.size, isComplete: false });

        noGrowthPasses = discovered.size === before ? noGrowthPasses + 1 : 0;
        const moved = await manager.advance(signal);
        if (!moved && noGrowthPasses >= 1) break;
        if (noGrowthPasses >= 3 && !moved) break;
      }
    } finally {
      observer.disconnect();
    }

    const orderedPages = [...discovered.values()].sort((a, b) => this.domOrder(a.image, b.image));
    const loadedPages = orderedPages.filter((page) => !failed.has(page.image) && page.image.complete && page.image.naturalWidth > 0);
    const result = { totalDiscoveredPages: orderedPages.length, successfullyLoadedPages: loadedPages.length, failedPages: failed.size, orderedPages: loadedPages, failedPageElements: [...failed] };
    options.onProgress?.({ ...result, isComplete: true });
    return result;
  }

  private waitForImage(image: HTMLImageElement, timeoutMs: number, signal?: AbortSignal): Promise<void> {
    if (image.complete) {
      if (image.naturalWidth > 0 && image.naturalHeight > 0) return Promise.resolve();
      return Promise.reject(new ImageExtractionError('Image failed to load.', 'IMAGE_LOAD_FAILED'));
    }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => finish(new ImageExtractionError('Image load timed out.', 'IMAGE_LOAD_FAILED')), timeoutMs);
      const cleanup = () => { clearTimeout(timer); image.removeEventListener('load', onLoad); image.removeEventListener('error', onError); };
      const finish = (error?: Error) => { cleanup(); if (error) reject(error); else resolve(); };
      const onLoad = () => image.naturalWidth > 0 ? finish() : finish(new ImageExtractionError('Image dimensions are invalid.', 'IMAGE_DIMENSIONS_INVALID'));
      const onError = () => finish(new ImageExtractionError('Image failed to load.', 'IMAGE_LOAD_FAILED'));
      image.addEventListener('load', onLoad, { once: true }); image.addEventListener('error', onError, { once: true });
      signal?.addEventListener('abort', () => finish(new ImageExtractionError('Collection cancelled.', 'IMAGE_EXTRACTION_CANCELLED')), { once: true });
    });
  }

  private domOrder(a: Element, b: Element): number {
    if (a === b) return 0;
    const position = a.compareDocumentPosition(b);
    return position & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
  }

  private isCancelled(signal?: AbortSignal): boolean { return signal?.aborted === true; }
}

export type { ChapterCollectionResult, CollectionProgress } from './collection-progress';
