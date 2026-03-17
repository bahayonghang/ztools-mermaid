# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

A **ZTools** (open-source uTools alternative) plugin that provides a professional Mermaid diagram editor with real-time preview, export (PNG/SVG), history management, and built-in templates. Runs inside an Electron-based desktop app (ZTools: Electron 38.5 / Node 22.20 / Chrome 140).

## Commands

```bash
pnpm install              # Install dependencies
pnpm dev                  # Dev server on port 3000
pnpm build                # Full build: tsc → vite build → prepare dist artifacts → validate
pnpm typecheck            # Type check only (tsc --noEmit)
pnpm lint                 # ESLint (src/**/*.ts)
pnpm format               # Prettier
pnpm validate:package     # Re-validate plugin.json and dist/ file structure
just package              # Build + zip into mermaid-editor-1.0.0.zip (Windows default)
just clean                # Remove dist/ and zip
```

## Architecture

Vanilla TypeScript (no framework). The central orchestrator is `MermaidWorkbench` in `src/main.ts`, which wires together four class-based modules:

```
MermaidWorkbench (main.ts)
  ├── AppShell        (components/app-shell.ts)  — DOM layout, toolbar, status bar, panel drawer, resizable divider
  ├── MermaidEditor   (components/editor.ts)     — Monaco Editor with custom Mermaid language (tokenizer + completions)
  ├── PreviewPane     (components/preview.ts)    — SVG viewport with zoom/pan (wheel + drag), fit-to-viewport
  └── MermaidEngine   (core/mermaid-engine.ts)   — mermaid.render() wrapper, SVG→PNG export via Canvas
```

Supporting modules:
- `core/storage.ts` — `StorageManager`: config, draft auto-save, history (limit 50). Uses `ztools.dbStorage` when in plugin, falls back to `localStorage` in browser.
- `core/theme.ts` — Theme resolution (light/dark) for document, Monaco, and Mermaid.
- `core/monaco.ts` — Thin re-export of Monaco ESM entry.
- `utils/helpers.ts` — Diagram type inference, debounce, blob conversion, code normalization (handles markdown fence extraction).
- `utils/clipboard.ts` — Clipboard detection of Mermaid code patterns.
- `templates/index.ts` — 10 built-in `TemplateItem` entries.
- `types/index.ts` — All shared types and the `ZToolsApi` / `MermaidBridge` interfaces with `Window` augmentation.

## ZTools Plugin Contract

Two global bridges exist at runtime:
- **`window.ztools`** (`ZToolsApi`) — Platform API: dialogs, clipboard, storage, theme detection, sub-input. Only available when running inside ZTools.
- **`window.mermaidBridge`** (`MermaidBridge`) — Exposed by `src/preload.js` via Electron `contextBridge`: file I/O, clipboard image write.

`plugin.json` (root) defines three features: `mermaid-editor` (keyword launch), `mermaid-clipboard` (regex match), `mermaid-file` (file association). The root manifest points to `dist/` paths; the build generates a separate `dist/plugin.json` with relative paths for zip distribution.

**`src/preload.js` is plain CommonJS** — it is copied verbatim to `dist/`, never processed by Vite.

## Build Pipeline

`pnpm build` runs sequentially:
1. `tsc` — type check
2. `vite build` — bundle to `dist/` (root: `src/`, entry: `src/index.html`)
3. `scripts/prepare-ztools-package.mjs` — copies `preload.js` + `logo.png` into `dist/`, generates `dist/plugin.json` with `dist/` prefix stripped
4. `scripts/validate-ztools-package.mjs` — validates both root and dist manifests, writes report to `reports/`

## ZTools Official Documentation Reference

> Source: https://ztoolscenter.github.io/ZTools-doc/

### Plugin Directory Structure

A packable plugin must contain at minimum:
- `plugin.json` — entry point configuration
- `logo.png` — referenced by `logo` field
- At least one of `main` (HTML) or `preload` (JS)

Standard layout (what goes into the zip):
```
/{plugin}
|-- plugin.json
|-- preload.js
|-- index.html
|-- index.js
|-- index.css
|-- logo.png
```

**Key rule**: ZTools only recognizes `html + css + javascript`. When using build tools (Vite/Webpack) or frameworks (Vue/React), compile to `dist/` and package only `dist/` contents — never the project root.

**Node.js dependencies**: Must exist at the same directory level as `preload.js` without compilation/bundling. Source code must remain readable.

### plugin.json Configuration

**Required fields**:

| Field | Type | Description |
|-------|------|-------------|
| `name` | `string` | Unique plugin identifier |
| `title` | `string` | Display name in ZTools UI |
| `main` | `string` | Relative path to `.html` file or online URL |
| `logo` | `string` | PNG or JPG only |
| `preload` | `string` | Preload JS file path (can call Node.js / Electron APIs) |

**Optional fields**: `description`, `version`, `development` (object with same-named fields to override base config in dev mode), `features`.

**features** array — defines trigger mechanisms:

```jsonc
{
  "features": [
    {
      "code": "feature-id",       // unique identifier
      "explain": "description",   // shown in search results
      "platform": ["win32", "darwin", "linux"],  // optional, defaults to all
      "cmds": [...]               // trigger command list
    }
  ]
}
```

**Command types in `cmds`**:

| Type | Trigger | Key fields |
|------|---------|------------|
| `string` | Exact keyword match | — |
| `regex` | Clipboard regex match | `label`, `match` (regex string), `minLength`, `maxLength` |
| `over` | Global text match | `label`, `exclude` (regex), `minLength`, `maxLength` (default 10000) |
| `img` | Image paste | `label` |
| `files` | File/folder paste | `label`, `fileType` (`"file"` / `"directory"`), `extensions[]`, `match` (regex), `minLength` (default 1), `maxLength` (default 10000) |

### preload.js Rules

- **Must be CommonJS** (`require()` style), **never bundled/minified/obfuscated**.
- Runs in Electron renderer with Node.js access.
- Attach APIs to `window` for frontend code to call.
- Third-party deps must also remain uncompressed with readable source.

```javascript
// Example pattern
const fs = require("fs");
window.customApis = {
  readFile: (path) => fs.readFileSync(path, "utf8"),
};
```

### Plugin API (`window.ztools.*`)

**Lifecycle events**:
- `onPluginEnter(callback: (param: {payload, type, code}) => void)` — plugin opened
- `onPluginOut(callback: (isKill: boolean) => void)` — plugin exited
- `onPluginDetach(callback: () => void)` — detached to independent window

**UI & Window**:
- `setExpendHeight(height)` — set plugin view height (px)
- `showNotification(body)` — system notification
- `outPlugin(isKill?)` — exit plugin
- `createBrowserWindow(url, options, callback?)` — create child window
- `isDarkColors()` — theme detection (boolean)

**Sub-input (search box)**:
- `setSubInput(onChange, placeholder, isFocus?)` — configure
- `setSubInputValue(text)` / `removeSubInput()` / `subInputFocus()` / `subInputBlur()`

**Storage — Simple KV (`ztools.dbStorage`)**:
- `setItem(key, value)` — auto JSON serialization
- `getItem(key)` → value or null
- `removeItem(key)`

**Storage — Document DB (`ztools.db`)**:
- `put(doc)` / `get(id)` / `remove(docOrId)` / `bulkDocs(docs[])` / `allDocs(key?)`
- `postAttachment(id, data, mimeType)` / `getAttachment(id)` / `getAttachmentType(id)`
- All methods also available as promises via `ztools.db.promises.*`

**Clipboard**:
- `copyText(text)` / `copyImage(base64DataUrlOrPath)` / `copyFile(filePath)`
- `clipboard.getHistory(page, pageSize, filter?)` / `clipboard.search(keyword)`
- `clipboard.writeContent({type, content}, shouldPaste?)` / `clipboard.onChange(callback)`

**File dialogs & paths**:
- `getPath(name)` — `'home'`, `'desktop'`, `'documents'`, `'downloads'`, etc.
- `showSaveDialog(options)` → path string or undefined
- `showOpenDialog(options)` → string[] or undefined
- `screenCapture(callback)` — returns base64 Data URL

**Shell**:
- `shellOpenExternal(url)` / `shellOpenPath(fullPath)` / `shellShowItemInFolder(fullPath)`

**Platform detection**:
- `isMacOs()` / `isWindows()` / `isLinux()` / `isDev()`
- `getAppVersion()` / `getNativeId()`

**Dynamic features**:
- `getFeatures(codes?)` / `setFeature(feature)` / `removeFeature(code)`

**AI** (built-in):
- `ztools.ai(option, streamCallback?)` — returns PromiseLike with `.abort()`
- `ztools.allAiModels()` → available models

## Key Conventions

- **Language**: UI text and code comments are in Chinese.
- **Path aliases**: `@/*`, `@components/*`, `@core/*`, `@utils/*`, `@templates/*`, `@styles/*`, `@types/*` — defined in both `tsconfig.json` and `vite.config.ts`.
- **Formatting**: Prettier — single quotes, 2-space indent, trailing comma es5, 100 char width, LF line endings.
- **Lint rules**: `no-explicit-any` is warn (not error), unused vars with `_` prefix are allowed.
- **No tests configured** — the project has no test framework set up.
