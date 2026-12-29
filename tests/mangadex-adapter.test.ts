import { describe, expect, it } from 'vitest';
import { JSDOM } from 'jsdom';
import { MANGADEX_PAGE_SELECTOR, MangaDexAdapter } from '../src/features/reader/adapters/mangadex-adapter';

function pageDocument(html: string, url = 'https://mangadex.org/chapter/test'): Document {
  const document = new JSDOM(html, { url }).window.document;
  return document;
}

function setImageState(image: HTMLImageElement, state: { complete: boolean; naturalWidth: number; naturalHeight?: number }) {
  Object.defineProperties(image, {
    complete: { configurable: true, value: state.complete },
    naturalWidth: { configurable: true, value: state.naturalWidth },
    naturalHeight: { configurable: true, value: state.naturalHeight ?? 1200 },
  });
}

describe('MangaDexAdapter', () => {
  const adapter = new MangaDexAdapter();

  it('detects a MangaDex chapter page', () => {
    const document = pageDocument(`<div class="md--page"><img class="img" src="blob:https://mangadex.org/page-1"></div>`);
    expect(adapter.isChapterPage(new URL('https://mangadex.org/chapter/test') as unknown as Location, document)).toBe(true);
  });

  it('rejects non-chapter and non-MangaDex pages', () => {
    const document = pageDocument(`<div class="md--page"><img class="img" src="page.jpg"></div>`);
    expect(adapter.isChapterPage(new URL('https://mangadex.org/title/test') as unknown as Location, document)).toBe(false);
    expect(adapter.isChapterPage(new URL('https://example.com/chapter/test') as unknown as Location, document)).toBe(false);
  });

  it('extracts pages in DOM reading order with image metadata', () => {
    const document = pageDocument(`
      <div class="md--page"><img class="img" src="page-1.jpg" alt="first"></div>
      <div class="md--page"><img class="img" src="page-2.jpg" alt="second"></div>
    `);
    const images = Array.from(document.querySelectorAll<HTMLImageElement>(MANGADEX_PAGE_SELECTOR));
    setImageState(images[0], { complete: true, naturalWidth: 800 });
    setImageState(images[1], { complete: true, naturalWidth: 900, naturalHeight: 1400 });

    const pages = adapter.extractPages(document);
    expect(pages.map((page) => page.pageIndex)).toEqual([0, 1]);
    expect(pages.map((page) => page.alt)).toEqual(['first', 'second']);
    expect(pages[0].image).toBe(images[0]);
    expect(pages[0].currentSrc).toContain('page-1.jpg');
    expect(pages[1].naturalHeight).toBe(1400);
  });

  it('returns an empty list when no page containers exist', () => {
    expect(adapter.extractPages(pageDocument('<main></main>'))).toEqual([]);
  });

  it('ignores empty and broken images but keeps images still loading', () => {
    const document = pageDocument(`
      <div class="md--page"><img class="img" alt="empty"></div>
      <div class="md--page"><img class="img" src="broken.jpg" alt="broken"></div>
      <div class="md--page"><img class="img" src="loading.jpg" alt="loading"></div>
    `);
    const images = Array.from(document.querySelectorAll<HTMLImageElement>(MANGADEX_PAGE_SELECTOR));
    setImageState(images[1], { complete: true, naturalWidth: 0 });
    setImageState(images[2], { complete: false, naturalWidth: 0 });

    const pages = adapter.extractPages(document);
    expect(pages).toHaveLength(1);
    expect(pages[0].alt).toBe('loading');
    expect(pages[0].naturalWidth).toBe(0);
  });

  it('does not return the same image element more than once', () => {
    const document = pageDocument('<div class="md--page"><img class="img" src="same.jpg"></div>');
    const image = document.querySelector<HTMLImageElement>(MANGADEX_PAGE_SELECTOR)!;
    setImageState(image, { complete: true, naturalWidth: 600 });
    const container = image.parentElement!;
    container.append(image);

    expect(adapter.extractPages(document)).toHaveLength(1);
  });
});
