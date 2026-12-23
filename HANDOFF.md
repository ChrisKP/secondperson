# Project Handoff
*Last updated: 2026-12-23*

## Current State
- **Second Person** is built as a 100% static client-side SPA (Vite, React 19, TypeScript, Tailwind CSS v4, `lucide-react`, `idb`) with relative `./assets/` paths (`base: './'`) ready for GitHub Pages or Cloudflare Pages.
- Verification passes cleanly: `npx.cmd tsc --noEmit` (0 errors) and `npm.cmd run build` succeeded (`dist/` built).
- The workspace (`d:\antigravity\secondperson`) is **not yet a git repository** (`git init` has not been run).

## Recent Changes
- **Core engine (`src/engine/`):**
  - `types.ts`: Unified `GameState` (`summarizedUpToTurn`), `TurnRecord`, `ShellPreset`, `StatDisplayMode`, `GameOverTrigger`, `CustomGenreConfig`, and `StatDefinition`.
  - `dice.ts`: External d20 resolver (`crypto.getRandomValues` fallback `Math.random`), custom-action risk inference, `createInitialGameState`, and clamped `applyStateDelta` with dynamic `gameOverAt` (`'min'` / `'max'`) checks.
  - `prompt.ts`: `SHARED_ENGINE_CONTRACT` appended at the end of the system prompt; sliding window (`RECENT_TURNS_TO_KEEP = 6`, `SUMMARIZE_BATCH_SIZE = 4`) and plain-text 5-heading `STORY_LEDGER_SYSTEM_PROMPT`.
  - `parser.ts`: Tolerant JSON extraction/repair (strips `<think>` and markdown fences, fixes smart quotes/trailing commas/unescaped newlines) while preserving explicit `choices: []` as the game-over signal.
  - `provider.ts`: OpenAI-compatible `/chat/completions` client with 6 presets (Mock default, LM Studio, Ollama, OpenRouter, Gemini, Custom), Test Connection + CORS hints, one automatic retry on invalid JSON, `summarizeHistory` (`temperature: 0.2`, `maxTokens: 450`), and `draftGenreFromPremise`.
  - `storage.ts`: IndexedDB v2 (`campaigns`, `settings`, `customGenres`), backward-compatible save normalization, campaign JSON export/import, and `.secondperson.json` genre cartridge export/import with ID collision deduplication.
- **Parameterized diegetic shells (`src/shells/`):** `TerminalShell.tsx`, `CasefileShell.tsx`, and `ManuscriptShell.tsx` render `bar`, `inverted-bar`, `currency`, and `counter` dynamically with `--genre-accent` support. `ManuscriptShell` drives progressive `<60%` / `<30%` distortion and marginalia from any stat with `triggersGlitch: true`.
- **Built-in genres & registry (`src/genres/`):** `orbital-decay`, `dead-letter`, and `thin-veil` wired with production prompts, stats, and opening scenes; `src/genres/index.ts` exports `BUILTIN_GENRES`, `hydrateGenreDefinition`, and `useGenres()`.
- **Shared UI (`src/components/` & `src/App.tsx`):** `TitleScreen.tsx` (Create/Fork/Edit/Export/Delete/Import genre actions), `GenreBuilder.tsx` (6-section editor + Draft from Premise), `SettingsModal.tsx`, `SaveManager.tsx` (with collapsible Story Memory inspector + **Compress Memory Now**), `DiceRollToast.tsx`, and a **Custom Genre Missing** fallback view in `App.tsx`.

## Architectural Decisions & Gotchas
- **Windows PowerShell:** `npm.ps1` is blocked by execution policy; always use `npm.cmd` and `npx.cmd`.
- **`src/vite-env.d.ts`:** Required for `noUncheckedSideEffectImports` so `import './index.css'` type-checks.
- **Prompt ordering:** Keep `SHARED_ENGINE_CONTRACT` at the very end of the system prompt for 7B–14B local model JSON reliability.
- **Game-over contract:** Never replace an explicit `choices: []` array with fallback choices in `parser.ts`.
- **Non-blocking memory:** `App.tsx` runs `summarizeHistory` *after* rendering/saving each turn, tracks `inFlightSummaryRef` with a 5s race before the next turn, and merges only `storySummary` + `summarizedUpToTurn` onto the latest persisted campaign.
- **Delta clamping:** `applyStateDelta` caps single-turn relative stat changes to `±40` before clamping to `[min, max]`.

## Known Issues / Blockers
- Workspace has no git repository initialized yet.
- No automated browser E2E tests yet (verified via `tsc`, `vite build`, and bundled Node engine verification scripts).

## Next Steps
1. Initialize git (`git init`), add a `.gitignore` (`node_modules`, `dist`), and make the initial commit.
2. Smoke-test in a live browser (`npm.cmd run dev`) across Mock Mode and a local LM Studio / Ollama endpoint (verify CORS hints, Manuscript glitch states, Story Memory compression, and Genre Builder save/fork/export/import flows).
3. Deploy the static `dist/` bundle to GitHub Pages or Cloudflare Pages.
