export type ImageExtractionErrorCode =
  | 'EMPTY_IMAGE_SOURCE'
  | 'IMAGE_LOAD_FAILED'
  | 'IMAGE_DIMENSIONS_INVALID'
  | 'IMAGE_FETCH_FAILED'
  | 'CANVAS_UNAVAILABLE'
  | 'CANVAS_SECURITY_ERROR'
  | 'CANVAS_CONVERSION_FAILED'
  | 'UNSUPPORTED_IMAGE_FORMAT'
  | 'IMAGE_EXTRACTION_CANCELLED';

export class ImageExtractionError extends Error {
  constructor(
    message: string,
    public readonly code: ImageExtractionErrorCode,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'ImageExtractionError';
  }
}
