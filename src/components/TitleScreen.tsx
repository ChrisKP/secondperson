import { useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowRight,
  Download,
  FolderOpen,
  GitFork,
  Pencil,
  Play,
  Plus,
  Settings,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { ProviderQuickSwitcher } from './ProviderQuickSwitcher';
import type {
  GameState,
  GenreDefinition,
  ProviderPresetId,
  ProviderStore,
} from '../engine/types';

interface TitleScreenProps {
  genres: GenreDefinition[];
  campaigns: GameState[];
  providerStore: ProviderStore;
  isMockMode: boolean;
  highlightedGenreId: string | null;
  onStartGenre: (genre: GenreDefinition) => void;
  onResumeCampaign: (campaign: GameState) => void;
  onSwitchPreset: (presetId: ProviderPresetId) => void;
  onOpenSettings: () => void;
  onOpenSaves: () => void;
  onCreateGenre: () => void;
  onForkGenre: (genre: GenreDefinition) => void;
  onEditGenre: (genre: GenreDefinition) => void;
  onExportGenre: (genre: GenreDefinition) => void;
  onDeleteGenre: (id: string) => void;
  onImportGenreFile: (rawJson: string) => Promise<void>;
}

export function TitleScreen({
  genres,
  campaigns,
  providerStore,
  isMockMode,
  highlightedGenreId,
  onStartGenre,
  onResumeCampaign,
  onSwitchPreset,
  onOpenSettings,
  onOpenSaves,
  onCreateGenre,
  onForkGenre,
  onEditGenre,
  onExportGenre,
  onDeleteGenre,
  onImportGenreFile,
}: TitleScreenProps) {
  const importInputRef = useRef<HTMLInputElement>(null);
  const [importFeedback, setImportFeedback] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  const latestCampaign = campaigns[0] ?? null;
  const latestGenre = latestCampaign
    ? genres.find((g) => g.id === latestCampaign.genreId)
    : undefined;

  const handleImportChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      await onImportGenreFile(text);
      setImportFeedback({ kind: 'ok', text: `Imported genre from "${file.name}".` });
    } catch (err) {
      setImportFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to import genre JSON.',
      });
    }
  };

  return (
    <div className="font-ui min-h-screen bg-[#101214] text-zinc-100">
      {/* Subtle top navigation */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div className="flex items-center gap-2.5">
          <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]" />
          <span className="text-xs font-medium uppercase tracking-[0.22em] text-zinc-300">
            Second Person
          </span>
        </div>

        <div className="flex items-center gap-2">
          <ProviderQuickSwitcher
            store={providerStore}
            onSelectPreset={onSwitchPreset}
            onOpenSettings={onOpenSettings}
            variant="title"
          />

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center justify-center rounded-full border border-zinc-800 bg-zinc-900/90 p-1.5 text-zinc-400 transition hover:border-zinc-600 hover:text-white"
            title="Configure Providers"
            aria-label="Configure Providers"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onOpenSaves}
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-900/90 px-3.5 py-1.5 text-xs text-zinc-300 transition hover:border-zinc-600 hover:text-white"
          >
            <FolderOpen className="h-3.5 w-3.5 text-zinc-400" />
            <span>Saves</span>
            {campaigns.length > 0 && (
              <span className="rounded-full bg-zinc-800 px-1.5 text-[10px] text-zinc-300">
                {campaigns.length}
              </span>
            )}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-20 pt-8 sm:pt-14">
        {/* Hero */}
        <section className="mb-14 max-w-2xl">
          <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-6xl">
            Every story reshapes the glass it lives in.
          </h1>
          <p className="mt-5 text-base leading-relaxed text-zinc-400 sm:text-lg">
            A client-side, LLM-powered text adventure where code owns the dice and
            state, and each genre transforms the entire interface.
          </p>
          {isMockMode && (
            <div className="mt-5 inline-flex items-center gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-200/90">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>
                Mock Mode is active for instant play. Connect LM Studio, Ollama,
                OpenRouter, or Gemini anytime in Settings.
              </span>
            </div>
          )}
        </section>

        {/* Continue strip */}
        {latestCampaign && (
          <section className="mb-10">
            <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 sm:flex-row sm:items-center sm:px-5">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500">
                  Continue Recent Run
                </p>
                <p className="mt-0.5 text-sm font-medium text-zinc-100">
                  {latestCampaign.title}
                  <span className="ml-2 text-xs font-normal text-zinc-400">
                    · {latestGenre?.title ?? `${latestCampaign.genreId} (removed)`} · Turn{' '}
                    {latestCampaign.turn}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => onResumeCampaign(latestCampaign)}
                className="inline-flex items-center gap-2 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-white"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                Resume
              </button>
            </div>
          </section>
        )}

        {/* Genre Selection Grid */}
        <section>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xs font-medium uppercase tracking-[0.22em] text-zinc-500">
              Choose a Genre
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300 transition hover:border-zinc-600 hover:text-white"
              >
                <Upload className="h-3.5 w-3.5" />
                Import Genre (.json)
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                onChange={(e) => void handleImportChange(e)}
                className="hidden"
              />
            </div>
          </div>

          {importFeedback && (
            <div
              className={`mb-5 rounded-lg border px-3.5 py-2 text-xs ${
                importFeedback.kind === 'ok'
                  ? 'border-emerald-500/35 bg-emerald-950/30 text-emerald-200'
                  : 'border-red-500/35 bg-red-950/30 text-red-200'
              }`}
            >
              {importFeedback.text}
            </div>
          )}

          <div className="grid gap-6 md:grid-cols-3">
            {genres.map((genre) => {
              const t = genre.previewTheme;
              const isHighlighted = genre.id === highlightedGenreId;
              return (
                <div
                  key={genre.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onStartGenre(genre)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onStartGenre(genre);
                    }
                  }}
                  className={`group flex cursor-pointer flex-col overflow-hidden rounded-xl border text-left transition duration-300 hover:-translate-y-1 hover:shadow-2xl ${
                    isHighlighted ? 'ring-2 ring-emerald-400 ring-offset-2 ring-offset-[#101214]' : ''
                  }`}
                  style={{
                    backgroundColor: t.bg,
                    borderColor: t.border,
                    color: t.fg,
                  }}
                >
                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      <div className="mb-5 flex items-center justify-between gap-2">
                        <span
                          className={`${t.fontClass} rounded px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.18em]`}
                          style={{
                            border: `1px solid ${t.border}`,
                            color: t.accent,
                          }}
                        >
                          {t.badge}
                        </span>
                        <span className="truncate text-[11px]" style={{ color: t.muted }}>
                          {genre.subtitle}
                        </span>
                      </div>

                      <h3 className={`${t.fontClass} text-2xl font-medium tracking-tight`}>
                        {genre.title}
                      </h3>

                      <p
                        className="mt-2.5 text-sm leading-relaxed"
                        style={{ color: t.muted }}
                      >
                        {genre.tagline}
                      </p>

                      <div
                        className={`${t.fontClass} mt-6 truncate rounded px-3 py-2 text-[11px]`}
                        style={{
                          border: `1px dashed ${t.border}`,
                          color: t.fg,
                          opacity: 0.85,
                        }}
                      >
                        {t.sampleLine}
                      </div>
                    </div>

                    <div
                      className="mt-6 flex items-center justify-between border-t pt-4"
                      style={{ borderColor: t.border }}
                    >
                      <div className="flex items-center gap-1.5">
                        {genre.isCustom ? (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onEditGenre(genre);
                              }}
                              className="rounded border px-2 py-1 text-[10px] uppercase tracking-wider opacity-80 hover:opacity-100"
                              style={{ borderColor: t.border }}
                              title="Edit Genre"
                            >
                              <Pencil className="inline h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onExportGenre(genre);
                              }}
                              className="rounded border px-2 py-1 text-[10px] uppercase tracking-wider opacity-80 hover:opacity-100"
                              style={{ borderColor: t.border }}
                              title="Export Genre (.json)"
                            >
                              <Download className="inline h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteGenre(genre.id);
                              }}
                              className="rounded border px-2 py-1 text-[10px] uppercase tracking-wider opacity-80 hover:opacity-100"
                              style={{ borderColor: t.border }}
                              title="Delete Genre"
                            >
                              <Trash2 className="inline h-3 w-3" />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onForkGenre(genre);
                            }}
                            className="inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] uppercase tracking-wider opacity-80 transition hover:opacity-100"
                            style={{ borderColor: t.border }}
                            title="Fork into Custom Genre"
                          >
                            <GitFork className="h-3 w-3" />
                            Fork
                          </button>
                        )}
                      </div>

                      <div className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.16em]">
                        <span>Play</span>
                        <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* + Create Custom Genre Card */}
            <button
              type="button"
              onClick={onCreateGenre}
              className="group flex min-h-[260px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-zinc-700 bg-zinc-900/30 p-6 text-center transition hover:-translate-y-1 hover:border-emerald-400/70 hover:bg-zinc-900/60"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-zinc-700 bg-zinc-900 text-zinc-300 transition group-hover:border-emerald-400/60 group-hover:text-emerald-300">
                <Plus className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold text-zinc-100">
                  Create Custom Genre
                </p>
                <p className="mt-1 text-xs text-zinc-500">
                  Define stats, shell preset, prompt & opening scene
                </p>
              </div>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
