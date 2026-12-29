import type { MangaPage } from '../adapters/website-adapter';

export interface CollectionProgress {
  totalDiscoveredPages: number;
  successfullyLoadedPages: number;
  failedPages: number;
  isComplete: boolean;
}

export interface ChapterCollectionResult {
  totalDiscoveredPages: number;
  successfullyLoadedPages: number;
  failedPages: number;
  orderedPages: MangaPage[];
  failedPageElements: HTMLImageElement[];
}
