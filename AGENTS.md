# Repository Guidelines

## Project Structure & Module Organization
`src/` contains the plugin UI and runtime code. Use `src/components/` for UI pieces, `src/core/` for Mermaid, Monaco, storage, and theme logic, `src/utils/` for helpers, `src/types/` for shared types, and `src/styles/` for CSS. `src/preload.js` is copied into the packaged plugin and should stay compatible with the ZTools preload environment. Build output goes to `dist/`, packaging and validation helpers live in `scripts/`, static assets such as the logo live in `assets/`, and validation artifacts are written to `reports/`.

## Official Docs & Platform Constraints
Plugin development must follow the ZTools getting started guide: https://ztoolscenter.github.io/ZTools-doc/getting-started.html. Treat this project as a ZTools plugin application, which combines a Web frontend with Node.js native capabilities and ZTools APIs. Keep the project compatible with ZTools local plugin loading and packaged ZIP installation. Development assumes ZTools is installed locally and Node.js 16+ is available. Before changing plugin metadata, preload behavior, or platform integration, review the official docs linked from that page for directory structure, `plugin.json`, `preload.js`, and plugin APIs.

## Build, Test, and Development Commands
Use `pnpm install` to install dependencies. `pnpm dev` starts the Vite dev server for UI work. `pnpm build` runs TypeScript compilation, Vite build, package preparation, and package validation. `pnpm typecheck`, `pnpm lint`, and `pnpm format` cover the core quality checks. `pnpm validate:package` re-checks `plugin.json` paths and packaged files. For the full local release flow, use `just build`, `just package`, or simply `just`.

## Coding Style & Naming Conventions
This project uses TypeScript, ESLint, and Prettier. Prettier enforces 2-space indentation, semicolons, single quotes, trailing commas where valid in ES5, and a 100-character line width. Prefer `const`, avoid `var`, and keep unused parameters prefixed with `_` when needed. Use kebab-case filenames such as `mermaid-engine.ts`, and keep exported types centralized in `src/types/index.ts` when they are shared across modules.

## Testing Guidelines
There is no automated test suite yet. Until one is added, treat `pnpm typecheck`, `pnpm lint`, `pnpm build`, and `pnpm validate:package` as required pre-merge checks. For UI or packaging changes, verify the plugin in ZTools local development mode and confirm the generated ZIP installs cleanly.

## Commit & Pull Request Guidelines
The repository currently has no commit history, so use Conventional Commit style going forward, for example `feat: add svg export action` or `fix: validate packaged plugin paths`. Keep commits focused and easy to review. PRs should include a concise summary, linked issue if applicable, validation commands run, and screenshots or GIFs for visible editor or preview changes.

## Packaging Notes
Do not hand-edit `dist/`. Source changes belong in `src/`, `assets/`, `scripts/`, or root config files. If you change plugin metadata or preload behavior, confirm both the root `plugin.json` and generated `dist/plugin.json` remain valid.
