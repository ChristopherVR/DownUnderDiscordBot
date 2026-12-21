# Desktop package

## Dual-target desktop UI (in progress)

The desktop React app is being made to run both inside Tauri and as a plain browser tab, gated behind a `packages/desktop/src/platform/` abstraction:

- `platform.isTauri` / `detect.ts` - runtime check for Tauri vs browser.
- `platform/window.ts`, `shell.ts`, `dragDrop.ts`, `filePicker.ts`, `authFlow.ts`, `library.ts` - capability modules that branch on `isTauri()` internally (native window controls, external links, OS drag-drop, native folder picker, deep-link vs redirect OAuth, folder scanning) so page/component code calls one API regardless of target.
- Feature flags (`platform.canMinimizeToTray`, `canDragOsFiles`, `canPickClientFolder`, `showCustomTitlebar`) let components conditionally render Tauri-only UI (e.g. the custom titlebar) without importing `@tauri-apps/api` directly.

When adding a feature that touches native capabilities (files, windowing, OAuth redirect), add/extend a `platform/*` module rather than calling Tauri APIs from components/pages directly, so the browser build keeps working.

## Conventions

- `useRef<T>()` under React 19 strict mode needs an explicit argument: `useRef<T>(undefined)`.
- Desktop path alias `@/*` maps to `packages/desktop/src/*` (see `tsconfig.json`).
