# Fast-Trans Implementation Roadmap

This roadmap is intentionally incremental. Each milestone has a narrow outcome and can be reviewed or tested independently. It does not authorize implementation as part of this audit.

## Phase 0 — Baseline and contracts

### 0.1 Freeze the current baseline

Document Node/npm versions, run the existing scripts, and keep a known-good WXT build artifact. Add a short `CONTRIBUTING` note later if the team needs a pinned toolchain.

**Done when:** `typecheck`, `lint`, `test`, and `build` pass on a clean install.

### 0.2 Establish shared runtime contracts

Replace the ambient `browser: any` workaround with WXT-supported types. Introduce validated message envelopes and a central handler registry while preserving `GET_STATUS` and `CONTENT_DETECTED` behavior.

**Tests:** message schema unit tests; background handler tests with a browser mock.

### 0.3 Add configuration and storage migrations

Create a validated public config factory, settings defaults, and a versioned storage schema. Make options read/write settings and preserve the current UI.

**Tests:** default settings, migration, invalid settings, and storage failure tests.

## Phase 1 — MangaDex detection and image discovery

### 1.1 Isolate the MangaDex adapter

Add a `features/manga-dex` module with hostname/URL detection and the selector constant `.md--page img.img`. Keep the content script entrypoint as a thin adapter host.

**Tests:** supported/unsupported URL fixtures and DOM fixtures with zero, one, and multiple page images.

### 1.2 Handle dynamic page lifecycle

Use `MutationObserver` or a narrowly scoped equivalent to discover lazy-loaded/virtualized page images. Debounce changes, deduplicate elements, and clean observers on teardown.

**Tests:** image insertion/removal, `src` changes, repeated mutations, and cleanup.

### 1.3 Prove blob-image acquisition

Build a test page/fixture representing the observed `blob:https://mangadex.org/...` source. Verify the permitted way to obtain bytes in the actual extension context before selecting a production strategy.

**Exit criterion:** a real MangaDex manual smoke test can acquire one image without modifying the site or leaking bytes to logs.

## Phase 2 — User workflow shell

### 2.1 Connect detection to popup and side panel

Persist only a compact page snapshot and expose it through typed messages. Add an “Open panel” action and render detected/not-detected states.

**Tests:** popup state transitions and message failure states.

### 2.2 Add the first job state machine

Define client states and transitions independently of HTTP: idle, submitting, queued, processing, completed, failed, cancelled. Store the active job ID for service-worker recovery.

**Tests:** legal/illegal transitions, recovery from persisted state, retry behavior.

### 2.3 Build reusable UI states

Extract shared Button, Select, Card, Loading, Error, Empty, and Progress components from existing inline UI. Preserve visual behavior while adding accessible labels and keyboard behavior.

**Tests:** component rendering and keyboard interaction tests.

## Phase 3 — FastAPI contract integration

### 3.1 Agree the API contract first

Define OpenAPI/request-response schemas for create, status, cancel, and result operations. Include API version, job state, progress, safe error codes, correlation ID, and expiry metadata.

**Done when:** frontend fixtures and backend contract examples agree without requiring provider credentials.

### 3.2 Harden `ApiClient`

Add a configured API-client factory, typed response envelopes, timeout/abort semantics, non-JSON error handling, retry rules for safe GET polling, and redacted structured logging.

**Tests:** success, 4xx, 5xx, timeout, malformed JSON, abort, and retry cases using MSW or a fetch mock.

### 3.3 Implement upload/job submission

Submit bounded image data through the API boundary. Do not use browser storage for image bytes. Show user-facing progress and safe error states.

**Tests:** upload size/type rejection, successful job creation, duplicate-submit prevention, and cancellation.

## Phase 4 — Backend pipeline integration

This phase is coordinated with the separate FastAPI/worker implementation.

### 4.1 API service and temporary storage

Implement Cloud Run API, authentication/rate limits as appropriate, GCS temporary object handling, Firestore job records, and TTL/lifecycle cleanup.

### 4.2 Worker orchestration

Implement Cloud Tasks delivery, idempotent worker execution, state transitions, retry/dead-letter behavior, and structured operational logs.

### 4.3 OCR and translation

Integrate Vision OCR and Gemini Flash behind backend interfaces. Preserve bounding boxes, language metadata, prompt/version metadata, and safe failure handling.

### 4.4 Inpainting and Vietnamese rendering

Implement OpenCV inpainting and Pillow rendering as isolated worker stages. Add fixtures for speech/text regions, Vietnamese diacritics, font fallback, clipping, and image quality.

**Exit criterion:** a deterministic worker integration test turns a fixture image into a result artifact and records a completed job.

## Phase 5 — Result display and hardening

### 5.1 Display translated result

Show the result in the side panel first. Only add an in-page overlay after result lifecycle, cleanup, and accessibility are stable. Avoid irreversible DOM replacement.

### 5.2 Observability and privacy

Add correlation IDs across extension/API/worker, redaction tests, retention documentation, and user-visible failures that do not expose provider details or signed URLs.

### 5.3 Browser compatibility and release checks

Run Chrome and Edge manual smoke tests, verify minimum permissions, inspect the production manifest, test service-worker restart recovery, and add extension smoke automation if stable.

## Recommended order

1. Baseline and type/runtime contracts.
2. MangaDex detection and blob-image proof.
3. Side-panel workflow and job state machine.
4. API contract and hardened client.
5. Backend storage/task pipeline.
6. OCR, translation, inpainting, and rendering.
7. Result display, privacy, observability, and browser release checks.

This order keeps the extension testable before backend availability, validates the highest-risk browser behavior early, and prevents client-side credentials or cloud SDKs from becoming architectural debt.
