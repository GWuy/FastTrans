interface ImportMeta { readonly env?: { DEV?: boolean } }
// WXT injects the concrete browser API type in extension builds.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const browser: any;
declare function defineBackground(main: () => void): unknown;
declare function defineContentScript(options: { matches: string[]; main: () => void }): unknown;
