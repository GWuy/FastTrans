export interface LazyLoadManagerOptions {
  document?: Document;
  window?: Window;
  scrollStepPx?: number;
  settleTimeMs?: number;
  signal?: AbortSignal;
}

export class LazyLoadManager {
  private readonly document: Document;
  private readonly window: Window;
  private readonly scrollStepPx: number;
  private readonly settleTimeMs: number;

  constructor(options: LazyLoadManagerOptions = {}) {
    this.document = options.document ?? window.document;
    this.window = options.window ?? window;
    this.scrollStepPx = Math.max(1, options.scrollStepPx ?? 900);
    this.settleTimeMs = Math.max(0, options.settleTimeMs ?? 150);
  }

  observe(onMutation: () => void): MutationObserver {
    const observer = new MutationObserver(onMutation);
    observer.observe(this.document.body ?? this.document.documentElement, { childList: true, subtree: true });
    return observer;
  }

  async advance(signal?: AbortSignal): Promise<boolean> {
    if (signal?.aborted) return false;
    const before = this.window.scrollY;
    const maxScroll = Math.max(0, this.document.documentElement.scrollHeight - this.window.innerHeight);
    const next = Math.min(maxScroll, before + this.scrollStepPx);
    this.window.scrollTo({ top: next, behavior: 'auto' });
    await this.wait(this.settleTimeMs, signal);
    return next > before;
  }

  private wait(milliseconds: number, signal?: AbortSignal): Promise<void> {
    if (milliseconds === 0) return Promise.resolve();
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, milliseconds);
      signal?.addEventListener('abort', () => {
        clearTimeout(timer);
        resolve();
      }, { once: true });
    });
  }
}
