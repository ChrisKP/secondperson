# Second Person

100% static client-side interactive fiction SPA powered by an OpenAI-compatible LLM provider (plus a built-in Mock mode) and IndexedDB persistence. Configured with `base: './'` in `vite.config.ts` for static hosting (GitHub Pages / Cloudflare Pages); no server or container infra (`wrangler.toml`, `docker-compose.yml`, etc.) is used.

## Stack & Dependencies

- **Runtime:** React 19 (`react`, `react-dom`), TypeScript 5.7, Vite 6 (`@vitejs/plugin-react`), Tailwind CSS v4 (`tailwindcss`, `@tailwindcss/vite`)
- **UI & Storage:** `lucide-react` (icons), `idb` (IndexedDB v2 wrapper)
- **TypeScript:** `strict: true`, `noUnusedLocals`, `noUnusedParameters`, `noUncheckedSideEffectImports` (`tsconfig.app.json`)

## Commands

On Windows PowerShell, `npm.ps1` / `npx.ps1` may be blocked by execution policy—use `npm.cmd` and `npx.cmd`:

- `npm.cmd run dev` — start Vite dev server
- `npm.cmd run build` — type-check project references (`tsc -b`) and build static bundle into `dist/`
- `npm.cmd run preview` — preview the production `dist/` bundle
- `npx.cmd tsc --noEmit` — standalone TypeScript check

## Directory Structure

```text
.
├── index.html
├── package.json
├── tsconfig.json / tsconfig.app.json / tsconfig.node.json
├── vite.config.ts               # base: './', React + Tailwind v4 plugins
├── HANDOFF.md                   # Session handoff & current status notes
└── src/
    ├── main.tsx                 # React entry point
    ├── App.tsx                  # Campaign lifecycle, turn loop, memory summarization, fallback UI
    ├── index.css                # Tailwind v4 + theme/font definitions
    ├── vite-env.d.ts            # Vite client types (required for noUncheckedSideEffectImports)
    ├── engine/
    │   ├── types.ts             # GameState, TurnEntry, StatDefinition, GenreDefinition, ProviderSettings
    │   ├── dice.ts              # External d20 roll, risk inference, clamped applyStateDelta (±40/turn)
    │   ├── prompt.ts            # SHARED_ENGINE_CONTRACT, sliding window (6 recent / 4 batch), ledger prompt
    │   ├── parser.ts            # Tolerant JSON extraction/repair; preserves explicit choices: []
    │   ├── provider.ts          # OpenAI-compatible /chat/completions client (6 presets), retry, summarizer, genre drafter
    │   └── storage.ts           # IndexedDB v2 (campaigns, settings, customGenres) + JSON import/export
    ├── shells/
    │   ├── index.ts             # Preset-to-shell registry (terminal, casefile, manuscript)
    │   ├── TerminalShell.tsx    # CRT terminal UI
    │   ├── CasefileShell.tsx    # Noir dossier UI
    │   └── ManuscriptShell.tsx  # Folio UI with progressive glitch distortion (triggersGlitch stats)
    ├── genres/
    │   ├── index.ts             # BUILTIN_GENRES, hydrateGenreDefinition, useGenres() hook
    │   ├── orbital-decay/       # Built-in genre (config.ts, prompt.ts, Shell.tsx, index.ts)
    │   ├── dead-letter/         # Built-in genre (config.ts, prompt.ts, Shell.tsx, index.ts)
    │   └── thin-veil/           # Built-in genre (config.ts, prompt.ts, Shell.tsx, index.ts)
    └── components/
        ├── TitleScreen.tsx      # Genre picker + create/fork/edit/export/delete/import genre actions
        ├── GenreBuilder.tsx     # 6-section custom genre editor + AI "Draft from Premise"
        ├── SettingsModal.tsx    # Provider presets (Mock, LM Studio, Ollama, OpenRouter, Gemini, Custom)
        ├── SaveManager.tsx      # Campaign saves, JSON import/export, Story Memory inspector & manual compress
        └── DiceRollToast.tsx    # Diegetic d20 outcome toast
```

## Architecture & Invariants

- **External Dice & State Clamping (`src/engine/dice.ts`):** Actions roll d20 externally (`crypto.getRandomValues` with `Math.random` fallback) before calling the LLM. `applyStateDelta` caps single-turn relative stat deltas to `±40`, clamps to `[min, max]`, and checks `gameOverAt` (`'min'` | `'max'`).
- **Prompt & Parser Contract (`src/engine/prompt.ts`, `src/engine/parser.ts`):**
  - Always keep `SHARED_ENGINE_CONTRACT` at the **end** of the system prompt for small local model (7B–14B) JSON reliability.
  - Never replace an explicit `choices: []` array with fallback choices in `parser.ts`—empty `choices` is the narrative game-over signal.
- **Non-Blocking Rolling Memory (`src/App.tsx`, `src/engine/prompt.ts`, `src/engine/provider.ts`):**
  - Keeps the last 6 turns verbatim and compresses older turns in batches of 4 into a 5-heading plain-text ledger (`summarizeHistory`).
  - Runs asynchronously *after* rendering and saving each turn; `inFlightSummaryRef` races against a 5s timeout before the next turn and merges only `storySummary` + `summarizedUpToTurn` onto the latest persisted campaign.
- **Persistence & Cartridges (`src/engine/storage.ts`):** IndexedDB v2 stores `campaigns`, `settings`, and `customGenres`. Supports campaign JSON export/import and `.secondperson.json` genre cartridge export/import with ID deduplication.
- **Custom Genre Fallback (`src/App.tsx`):** If a loaded save references a deleted custom genre ID, `App.tsx` renders a recovery screen allowing save export or return to title.
