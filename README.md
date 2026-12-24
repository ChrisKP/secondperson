# Second Person

Second Person is a pure client-side, LLM-powered text adventure where the entire interface transforms to match the genre you are playing. Every scene is backed by real game state, inventory, and external dice rolls computed in your browser rather than improvised in prose.

Play in your browser: `https://<your-username>.github.io/<your-repo>/`

## Why It Plays Like a Game (Not a Chatbot)

- **Diegetic UI Shells:** The layout, typography, and HUD shift per genre—a phosphor CRT terminal, a manila case file, a lucidity-reactive manuscript, or a rigged-for-red tactical C2 console—not just a color swap.
- **Code Owns the Rules:** Stats, inventory, flags, and d20 dice rolls run locally in TypeScript. The model narrates the fallout; it cannot quietly hand-wave failures into wins.
- **Rolling Story Ledger:** Older turns compress automatically in the background so 30-turn runs stay coherent even on 7B–14B local models.
- **Custom Genre Cartridges:** Build, fork, edit, and share your own genres as portable `.secondperson.json` files.

## Included Genres

- **Orbital Decay** *(Hard Sci-Fi Salvage · CRT Terminal)* — Stranded in an unpressurized cargo airlock aboard the *MV Kestrel* with a welded bulkhead, a drifting skiff, and an orbital decay clock ticking down.
- **Dead Letter** *(1940s Noir · Manila Case File)* — A soaked envelope slides under your office door at 2:14 AM containing a locker key, a pawn ticket dated tomorrow, and your dead brother's signature.
- **Thin Veil** *(Quiet Cosmic Horror · Lucidity-Reactive Manuscript)* — Three days inside the Alder Reach pumping house with a stalled tide line, a watch frozen at 11:42, and margin notes in your own handwriting.
- **Black Wake** *(North Atlantic Submarine Technothriller · Tactical C2 Console)* — Take the Conn of the *Virginia*-class *USS Halcyon (SSN-814)* in the GIUK Gap, tracking an unattributed quiet contact with passive acoustics, TMA, and strict Rules of Engagement.

## Getting Started (Connecting a Model)

### Zero-Setup Preview

**Mock Mode** works out of the box with no API key or local server. Pick a genre and start playing right away to explore the interface and game loop.

### Cloud APIs (BYOK)

Open the Settings modal and choose a preset:

- **OpenRouter** *(recommended)* — One API key for dozens of models.
- **Google Gemini** — Direct access via the OpenAI-compatible endpoint.

Your API key is stored only in your browser (`IndexedDB`) and sent directly from your machine to the provider you choose. There is no backend server.

### Local Models (Free & Private)

- **LM Studio:** Load a model, start the local server on port `1234`, and toggle **Enable CORS** in the Server tab.
- **Ollama:** Start Ollama with `OLLAMA_ORIGINS` allowing the hosted site and local dev origin:

  macOS / Linux:
  ```sh
  OLLAMA_ORIGINS="https://<your-username>.github.io,http://localhost:5173" ollama serve
  ```

  Windows PowerShell:
  ```powershell
  $env:OLLAMA_ORIGINS="https://<your-username>.github.io,http://localhost:5173"; ollama serve
  ```

## Saves & Privacy

Campaigns, settings, and custom genres live entirely in your browser's `IndexedDB`. Use the Save Manager to export or import campaigns as JSON, and share or back up custom genres as `.secondperson.json` cartridges.

## Local Development & Contributing

```sh
npm install
npm run dev
npm run build
```

*(On Windows PowerShell, use `npm.cmd` if script execution policy blocks `npm.ps1`.)*

To add a new built-in genre or shell:

- **`src/genres/`** — Each built-in genre lives in its own folder (`config.ts`, `prompt.ts`, `Shell.tsx`, `index.ts`) and is registered in `src/genres/index.ts`.
- **`src/shells/`** — Reusable diegetic shell presets (`TerminalShell.tsx`, `CasefileShell.tsx`, `ManuscriptShell.tsx`, `TacticalShell.tsx`) are registered in `src/shells/index.ts`.
