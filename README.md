# Fast-Trans

Fast-Trans is a WXT + React + TypeScript Manifest V3 foundation for reading and translating online stories. It intentionally stops at reusable extension infrastructure and domain contracts.

## Stack and architecture

WXT manages the extension build and entrypoints. UI lives in `entrypoints/`; reusable domain and infrastructure code lives in `src/`. Translation, reader, history, and settings can be added as isolated features. `StorageService`, `ApiClient`, `messageService`, logger, errors, and Zod schemas are context-safe building blocks.

```mermaid
flowchart LR
  Popup --> Background
  Content --> Background
  SidePanel --> Background
  Background --> Services[Storage / API / Messaging]
  Services --> Domains[Translation / Reader]
```

## Setup

```bash
npm install
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
```

Load `.output/chrome-mv3` in Chrome at `chrome://extensions` with Developer mode and “Load unpacked”. Edge uses `edge://extensions` with the same folder. Production artifacts are generated under `.output/`.

## Extending

Add a feature under `src/features/<name>` with components, services, stores, types, and utilities. A translation provider implements `ITranslationProvider` and receives configuration from a backend or user settings; never ship provider secrets in the extension. Set `VITE_API_BASE_URL` from `.env` based on `.env.example` for the Spring Boot API.

## Limitations

Website-specific extraction, real translation providers, persistence migrations, and polished component-library variants are intentionally deferred.
