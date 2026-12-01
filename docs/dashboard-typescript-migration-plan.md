# Dashboard TypeScript migration plan

Status: proposed for review. No migration has been implemented.

Scope: `dashboard/`, including its React UI, Vite configuration, local server plugins, tests, and verification scripts. This document lives in the repository's `/docs` directory.

## Recommendation

Migrate gradually to strict TypeScript while keeping the current folder layout. The dashboard already separates components, hooks, utilities, and server code. A feature-folder rewrite would add import changes without being necessary for TypeScript.

Use `.tsx` for files containing JSX and `.ts` for other application code. Keep HTML, Markdown, JSON, and generated build assets in their existing formats. Add small, domain-specific type files and shared API contracts where needed.

Preserve the current UI, API routes, stored browser data, file formats, and remote-operation behavior. Migrating `vps-hub/`, `vps-agent/`, `vps-protocol/`, scrapers, or Python utilities is outside this scope. A small root-level test adjustment is necessary because it imports dashboard code directly.

## What exists today

The inventory below comes from the current checkout, excluding dependencies and build output.

| Area                         | Current state                                                            | Migration implication                                                                                         |
| ---------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| `dashboard/src/`             | 61 `.jsx`, 39 `.js`, and one `.ts` file; includes six test files         | Most UI code needs conversion; `theme.ts` already exists but there is no dashboard TypeScript configuration   |
| `dashboard/server/`          | 15 `.js` files, including seven tests                                    | This is also a backend migration, covering filesystem access, SSH, HTTP middleware, and SSE                   |
| `dashboard/scripts/`         | Two `.mjs` browser verification scripts                                  | Both explicitly reference `vite.config.js`                                                                    |
| `dashboard/vite.config.js`   | Registers React and five local server plugins                            | Must continue working for both development and preview                                                        |
| `dashboard/package.json`     | React 19, MUI 7, MUI X Data Grid 8, Vite 6; build uses only `vite build` | Add an explicit type-check step; successful bundling alone is not the acceptance gate                         |
| Root `package.json`          | CommonJS; already declares TypeScript and Node types                     | Dashboard remains its own ESM package and should declare its own required development dependencies            |
| Local runtime                | Node `v22.17.1`                                                          | Use an explicit TypeScript runner for tests/scripts rather than depending on implicit Node TypeScript support |
| `test/walmart.test.js`       | Dynamically imports `dashboard/src/lib/output.js`                        | Update this import and its test runner when that module becomes TypeScript                                    |
| `dashboard/docs/refactor.md` | Contains only a short migration request                                  | Keep it and add a pointer to this plan during implementation                                                  |

## Proposed folder structure

Existing feature directories stay where they are. The table describes the intended final structure; filenames listed together remain separate files.

| Path                                                                    | Final contents or purpose                                                                  | Change                                                           |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------- |
| `docs/dashboard-typescript-migration-plan.md`                           | This review document                                                                       | New                                                              |
| `dashboard/package.json`, `dashboard/package-lock.json`                 | Type-check scripts, explicit type dependencies, TS runner                                  | Update                                                           |
| `dashboard/tsconfig.base.json`                                          | Shared strict compiler settings                                                            | New                                                              |
| `dashboard/tsconfig.json`                                               | Browser application configuration                                                          | New                                                              |
| `dashboard/tsconfig.node.json`                                          | Vite, server, and script configuration                                                     | New                                                              |
| `dashboard/tsconfig.test.json`                                          | Test configuration                                                                         | New                                                              |
| `dashboard/vite.config.ts`                                              | Existing plugin registration                                                               | Rename and type                                                  |
| `dashboard/index.html`                                                  | Entry points to `/src/main.tsx`                                                            | Update                                                           |
| `dashboard/src/main.tsx`, `dashboard/src/App.tsx`                       | Existing application entry and workspace shell                                             | Rename and type                                                  |
| `dashboard/src/DashboardDataGrid.tsx`                                   | Typed generic Data Grid wrapper                                                            | Rename and type                                                  |
| `dashboard/src/ManualSearch.tsx`, `dashboard/src/ProjectFileDialog.tsx` | Existing top-level screens/dialogs                                                         | Rename and type                                                  |
| `dashboard/src/theme.ts`                                                | Existing theme and MUI augmentations                                                       | Type-check and fix if needed                                     |
| `dashboard/src/vite-env.d.ts`                                           | Vite client references and `VITE_VPS_HUB_URL` typing                                       | New                                                              |
| `dashboard/src/components/common/`                                      | Existing shared UI components as `.tsx`                                                    | Preserve directory                                               |
| `dashboard/src/components/layout/`                                      | Existing navigation components as `.tsx`                                                   | Preserve directory                                               |
| `dashboard/src/components/explorer/`                                    | Existing output UI and JSX column factories as `.tsx`                                      | Preserve directory                                               |
| `dashboard/src/components/manual-search/`                               | Existing search UI as `.tsx`; `styles.ts`                                                  | Preserve directory                                               |
| `dashboard/src/components/vps-hub/`                                     | Existing hub UI and JSX column factories as `.tsx`                                         | Preserve directory                                               |
| `dashboard/src/components/vps-legacy/`                                  | Existing SSH-based UI and JSX column factories as `.tsx`                                   | Preserve directory                                               |
| `dashboard/src/hooks/`                                                  | Existing hook modules as `.ts`                                                             | Preserve directory                                               |
| `dashboard/src/lib/`                                                    | Existing parsers, storage, styles, sorting, and hooks as `.ts`; colocated `.test.ts` files | Preserve directory, including `useVpsHub` and `useVpsWorkspace`  |
| `dashboard/src/utils/`                                                  | Existing record normalization and API helpers as `.ts`                                     | Preserve directory                                               |
| `dashboard/src/utils/test/`                                             | Existing utility tests as `.test.ts`                                                       | Preserve test location                                           |
| `dashboard/src/constants/`                                              | Existing constant modules as `.ts`                                                         | Preserve directory                                               |
| `dashboard/src/demo.ts`                                                 | Existing synthetic data                                                                    | Rename and type                                                  |
| `dashboard/src/types/`                                                  | UI/domain types: `output.ts`, `manualSearch.ts`, `workspace.ts`                            | New                                                              |
| `dashboard/shared/`                                                     | Browser-safe contracts: `projectFiles.ts`, `manualSearch.ts`, `vpsLegacy.ts`, `vpsHub.ts`  | New                                                              |
| `dashboard/server/`                                                     | Existing backend modules and tests as `.ts` / `.test.ts`; private `types.ts` where useful  | Preserve directory                                               |
| `dashboard/scripts/`                                                    | `verify-grid-theme.ts`, `verify-vps-workspace.ts`                                          | Rename and type                                                  |
| `dashboard/design/`                                                     | Existing `theme.ts` and `design.html` reference assets                                     | Preserve; reference TS checked separately from the runtime theme |
| `dashboard/docs/`, `dashboard/README.md`                                | Existing docs plus updated commands and migration link                                     | Update documentation                                             |
| `dashboard/dist/`                                                       | Generated static assets                                                                    | Regenerate through build; do not hand-convert                    |

There is no proposed move into `features/`, no routing replacement, and no new standalone API server. Types used by one component stay near that component. Add a shared type file only when multiple consumers need the same contract.

## Type boundaries

| Boundary                        | Planned types and handling                                                                                                                                                                                                         |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Output files                    | Parse external data as `unknown`, then narrow into supported records. Separate raw scraper records, normalized book/offer rows, and arbitrary table records. Preserve additional source fields and existing malformed-file errors. |
| Parsed file result              | Discriminated union for book data versus generic tables; preserve dynamic CSV/TSV columns and text inputs. Do not pretend every imported file has one rigid book schema.                                                           |
| React state                     | Explicit nullable selections, typed arrays/maps, input and DOM refs, event handlers, callbacks, and hook return values. Preserve current state transitions.                                                                        |
| Data grids                      | Generic `DashboardDataGrid` props and concrete `GridColDef<Row>` column factories. Retain row types through selection, inspection, formatting, and export callbacks.                                                               |
| MUI theme/styles                | Keep the existing `mono` typography and Data Grid palette augmentations compatible with installed MUI declarations. Type reusable style values without weakening component props.                                                  |
| Project files/manual search API | Share request/response shapes between the local server and UI. Keep optional data optional and preserve existing error/status behavior.                                                                                            |
| Legacy VPS                      | Separate public server summaries, job/status/process data, log events, mutation requests, and private SSH credentials. Private credentials stay in server-only types.                                                              |
| Hub HTTP/WebSocket              | Model message envelopes and payloads by event name, including fleet, telemetry, command output, and logs. Derive shapes from existing hub/protocol producers; preserve field names, protocol version, and partial updates.         |
| Server middleware               | Use Vite/Connect and Node request/response types; type plugin hooks, dependency-injection interfaces, SSH streams, queues, connection states, and service lifecycle.                                                               |
| Storage and errors              | Type IndexedDB results and stored recent-item data; narrow caught errors and retain the hub error fields `status`, `code`, and `reasons`. Keep storage keys and serialized formats stable.                                         |

Shared modules must contain no Node-only imports or credentials. Runtime helpers in `shared/` must also be safe for browser imports. Keep legacy VPS and hub contracts distinct rather than forcing different payloads into one server type.

Type annotations do not validate network or file data. Use focused guards at external boundaries and preserve existing fallback behavior. Add no blanket `as SomeResponse` casts. Unknown or malformed live messages should be ignored or reported without breaking valid updates. Do not introduce a new schema library solely for this migration.

## Compiler and tooling approach

- Add dashboard-local development dependencies: `typescript`, `@types/react`, `@types/react-dom`, `@types/node`, `@types/ssh2`, and `tsx`. Choose compatible versions after checking the installed lockfiles and actual Node runtime; do not upgrade React, MUI, or Vite as part of this work.
- Use a shared strict base with `strict`, `noEmit`, and `verbatimModuleSyntax`. Enable `noUncheckedIndexedAccess` from the start to expose assumptions in parsers, grids, and maps. Use `import type` for type-only imports.
- Browser config: JSX transform, DOM libraries, Vite client types, bundler module resolution, and application/shared files. Exclude tests, server code, build output, and design references.
- Node config: Node types, NodeNext module settings, and Vite/server/script/shared files. Include `design/theme.ts` explicitly so the existing reference TS file is checked too. Keep browser application files out except for unavoidable explicit dependencies.
- Test config: check all dashboard test files and their imported helpers with Node types and the DOM types needed by browser-facing utility code. Browser and server remain separately checked by their own configs.
- Temporarily allow JavaScript with `allowJs: true` and `checkJs: false`. Every renamed TS file must pass strict checking. This is a bridge: remaining JS is not claimed as type-checked. Remove this allowance when conversion is complete.
- Use explicit `.ts` extensions for relative imports executed by Node/`tsx`, with `allowImportingTsExtensions` in the no-emit configurations. Browser-only imports can retain their current extensionless style. Update every explicit `.js` import whose target is renamed, including tests.
- Keep development and preview on Vite's existing configuration-loading path. Verify that TS config loading includes the converted local plugins. Do not compile or deploy a new server artifact.

Proposed script behavior:

| Script           | Intended behavior                                                                                                                             |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `typecheck`      | Run `tsc --noEmit` against browser, Node, and test configs in sequence                                                                        |
| `build`          | Run `typecheck`, then `vite build`                                                                                                            |
| `test`           | Use `node --import tsx --test src/lib/*.test.* src/utils/test/*.test.* server/*.test.*` so mixed JS/TS tests stay discovered during migration |
| `verify:theme`   | Run `tsx scripts/verify-grid-theme.ts`                                                                                                        |
| `verify:vps`     | Run `tsx scripts/verify-vps-workspace.ts`                                                                                                     |
| `dev`, `preview` | Keep existing Vite behavior and loopback binding                                                                                              |

Keep root `dashboard`, `dashboard:build`, and `dashboard:test` entry points working. For the Walmart integration test, change its dynamic import to `output.ts`, declare `tsx` as a root development dependency, and update root `test:walmart` to `node --import tsx --test test/walmart.test.js`. Update the corresponding root lockfile. This does not convert any scraper code or change the root package's CommonJS mode.

Verify these commands in the setup phase before converting large groups. If a script needs a tooling adjustment for the installed compiler/runtime, resolve it there and keep the documented entry points consistent.

## Implementation phases

### 1. Record the baseline

- Capture current dashboard tests, production build, and existing browser verification results before renaming code. Record any existing failures separately.
- Check root Walmart tests and the existing relevant VPS fixture checks.
- Preserve unrelated working-tree edits; they are not part of the migration.

Exit condition: there is a reproducible baseline and an inventory of all imports/scripts that depend on renamed files.

### 2. Add the TypeScript toolchain

- Install the local type dependencies and runner; add the separate compiler configurations and `typecheck` script.
- Add `vite-env.d.ts`; check the existing runtime and reference theme files.
- Support mixed JS/TS test discovery. Convert Vite config and verification scripts together and fix both hard-coded config paths.
- Confirm dev startup, preview startup, test discovery, and a small TS test/helper work before proceeding. During this phase JavaScript is still intentionally outside strict checking.

Exit condition: mixed JS/TS code runs through the existing entry points and type-checking covers the converted files.

### 3. Convert data and shared contracts

- Define public API contracts and UI record types from current producers, consumers, and fixtures.
- Convert `output`, `dataFile`, `manualSearch`, constants, record utilities, sorting, recent-output persistence, and their tests.
- Update `demo.js` to a typed fixture and retain support for arbitrary source metadata.
- Update the root Walmart test import/runner in the same change as `output.ts`.

Exit condition: current file-format and normalization tests pass, including the Walmart integration check; saved recent outputs still load.

### 4. Convert output explorer and manual search UI

- Convert common components, grid wrapper, layout, file dialog, explorer, and manual-search components/hooks.
- Type props, hook return contracts, filters, dynamic columns, refs, and DOM handlers.
- Convert `App` and `main` and update `index.html` when the entry filename changes.

Exit condition: file browsing/upload/drop, inspection, recent outputs, search filters, stats, and blocked-domain flows preserve existing behavior. Theme verification passes.

### 5. Convert VPS hub and legacy workspace UI

- Convert `useVpsHub`, `useVpsWorkspace`, VPS hooks, hub components, legacy components, and column factories.
- Type API errors, WebSocket/SSE events, log subscriptions, reconnect timers, partial updates, command forms, and browser/file payloads.
- Use fixtures to cover the hub path: the existing theme/workspace scripts primarily cover legacy VPS and output grids, so they are not sufficient hub regression coverage.

Exit condition: mocked hub authentication, fleet updates, command output, file browsing, and log subscriptions work; legacy workspace verification passes with its existing operation restrictions.

### 6. Convert local server plugins

- Convert project-file, blocked-domain, manual-search VPS, VPS status/manager, sanitization, connection-pool, and live-service modules together with their tests.
- Type injected dependencies explicitly. Use properly typed request/response fakes or a local HTTP fixture rather than disabling strict checks for tests.
- Preserve filesystem containment checks, origins, limits, secret filtering, SSH host verification, mutation serialization, and stream cleanup.
- Keep Python programs and remote command strings behaviorally unchanged. Keep repository-root resolution based on the same `vite.config` location.

Exit condition: server fixtures pass and local APIs work in both development and preview. A static `dist/` build still requires a server for these APIs, as it does today.

### 7. Finish and document

- Remove transitional JavaScript allowance; confirm all executable JS/JSX/MJS under the dashboard has been migrated. JSON/HTML/Markdown and generated assets remain.
- Make `build` require all type-check configurations. Confirm all 13 existing dashboard test files are still discovered; add focused coverage only for boundary handling introduced by the migration.
- Update README commands and link the existing refactor note to this plan.
- Review the final diff for unexpected changes to API payloads, UI behavior, browser storage, and remote execution.

Exit condition: the acceptance checks below pass, with any unrelated baseline failures explicitly documented.

## Acceptance checks

Run from the repository root unless noted:

```sh
npm --prefix dashboard run typecheck
npm run dashboard:test
npm run dashboard:build
npm run test:walmart
npm --prefix dashboard run verify:theme
npm --prefix dashboard run verify:vps
python3 -B test/vps-manager.test.py
node --test test/job-events.test.js test/shared-browser.test.js
```

Also verify:

- Vite dev and preview startup, application entry loading, and local API availability with temporary filesystem fixtures.
- Mocked hub authentication, reconnect/subscription cleanup, fleet/telemetry updates, command status/output, and hub file-browser behavior.
- Existing browser-storage entries reopen without resetting history or preferences.
- Malformed imports retain the previous good file and existing user-facing diagnostics; partial or malformed live data does not crash the UI.
- Mobile navigation and dialogs, all existing grid styling checks, and no new browser console errors.
- Type-check coverage includes UI, backend, config, scripts, shared contracts, tests, and both existing theme files.

Automated checks use fixtures/mocked transports and must not start, stop, resume, sync, or retry production scraper jobs. No live remote run is required to accept this migration.

## Review decisions

The proposed defaults are:

1. Convert the entire dashboard, including its local backend and tests.
2. Preserve the existing component/hook/lib directory layout; add only compiler files and focused type/contract modules.
3. Use strict TypeScript with a temporary mixed-language period and explicit TS test tooling.
4. Preserve current runtime behavior and external interfaces; treat unrelated refactoring or dependency upgrades as separate work.

Implement in small, reviewable phases after the plan is approved. Each phase should be independently verifiable and revertible, with file renames, imports, and affected script updates kept together.
