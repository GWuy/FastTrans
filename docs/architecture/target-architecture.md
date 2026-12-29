# Fast-Trans Target Architecture

## Design goals

The target is a thin browser client and a server-side image-processing pipeline. The extension owns page detection, user interaction, job submission, progress display, and result presentation. Cloud Run owns credentials, OCR, translation, image processing, and temporary-object coordination.

Do not put Google Cloud, Vision, Gemini, or storage credentials in the extension. The browser should call only the FastAPI API service over HTTPS.

## Proposed repository architecture

This is a proposed structure; it is not currently present in the repository.

```text
entrypoints/
├── background.ts
├── content.ts
├── popup/main.tsx
├── options/main.tsx
└── sidepanel/main.tsx

src/
├── app/
│   ├── providers/              # Query/store/theme setup if needed
│   └── config.ts               # validated public runtime config
├── components/
│   ├── ui/                     # Button, Select, Progress, Alert, etc.
│   └── common/                 # ErrorState, EmptyState, LoadingState
├── features/
│   ├── manga-dex/
│   │   ├── detector.ts         # URL + DOM support checks
│   │   ├── image-discovery.ts  # .md--page img.img lifecycle
│   │   └── types.ts
│   ├── image-translation/
│   │   ├── api.ts              # job commands and result queries
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── store.ts
│   │   └── types.ts
│   ├── reader/
│   ├── history/
│   └── settings/
├── services/
│   ├── api/                    # authenticated/versioned API client
│   ├── messaging/              # message schema, router, ports
│   ├── storage/                # schema, defaults, migrations
│   ├── image/                  # Blob/object URL helpers only
│   └── logger/
├── types/
└── styles/
```

The existing entrypoints and services should be retained and evolved in place. New code should not make the content script depend directly on React or on backend implementation details.

## Runtime responsibilities

### Content script

1. Determine whether the current page is MangaDex using hostname and a conservative DOM check.
2. Observe the page for `.md--page img.img` additions/removals because MangaDex content may be lazy-loaded or virtualized.
3. Expose a typed page snapshot to the background/panel: page index if determinable, image element identity, `src`, dimensions, and source URL.
4. Avoid replacing or mutating MangaDex DOM until a user explicitly requests an overlay.
5. Never send raw credentials or provider configuration to the page.

The selector `.md--page img.img` should be isolated in the MangaDex adapter, not scattered across UI and services. Because the observed `src` is a `blob:` URL, the adapter needs a tested acquisition strategy: fetch the blob from the page context when permitted, or coordinate a content-script `HTMLImageElement`/canvas extraction path without violating CORS or tainted-canvas rules. This must be proven with a real MangaDex fixture before being treated as stable.

### Background service worker

The service worker is the extension coordinator, not a permanent in-memory process. It should:

- Route and validate messages.
- Maintain only resumable/minimal job metadata in storage.
- Open or focus the side panel when requested.
- Call the FastAPI API client.
- Recover state after service-worker suspension by re-reading storage.
- Avoid holding image bytes or long-running promises in memory.

### Side panel

The side panel is the primary workflow surface: current MangaDex page, selected image, target language, submit action, progress, OCR/translation status, error/retry, and result preview. It should subscribe to a small store rather than directly query DOM or browser APIs.

### Popup and options

Popup: current support/detection status, quick open-side-panel action, and concise job status. Options: target language, theme, API environment (public URL only), privacy/retention messaging, and optional debug logging. Provider secrets do not belong here.

## Backend workflow

```mermaid
sequenceDiagram
  participant CS as MangaDex content script
  participant SW as Extension background
  participant API as FastAPI API on Cloud Run
  participant GCS as Cloud Storage
  participant F as Firestore
  participant T as Cloud Tasks
  participant W as Worker Cloud Run
  participant V as Cloud Vision
  participant G as Gemini Flash

  CS->>SW: Image snapshot / user selection
  SW->>API: Create translation job
  API->>GCS: Store temporary source image
  API->>F: Create job metadata (queued)
  API->>T: Enqueue job ID
  API-->>SW: jobId + status URL
  T->>W: Deliver job
  W->>F: Mark processing
  W->>GCS: Read source image
  W->>V: OCR image
  V-->>W: Text and bounding boxes
  W->>G: Translate extracted text to Vietnamese
  G-->>W: Translated segments
  W->>W: Inpaint with OpenCV; render with Pillow
  W->>GCS: Store temporary result
  W->>F: Mark completed + result reference
  SW->>API: Poll job status/result
  API-->>SW: Progress or signed result URL
  SW-->>CS: Display result/overlay command
```

### API boundary

Use versioned endpoints and explicit contracts, for example:

- `POST /api/v1/translation-jobs`: create a job from an uploaded image or a short-lived upload reference.
- `GET /api/v1/translation-jobs/{jobId}`: return state, progress, safe error code, and result metadata.
- `POST /api/v1/translation-jobs/{jobId}/cancel`: request cancellation when supported.

The preferred upload design is a server-mediated upload with size/type limits. If the extension sends image bytes directly, use a bounded multipart request and do not persist them in extension storage. If using signed GCS URLs, the API issues short-lived URLs and the extension does not receive service credentials.

Suggested states: `queued`, `ocr`, `translating`, `rendering`, `completed`, `failed`, `cancelled`, with a monotonic progress value and machine-readable error code. Firestore stores job metadata and expiry timestamps; GCS objects use lifecycle deletion for temporary data.

## Security and privacy boundaries

- Minimal host permissions: use MangaDex-specific matching where possible; do not request broad host access merely for future sites.
- Content Security Policy: no `eval`, inline script injection, or untrusted HTML rendering.
- Validate all messages with Zod before dispatch.
- Validate API response envelopes and cap polling frequency.
- Enforce image MIME, byte-size, pixel-size, and request-rate limits server-side.
- Do not log image contents, OCR text, tokens, or signed URLs.
- Use server-side secret management for Vision/Gemini credentials.
- Return only short-lived result URLs or proxy results through the API.
- Define retention and deletion behavior for GCS/Firestore jobs.

## State ownership

| State | Owner | Persistence |
|---|---|---|
| Current DOM/image snapshot | Content script | In memory; re-discoverable |
| Active job ID and last known status | Extension store/background | `browser.storage.local` for recovery |
| User preferences | Options/settings feature | `browser.storage.local` with migrations |
| OCR, translation, result metadata | FastAPI + Firestore | Server-side with TTL |
| Source/result image bytes | GCS | Temporary object lifecycle |

Do not store source images, translated images, or large OCR payloads in browser storage.

## Dependencies to consider adding

Add only when a milestone needs them:

- `webextension-polyfill` or the WXT-supported browser API type path, if a concrete cross-browser runtime type is needed.
- `@tanstack/react-query` only if polling/cache invalidation becomes complex; Zustand is enough for the first job state machine.
- `msw` for API contract tests and `@testing-library/user-event` for UI workflows.
- `playwright` for a controlled MangaDex-like DOM fixture and extension smoke tests; do not make live MangaDex a deterministic CI dependency.
- `@types/chrome` can be removed if WXT/browser types fully cover the project.

No client-side OCR, Gemini SDK, Google Cloud SDK, OpenCV, or Pillow dependency should be added to this extension. Those belong in the backend/worker repositories or services.
