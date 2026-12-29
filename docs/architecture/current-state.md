# Fast-Trans Current-State Audit

## Scope and audit basis

This document describes the repository as audited, without adding product behavior. The repository is a small WXT/React/TypeScript Manifest V3 foundation. There is no existing MangaDex integration and no backend implementation in this repository.

## Repository structure

```text
fast-trans/
├── entrypoints/
│   ├── background.ts       # MV3 background entrypoint
│   ├── content.ts          # Broad-match content script
│   ├── popup/              # Popup HTML and React mount
│   ├── options/            # Options HTML and React mount
│   └── sidepanel/          # Side-panel HTML and React mount
├── src/
│   ├── features/translation/types/schemas.ts
│   ├── services/
│   │   ├── api/            # Fetch-based ApiClient
│   │   ├── error-handler/  # ExtensionError subclasses
│   │   ├── logger/         # Level-filtered console logger
│   │   ├── messaging/      # Small runtime.sendMessage wrapper
│   │   └── storage/        # browser.storage.local abstraction
│   ├── types/domains.ts    # Translation and story domain interfaces
│   ├── styles.css
│   └── env.d.ts
├── tests/validation.test.ts
├── wxt.config.ts
├── package.json
├── tsconfig.json
├── eslint.config.js
├── .env.example
└── .github/workflows/ci.yml
```

Generated `.wxt/` and `.output/` directories are build artifacts and are ignored by Git; they are not source modules.

## Existing entrypoints

### Background

`entrypoints/background.ts` registers an installation listener and a minimal `GET_STATUS` message response. It does not yet register a centralized message router, Cloud Run client, side-panel behavior, task lifecycle, or retry policy.

### Content script

`entrypoints/content.ts` runs on `*://*/*`, checks whether the page has non-empty body text, and sends `CONTENT_DETECTED` with the URL. It does not inspect MangaDex, select `.md--page img.img`, observe dynamically added images, download image bytes, or inject UI.

The broad match is functional for a prototype but creates unnecessary exposure and work on every website. It should be narrowed when the first supported-site detector is available.

### Popup

The popup displays a static active/version card and opens the options page. It does not show actual detected-site state because no content-to-background state path is implemented.

### Options

The options page renders target-language and theme selects, but both are static controls. It does not read or write `StorageService`.

### Side panel

The side panel is a static empty state. It has no reader model, selected-image state, job state, or result rendering.

## Existing components and UI

There is no reusable component library yet. The UI is inline JSX plus one global stylesheet in `src/styles.css`. Lucide React is installed but not used. React is mounted independently in each page. Accessibility behavior, loading/error/empty abstractions, and theme persistence are not implemented.

## Existing services and domain contracts

- `StorageService`: typed `get`, `set`, `remove`, and `clear` over `browser.storage.local`. The schema separates `settings` and `session` keys, but there is no defaulting, migration, schema validation, or storage-change subscription.
- `ApiClient`: generic GET/POST/PUT/PATCH/DELETE methods with JSON headers, timeout cancellation, and `NetworkError`. It has no base-URL configuration factory, response-envelope contract, request ID, auth boundary, or safe handling for empty/non-JSON responses.
- `messageService`: a union for `GET_STATUS` and `CONTENT_DETECTED`, but only a send wrapper exists. There is no typed request-response correlation, handler registry, sender validation, or explicit context routing.
- `logger`: level filtering based on `import.meta.env.DEV`; it logs directly to the console and has no structured context or redaction.
- Error classes: `ExtensionError`, `NetworkError`, `StorageError`, and `ValidationError`. They are not consistently used across all modules.
- `src/types/domains.ts`: translation, provider, story, chapter, reading-progress, and provider-interface contracts. These are useful foundations but currently have no persistence or execution implementations.
- Zod schemas: request/result schemas exist and are covered by one test file. They are not used at service boundaries yet.

## Implemented functionality

Implemented and buildable:

1. WXT production build for Chrome MV3.
2. React popup, options, and side-panel surfaces.
3. Background installation listener and one status message.
4. Broad content-script detection based on body text.
5. Typed domain contracts for future translation and reading features.
6. Small storage, API, messaging, logger, and error abstractions.
7. One Vitest test file for translation request validation.
8. Type checking, ESLint, unit-test, and WXT build scripts.
9. GitHub Actions workflow for install, type check, lint, tests, and build.

## Explicitly missing functionality

- MangaDex URL/site detection.
- MangaDex image discovery using `.md--page img.img`.
- Blob image acquisition and lifecycle management.
- Image crop/selection or page navigation.
- OCR requests to Google Cloud Vision.
- Translation requests to Gemini Flash.
- OpenCV inpainting and Pillow Vietnamese text rendering.
- FastAPI/Cloud Run API contract or client endpoints.
- Cloud Tasks job polling or push callbacks.
- GCS upload/download flow and Firestore job metadata.
- Result overlay or translated-image display.
- Real settings persistence and theme application.
- History/progress persistence.
- Provider configuration UI.
- Component tests, service tests, content-script tests, and integration tests.

## Dependencies currently declared

Runtime: React, React DOM, WXT React module, Zustand, Zod, and Lucide React. Development: TypeScript, WXT/Vite, ESLint plus TypeScript ESLint, Prettier, Vitest, jsdom, React Testing Library packages, and Chrome types.

No OCR, image-processing, Cloud, HTTP client, schema-codegen, or browser-testing dependency is currently declared. Native `fetch` is used, which is appropriate for the extension boundary.

## Risks and technical debt

### High priority

- The broad `*://*/*` content-script match is unnecessarily invasive and should be replaced by a least-privilege MangaDex match or a carefully justified fallback.
- The declared `browser` type in `src/env.d.ts` is `any`, weakening type safety at the most security-sensitive integration boundary. It was added to make the current WXT globals compile and should be replaced with WXT/browser types as the project grows.
- There is no validation of messages or external API responses at runtime. Zod schemas exist but are not wired into those boundaries.
- The client must never contain Google, Gemini, or other provider secrets. All provider calls should go through the Cloud Run API.
- `StorageService.clear()` can erase all extension-local data. It needs an explicit, guarded product action and preferably scoped key deletion.

### Medium priority

- Inline one-line modules reduce readability and make review/testing difficult.
- Popup/options/side-panel have duplicated page bootstrapping and no shared app/provider setup.
- `ApiClient` assumes JSON for every successful response and has no structured error body.
- There is no message handler abstraction despite the stated architecture goal.
- `CONTENT_DETECTED` currently has no background listener and the detected state is not persisted.
- No test setup or browser-mocking strategy exists for `browser.*`, DOM mutation, image blobs, or network failures.
- There is no explicit API versioning or job-state contract between frontend and backend.

### Low priority

- The README describes a future Spring Boot backend, while the current target architecture is FastAPI on Cloud Run. Documentation should be aligned with the current target.
- `@types/chrome` is installed while the source uses WXT/browser APIs; it may be redundant after proper WXT types are used.
- The CI workflow does not pin npm or Node beyond setup defaults and does not run formatting verification.

## Current verification

The repository currently supports:

```powershell
npm install
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
```

The audited build produced `.output/chrome-mv3`. The existing test suite contains two validation tests in one file; it does not yet exercise the browser extension runtime.
