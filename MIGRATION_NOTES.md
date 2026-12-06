# Migration notes: legacy jQuery/Grunt → Angular 22

## Starting point (`gh-pages` @ d3240b6)

- **Not an Angular app.** One hand-written `index.html` with inline `onclick` handlers,
  `assets/js/functions.js` (~380 LOC), and ~40 vendored libraries in `assets/js/libs`
  (jQuery 1.11/2.1, CryptoJS 3.1.2, moment, he, js-yaml, vkbeautify, bCrypt, scrypt (emscripten), cronstrue, Ace editor).
- Build: Grunt (concat + uglify + replace) → `assets/js/dist/main.min.js`, committed to the branch.
- Tests: QUnit 1.20 (`assets/js/test.js`, ~40 tests) run via grunt-contrib-qunit.
- No package lock, `"latest"` version ranges, `build.sh` downloads libs over plain HTTP.

Because no Angular version existed, an incremental `ng update` path (vN → vN+1) does not apply.
The migration is a **rewrite onto the current Angular major (22.x)**, done in reviewable, stacked steps.

## Layout decision

The Angular workspace lives in `app/` so that source and the deployed static site on
`gh-pages` (repo root) never collide. Deployment copies `app/dist/transcoderng/browser/*` to the root.

## Steps

| # | Branch | Content |
|---|--------|---------|
| 1 | `modernize/01-angular-scaffold` | Angular 22 workspace (`ng new --strict`), application builder (`@angular/build:application`), Vitest unit-test builder, angular-eslint. Zoneless + standalone by default. |
| 2 | `modernize/02-transcoder-lib` | Port `functions.js` to typed, pure TS functions backed by maintained npm packages; port QUnit suite to Vitest. |
| 3 | `modernize/03-ui` | Standalone components, signals, `@if`/`@for`, `inject()`, typed reactive forms; replace jQuery/Ace. |
| 4 | `modernize/04-gh-pages-deploy` | Production config, `--base-href /transcoderng/`, `.nojekyll`, `404.html` SPA fallback, deploy script. |
| 5 | `modernize/05-editor-undo-redo` | Undo/redo in the editor (buttons + keyboard shortcuts). |

### Step 1 – scaffold
- Angular CLI 22.2.7, TypeScript 6.0, strict mode (`strict`, `strictTemplates`, `noImplicitOverride`, …).
- Builders: `application` (esbuild), `dev-server`, `unit-test` (Vitest + jsdom), `angular-eslint`.
- Removed template boilerplate (`favicon.ico`, `.vscode/`, placeholder page, unused `@angular/router`).
- `strict` + `strictTemplates` set explicitly; extended diagnostics are errors; root component uses `OnPush`.
- `package-lock.json` is git-ignored: branches are pushed through the GitHub API (no git credentials in the build env), and the 300 KB lockfile was impractical to send that way. Run `npm install` to generate it.
- Results: `ng build` ✅ · `ng lint` ✅ · `ng test` ✅ (2/2).
- Requires Node ≥ 22.22.3 / 24.15 (CI/dev used Node 24.22.3).

### Step 2 – transcoder library (`app/src/app/transcoder/transcoders.ts`)
- All of `functions.js` is now typed, side-effect-free functions (no jQuery, no `alert`, no globals); errors are thrown and handled by the UI.
- Vendored libraries replaced by npm packages:

  | Legacy (vendored) | Replacement |
  |---|---|
  | CryptoJS 3.1.2 rollups | `crypto-js` 4.2 |
  | custom `enc-base32.js` | built-in RFC 4648 Base32 (UTF-8) |
  | `unescape/escape` UTF-8 hacks | `TextEncoder` / `TextDecoder` |
  | moment.js | native `Date` (UTC, same `+00:00` output format) |
  | `guid()` (Math.random) | `crypto.randomUUID()` |
  | vkbeautify | `xml-formatter` |
  | js-yaml (old, `safeLoad`) | `js-yaml` 5 (`load`/`dump`) |
  | he | `he` 2 |
  | bCrypt.js | `bcryptjs` 3 (Promise API) |
  | emscripten scrypt | `scrypt-js` 3 (pure JS, async) |
  | cronstrue (vendored) | `cronstrue` 3 |
- **Behaviour changes**
  - `propertiesToYaml` was an unfinished TODO (it returned `[object Object]`); it is now fully implemented, including arrays from numeric keys.
  - `UUID` now uses a CSPRNG.
  - scrypt/bcrypt check results are returned as booleans, not shown in `alert()`.
- **Tests**: the QUnit suite was moved to Vitest (`transcoders.spec.ts`), keeping **every expected hash/encoding value** from `assets/js/test.js`. Added tests for HTML entities, cron, bcrypt/scrypt verification, and the YAML↔properties round trip. The legacy `propertiesToYaml` QUnit test expected mixed quoting from the unfinished code, so it was rewritten.
- Results: `ng build` ✅ · `ng lint` ✅ · `ng test` ✅ (40/40).

### Step 3 – Angular UI
- **Standalone components** (no NgModules): `App`, `ActionGroup`, `Editor`, all `OnPush`, running zoneless (the Angular 22 default).
- **Signals**: app state (`value`, `busy`, `status`) uses `signal()`. Components use `input()`, `input.required()`, `output()`, `model()` (two-way `[(value)]`) and `viewChild.required()`.
- **Built-in control flow**: `@for` (with `track`), `@if … as`, `@switch`, `@let`. No `*ngIf`/`*ngFor`.
- **`inject()`**: `createOptionsForm()` uses `inject(NonNullableFormBuilder)`. No constructor injection.
- **Typed reactive forms**: `OptionsForm` is `FormGroup<{ [K in keyof ActionParams]: FormControl<ActionParams[K]> }>`. `getRawValue()` is fully typed. Validators cover bcrypt rounds (4–31), scrypt N (power of two), r/p/key length.
- **Declarative action catalogue** (`transcoder/actions.ts`) replaces about 60 inline `onclick` handlers. The button `id`s match the legacy ones.
- jQuery and the Ace editor (~10k LOC of vendored JS) are replaced by a `<textarea>`. **Legacy selection behaviour is kept**: an action transforms the selection if there is one, otherwise the whole text.
- `alert()` dialogs are replaced by an inline `role="status"` message.
- crypto-js is imported per algorithm, which brings the initial bundle down to 450 kB raw / 123 kB gzip. CommonJS-only packages (`crypto-js`, `cronstrue`, `scrypt-js`) are listed in `allowedCommonJsDependencies`.
- Accessibility: every option has a `<label for>`, buttons are real `<button>`s (the legacy app used `<a href="#">`), and the angular-eslint template accessibility rules are on.
- **Dropped**: Ace syntax highlighting, and the 6 HTML-entity *decode* variants. `he.decode` ignores encode-style options, so the variants all produced identical output; there is now one *decode* button.
- Results: `ng build` ✅ (no warnings) · `ng lint` ✅ · `ng test` ✅ (46/46: 38 library + 8 component tests).

### Step 4 – GitHub Pages build & deploy
- `npm run build:gh-pages` runs `ng build --configuration production --base-href /transcoderng/`, then `scripts/prepare-gh-pages.mjs`, which adds:
  - `.nojekyll`, so GitHub Pages serves files as-is without Jekyll processing.
  - `404.html`, a copy of `index.html` that acts as the SPA fallback for unknown paths.
- `npm run deploy:gh-pages [-- --push]` (`scripts/deploy-gh-pages.sh`) runs lint, tests and the build, checks out `gh-pages` in a temporary worktree, and replaces the root with the build output. It keeps `app/`, `MIGRATION_NOTES.md`, `LICENSE`, `README.md` and `.gitignore`, then commits (and pushes with `--push`).
- The legacy Grunt site (`assets/`, `Gruntfile.js`, `build.sh`, root `package.json`, `qunit.html`, old `index.html`) is removed by the deploy, not by this PR. That way the live site keeps working until the new build actually replaces it.
- Smoke test: serving the output under `/transcoderng/` returns 200 for `index.html`, the hashed JS/CSS, `404.html` and `.nojekyll`.
- Results: `ng build` ✅ · `ng lint` ✅ · `ng test` ✅ (46/46).

### Step 5 – editor undo / redo
- The legacy Ace editor had undo built in. The plain `<textarea>` from step 3 lost it, because the browser's native undo stack breaks as soon as a transform sets the value from code.
- `UndoHistory` (`editor/undo-history.ts`) is a small, framework-free, linear history of `{ value, selectionStart, selectionEnd }` snapshots, capped at 200 entries.
  - Every transform action is its own undo step. Actions that don't change anything add no step.
  - Typing is grouped into bursts. A burst ends after a 1 s pause, Enter, arrow/Home/End, blur, an action, or undo/redo. One undo removes a whole word or phrase, not a single character.
  - Any new change clears the redo stack.
- `Editor` UI: **Undo** / **Redo** toolbar buttons, disabled via signals when there's nothing to undo or redo. Shortcuts: **Ctrl+Z**, **Ctrl+Y** / **Ctrl+Shift+Z** (on macOS **⌘Z** / **⇧⌘Z**), exposed through `aria-keyshortcuts`. The native undo is always blocked (`preventDefault`), so the two stacks can never diverge.
- Undo/redo restores the **selection** as well as the text, and the caret is placed after render with `afterNextRender`. This also fixes the step-3 re-selection after a selection-only transform, which used `queueMicrotask` and could run before the zoneless render.
- Tests: 9 `UndoHistory` unit tests and 9 `Editor` component tests (buttons, selection restore, typing bursts with fake timers, interleaving with actions, redo invalidation, no-op changes, shortcuts and `preventDefault`). Mutation check: disabling grouping fails 4 tests, and removing `preventDefault` fails 1.
- Results: `ng build` ✅ (453.9 kB raw / 123.5 kB gzip) · `ng lint` ✅ · `ng test` ✅ (64/64).
