import type { MangaPage, WebsiteAdapter } from './website-adapter';

export const MANGADEX_WEBSITE_ID = 'mangadex';
export const MANGADEX_PAGE_SELECTOR = '.md--page img.img';

/** Adapter for MangaDex chapter pages. It only reads the page DOM. */
export class MangaDexAdapter implements WebsiteAdapter {
  readonly websiteId = MANGADEX_WEBSITE_ID;

  isChapterPage(
    location: Location = window.location,
    document: Document = window.document,
  ): boolean {
    const hostname = location.hostname.toLowerCase();
    const isMangaDex = hostname === 'mangadex.org' || hostname.endsWith('.mangadex.org');
    const isChapterPath = /^\/chapter(?:\/|$)/i.test(location.pathname);

    return isMangaDex && isChapterPath && document.querySelector(MANGADEX_PAGE_SELECTOR) !== null;
  }

  extractPages(document: Document = window.document): MangaPage[] {
    const seen = new Set<HTMLImageElement>();
    const pages: MangaPage[] = [];
    const images = Array.from(document.querySelectorAll<HTMLImageElement>(MANGADEX_PAGE_SELECTOR));

    for (const image of images) {
      if (seen.has(image)) continue;
      seen.add(image);

      const source = image.currentSrc || image.src;
      if (!source || this.isBroken(image)) continue;

      pages.push({
        pageIndex: pages.length,
        image,
        currentSrc: source,
        alt: image.alt,
        naturalWidth: image.naturalWidth,
        naturalHeight: image.naturalHeight,
      });
    }

    return pages;
  }

  private isBroken(image: HTMLImageElement): boolean {
    // An image with a source but complete === false is still loading and is retained.
    // Once loading completes, naturalWidth === 0 indicates a broken image.
    return image.complete && image.naturalWidth === 0;
  }
}
