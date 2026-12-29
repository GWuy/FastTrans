import { ImageExtractionError } from './image-extraction-errors';

export interface ImageConversionOptions {
  signal?: AbortSignal;
  loadTimeoutMs?: number;
}

export interface ImageBlobResult {
  blob: Blob;
  source: 'fetch' | 'canvas';
  mimeType: string;
}

const SAFE_FALLBACK_FORMAT = 'image/png';
const SUPPORTED_FORMATS = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export async function imageToBlob(
  image: HTMLImageElement,
  options: ImageConversionOptions = {},
): Promise<ImageBlobResult> {
  assertNotAborted(options.signal);
  const sourceUrl = image.currentSrc || image.src;

  if (!sourceUrl) {
    throw new ImageExtractionError('The image has no source URL.', 'EMPTY_IMAGE_SOURCE');
  }

  await waitForImage(image, options);
  validateDimensions(image);
  assertNotAborted(options.signal);

  try {
    const response = await fetch(sourceUrl, { signal: options.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    if (blob.size === 0) throw new Error('The response blob is empty.');

    const mimeType = normalizeMimeType(blob.type, sourceUrl);
    return { blob: mimeType === blob.type ? blob : new Blob([blob], { type: mimeType }), source: 'fetch', mimeType };
  } catch (error) {
    if (isAbortError(error) || options.signal?.aborted) {
      throw new ImageExtractionError('Image extraction was cancelled.', 'IMAGE_EXTRACTION_CANCELLED', { cause: error });
    }

    try {
      return await convertWithCanvas(image, sourceUrl);
    } catch (canvasError) {
      if (canvasError instanceof ImageExtractionError) throw canvasError;
      throw new ImageExtractionError('Image fetch and canvas conversion both failed.', 'CANVAS_CONVERSION_FAILED', {
        cause: canvasError,
      });
    }
  }
}

function waitForImage(image: HTMLImageElement, options: ImageConversionOptions): Promise<void> {
  if (image.complete) {
    if (image.naturalWidth === 0 || image.naturalHeight === 0) {
      throw new ImageExtractionError('The image failed to load.', 'IMAGE_LOAD_FAILED');
    }
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const cleanup = () => {
      image.removeEventListener('load', onLoad);
      image.removeEventListener('error', onError);
      options.signal?.removeEventListener('abort', onAbort);
      if (timeout) clearTimeout(timeout);
    };
    const onLoad = () => {
      cleanup();
      if (image.naturalWidth === 0 || image.naturalHeight === 0) {
        reject(new ImageExtractionError('The image loaded without valid dimensions.', 'IMAGE_DIMENSIONS_INVALID'));
      } else resolve();
    };
    const onError = () => {
      cleanup();
      reject(new ImageExtractionError('The image failed to load.', 'IMAGE_LOAD_FAILED'));
    };
    const onAbort = () => {
      cleanup();
      reject(new ImageExtractionError('Image extraction was cancelled.', 'IMAGE_EXTRACTION_CANCELLED'));
    };

    image.addEventListener('load', onLoad, { once: true });
    image.addEventListener('error', onError, { once: true });
    options.signal?.addEventListener('abort', onAbort, { once: true });
    if (options.loadTimeoutMs !== undefined) {
      timeout = setTimeout(() => {
        cleanup();
        reject(new ImageExtractionError('Timed out waiting for the image to load.', 'IMAGE_LOAD_FAILED'));
      }, options.loadTimeoutMs);
    }
  });
}

function validateDimensions(image: HTMLImageElement): void {
  if (!Number.isFinite(image.naturalWidth) || !Number.isFinite(image.naturalHeight) || image.naturalWidth <= 0 || image.naturalHeight <= 0) {
    throw new ImageExtractionError('The image has invalid natural dimensions.', 'IMAGE_DIMENSIONS_INVALID');
  }
}

function convertWithCanvas(image: HTMLImageElement, sourceUrl: string): Promise<ImageBlobResult> {
  const canvas = document.createElement('canvas');
  if (!canvas.getContext) {
    throw new ImageExtractionError('Canvas conversion is unavailable.', 'CANVAS_UNAVAILABLE');
  }
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;

  try {
    const context = canvas.getContext('2d');
    if (!context) throw new ImageExtractionError('A 2D canvas context is unavailable.', 'CANVAS_UNAVAILABLE');
    context.drawImage(image, 0, 0);
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob || blob.size === 0) {
          reject(new ImageExtractionError('Canvas produced an empty blob.', 'CANVAS_CONVERSION_FAILED'));
          return;
        }
        const mimeType = normalizeMimeType(blob.type, sourceUrl);
        resolve({ blob: mimeType === blob.type ? blob : new Blob([blob], { type: mimeType }), source: 'canvas', mimeType });
      }, chooseCanvasFormat(sourceUrl));
    });
  } catch (error) {
    if (error instanceof ImageExtractionError) throw error;
    throw new ImageExtractionError('Canvas access was blocked, likely by CORS.', 'CANVAS_SECURITY_ERROR', { cause: error });
  }
}

function chooseCanvasFormat(sourceUrl: string): string {
  const format = inferMimeType(sourceUrl);
  return format === 'image/jpeg' || format === 'image/webp' ? format : SAFE_FALLBACK_FORMAT;
}

function normalizeMimeType(responseType: string, sourceUrl: string): string {
  return SUPPORTED_FORMATS.has(responseType) ? responseType : inferMimeType(sourceUrl) || SAFE_FALLBACK_FORMAT;
}

function inferMimeType(sourceUrl: string): string | undefined {
  const extension = sourceUrl.split('?')[0].split('#')[0].split('.').pop()?.toLowerCase();
  return extension === 'jpg' || extension === 'jpeg' ? 'image/jpeg' : extension === 'png' ? 'image/png' : extension === 'webp' ? 'image/webp' : extension === 'gif' ? 'image/gif' : undefined;
}

function assertNotAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new ImageExtractionError('Image extraction was cancelled.', 'IMAGE_EXTRACTION_CANCELLED');
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
