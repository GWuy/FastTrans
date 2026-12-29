export interface MangaPage {
  /** Zero-based position among extracted pages, in DOM reading order. */
  pageIndex: number;
  image: HTMLImageElement;
  currentSrc: string;
  alt: string;
  naturalWidth: number;
  naturalHeight: number;
}

export interface MangaPageDetector {
  isChapterPage(location?: Location, document?: Document): boolean;
}

export interface WebsiteAdapter extends MangaPageDetector {
  readonly websiteId: string;
  extractPages(document?: Document): MangaPage[];
}
