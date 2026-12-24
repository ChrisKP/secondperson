import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Download, FolderOpen, Home } from 'lucide-react';
import { GenreBuilder } from './components/GenreBuilder';
import { SaveManager } from './components/SaveManager';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import {
  applyStateDelta,
  createInitialGameState,
  inferCustomActionRisk,
  rollD20,
} from './engine/dice';
import { getTurnsToCompress } from './engine/prompt';
import {
  createDefaultProviderStore,
  generateTurn,
  getActiveProviderSettings,
  getProviderLabel,
  summarizeHistory,
} from './engine/provider';
import {
  playSfx,
  startAmbient,
  stopAmbient,
  updateAmbientIntensity,
} from './engine/sound';
import {
  deleteCampaign,
  exportCampaignToJson,
  exportGenreToJson,
  getActiveCampaignId,
  getCampaign,
  listCampaigns,
  loadProviderStore,
  parseImportedGenre,
  saveCampaign,
  saveProviderStore,
  setActiveCampaignId,
  slugifyGenreTitle,
  triggerJsonDownload,
} from './engine/storage';
import type {
  CustomGenreConfig,
  DiceRoll,
  GameState,
  GenreDefinition,
  ProviderPresetId,
  ProviderStore,
  RiskLevel,
  StatDefinition,
} from './engine/types';
import { useGenres } from './genres';

function isStatAtCritical(stat: StatDefinition, value: number): boolean {
  if (stat.criticalThreshold === undefined) return false;
  return stat.displayMode === 'inverted-bar'
    ? value >= stat.criticalThreshold
    : value <= stat.criticalThreshold;
}

function computeAmbientIntensity(
  campaign: GameState,
  genre: GenreDefinition
): number {
  if (campaign.isGameOver) return 2;

  let hasTense = false;
  for (const stat of genre.initialStats) {
    const val = campaign.stats[stat.key] ?? stat.initial;
    if (isStatAtCritical(stat, val)) return 2;

    const span = Math.max(1, stat.max - stat.min);
    const pct = ((val - stat.min) / span) * 100;

    if (stat.triggersGlitch && pct < 30) return 2;
    if (stat.triggersGlitch && pct < 60) hasTense = true;
    if (stat.displayMode === 'bar' && pct < 50) hasTense = true;
    if (stat.displayMode === 'inverted-bar' && pct >= 50) hasTense = true;
  }

  return hasTense ? 1 : 0;
}

interface PendingAction {
  actionText: string;
  risk: RiskLevel;
  source: 'choice' | 'custom';
  diceRoll: DiceRoll;
}

export default function App() {
  const {
    genres,
    genresLoaded,
    getGenreById,
    addOrUpdateCustomGenre,
    removeCustomGenre,
  } = useGenres();

  const [hydrated, setHydrated] = useState(false);
  const [campaigns, setCampaigns] = useState<GameState[]>([]);
  const [activeCampaign, setActiveCampaign] = useState<GameState | null>(null);
  const [providerStore, setProviderStore] = useState<ProviderStore>(() =>
    createDefaultProviderStore()
  );
  const settings = useMemo(
    () => getActiveProviderSettings(providerStore),
    [providerStore]
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [savesOpen, setSavesOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastRoll, setLastRoll] = useState<DiceRoll | null>(null);

  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderMode, setBuilderMode] = useState<'create' | 'edit' | 'fork'>('create');
  const [builderInitial, setBuilderInitial] = useState<CustomGenreConfig | null>(null);
  const [highlightedGenreId, setHighlightedGenreId] = useState<string | null>(null);

  const pendingActionRef = useRef<PendingAction | null>(null);
  const activeCampaignRef = useRef<GameState | null>(null);
  const inFlightSummaryRef = useRef<Promise<void> | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const existingGenreIds = useMemo(
    () => new Set(genres.map((g) => g.id)),
    [genres]
  );

  useEffect(() => {
    activeCampaignRef.current = activeCampaign;
  }, [activeCampaign]);

  const refreshCampaigns = useCallback(async () => {
    const all = await listCampaigns();
    setCampaigns(all);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [savedStore, savedCampaigns, activeId] = await Promise.all([
          loadProviderStore(),
          listCampaigns(),
          getActiveCampaignId(),
        ]);
        if (!mounted) return;
        setProviderStore(savedStore);
        setCampaigns(savedCampaigns);
        if (activeId) {
          const found = savedCampaigns.find((c) => c.id === activeId);
          if (found) setActiveCampaign(found);
        }
      } finally {
        if (mounted) setHydrated(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const handleStartGenre = useCallback(
    async (genre: GenreDefinition) => {
      const initial = createInitialGameState(genre);
      setError(null);
      setLastRoll(null);
      pendingActionRef.current = null;
      setActiveCampaign(initial);
      await saveCampaign(initial);
      await setActiveCampaignId(initial.id);
      await refreshCampaigns();
    },
    [refreshCampaigns]
  );

  const handleResumeCampaign = useCallback(async (campaign: GameState) => {
    setError(null);
    setLastRoll(null);
    pendingActionRef.current = null;
    setActiveCampaign(campaign);
    await setActiveCampaignId(campaign.id);
  }, []);

  const handleReturnTitle = useCallback(async () => {
    setError(null);
    setActiveCampaign(null);
    await setActiveCampaignId(null);
    await refreshCampaigns();
  }, [refreshCampaigns]);

  const handleSaveProviderStore = useCallback(async (next: ProviderStore) => {
    setProviderStore(next);
    await saveProviderStore(next);
  }, []);

  const handleSwitchPreset = useCallback(
    async (presetId: ProviderPresetId) => {
      setProviderStore((prev) => {
        if (prev.activePreset === presetId) return prev;
        const next: ProviderStore = {
          ...prev,
          activePreset: presetId,
        };
        void saveProviderStore(next);
        return next;
      });
    },
    []
  );

  const handleDeleteCampaign = useCallback(
    async (id: string) => {
      await deleteCampaign(id);
      if (activeCampaign?.id === id) {
        setActiveCampaign(null);
        await setActiveCampaignId(null);
      }
      await refreshCampaigns();
    },
    [activeCampaign?.id, refreshCampaigns]
  );

  const handleImportCampaigns = useCallback(
    async (imported: GameState[]) => {
      for (const camp of imported) {
        await saveCampaign(camp);
      }
      await refreshCampaigns();
    },
    [refreshCampaigns]
  );

  const handleOpenCreateGenre = useCallback(() => {
    setBuilderMode('create');
    setBuilderInitial(null);
    setBuilderOpen(true);
  }, []);

  const handleForkGenre = useCallback((genre: GenreDefinition) => {
    setBuilderMode('fork');
    setBuilderInitial(genre);
    setBuilderOpen(true);
  }, []);

  const handleEditGenre = useCallback((genre: GenreDefinition) => {
    setBuilderMode('edit');
    setBuilderInitial(genre);
    setBuilderOpen(true);
  }, []);

  const handleSaveCustomGenre = useCallback(
    async (config: CustomGenreConfig) => {
      const saved = await addOrUpdateCustomGenre(config);
      setHighlightedGenreId(saved.id);
    },
    [addOrUpdateCustomGenre]
  );

  const handleExportGenre = useCallback((genre: GenreDefinition) => {
    const json = exportGenreToJson(genre);
    const filename = `${slugifyGenreTitle(genre.title)}.secondperson.json`;
    triggerJsonDownload(filename, json);
  }, []);

  const handleImportGenreFile = useCallback(
    async (rawJson: string) => {
      const parsed = parseImportedGenre(rawJson, existingGenreIds);
      const saved = await addOrUpdateCustomGenre(parsed);
      setHighlightedGenreId(saved.id);
    },
    [addOrUpdateCustomGenre, existingGenreIds]
  );

  const handleDeleteCustomGenre = useCallback(
    async (id: string) => {
      await removeCustomGenre(id);
      if (highlightedGenreId === id) setHighlightedGenreId(null);
    },
    [highlightedGenreId, removeCustomGenre]
  );

  const runBackgroundSummary = useCallback(
    async (
      campaignSnapshot: GameState,
      genre: GenreDefinition,
      mode: 'auto' | 'manual'
    ) => {
      if (inFlightSummaryRef.current) return;
      const turnsToCompress = getTurnsToCompress(campaignSnapshot, mode);
      if (turnsToCompress.length === 0) return;

      const nextSummarizedUpTo =
        campaignSnapshot.summarizedUpToTurn + turnsToCompress.length;

      setIsSummarizing(true);
      const task = (async () => {
        try {
          const summary = await summarizeHistory(
            settings,
            campaignSnapshot.storySummary,
            turnsToCompress,
            campaignSnapshot.flags,
            genre.title
          );
          if (!summary.trim()) return;

          const latest =
            (await getCampaign(campaignSnapshot.id)) ??
            (activeCampaignRef.current?.id === campaignSnapshot.id
              ? activeCampaignRef.current
              : campaignSnapshot);

          const merged: GameState = {
            ...latest,
            storySummary: summary.trim(),
            summarizedUpToTurn: Math.max(
              latest.summarizedUpToTurn,
              nextSummarizedUpTo
            ),
            updatedAt: Date.now(),
          };

          await saveCampaign(merged);
          setActiveCampaign((prev) => {
            if (!prev || prev.id !== merged.id) return prev;
            const nextState: GameState = {
              ...prev,
              storySummary: merged.storySummary,
              summarizedUpToTurn: Math.max(
                prev.summarizedUpToTurn,
                merged.summarizedUpToTurn
              ),
              updatedAt: merged.updatedAt,
            };
            activeCampaignRef.current = nextState;
            return nextState;
          });
          await refreshCampaigns();
        } catch (err) {
          console.warn('Rolling memory summary failed (will retry next turn):', err);
        } finally {
          inFlightSummaryRef.current = null;
          setIsSummarizing(false);
        }
      })();

      inFlightSummaryRef.current = task;
      await task;
    },
    [refreshCampaigns, settings]
  );

  const handleCompressMemoryNow = useCallback(async () => {
    const current = activeCampaignRef.current;
    if (!current) return;
    const genre = getGenreById(current.genreId);
    if (!genre) return;
    await runBackgroundSummary(current, genre, 'manual');
  }, [getGenreById, runBackgroundSummary]);

  const executeAction = useCallback(
    async (
      currentState: GameState,
      genre: GenreDefinition,
      pending: PendingAction
    ) => {
      setIsLoading(true);
      setError(null);
      setLastRoll(pending.diceRoll);
      pendingActionRef.current = pending;

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      let stateForTurn = currentState;

      try {
        if (inFlightSummaryRef.current) {
          await Promise.race([
            inFlightSummaryRef.current,
            new Promise<void>((resolve) => setTimeout(resolve, 5000)),
          ]);
          if (
            activeCampaignRef.current &&
            activeCampaignRef.current.id === currentState.id
          ) {
            stateForTurn = activeCampaignRef.current;
          }
        }

        const turnResult = await generateTurn(
          settings,
          genre,
          stateForTurn,
          pending.actionText,
          pending.diceRoll,
          controller.signal
        );

        if (controller.signal.aborted) return;

        const nextTurnNumber = stateForTurn.turn + 1;
        const deltaApplied = applyStateDelta(
          stateForTurn,
          turnResult.stateDelta,
          genre
        );

        const endedByChoices = turnResult.choices.length === 0;
        const updatedState: GameState = {
          ...deltaApplied,
          isGameOver: deltaApplied.isGameOver || endedByChoices,
          gameOverReason:
            deltaApplied.gameOverReason ??
            (endedByChoices ? 'The story has reached its end.' : undefined),
          turn: nextTurnNumber,
          history: [
            ...stateForTurn.history,
            {
              turn: nextTurnNumber,
              actionText: pending.actionText,
              actionSource: pending.source,
              diceRoll: pending.diceRoll,
              narrative: turnResult.narrative,
              choices: turnResult.choices,
              stateDelta: turnResult.stateDelta,
              ...(turnResult.reasoning ? { reasoning: turnResult.reasoning } : {}),
              timestamp: Date.now(),
            },
          ],
          updatedAt: Date.now(),
        };

        playSfx(genre.shellPreset, 'turn');
        const enteredCritical =
          (!stateForTurn.isGameOver && updatedState.isGameOver) ||
          genre.initialStats.some((stat) => {
            const prevVal = stateForTurn.stats[stat.key] ?? stat.initial;
            const nextVal = updatedState.stats[stat.key] ?? stat.initial;
            return (
              !isStatAtCritical(stat, prevVal) && isStatAtCritical(stat, nextVal)
            );
          });
        if (enteredCritical) {
          window.setTimeout(() => {
            playSfx(genre.shellPreset, 'critical');
          }, 190);
        }

        activeCampaignRef.current = updatedState;
        setActiveCampaign(updatedState);
        pendingActionRef.current = null;
        await saveCampaign(updatedState);
        await refreshCampaigns();

        void runBackgroundSummary(updatedState, genre, 'auto');
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        const msg =
          err instanceof Error
            ? err.message
            : 'Unexpected error while generating the next turn.';
        setError(msg);
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setIsLoading(false);
      }
    },
    [refreshCampaigns, runBackgroundSummary, settings]
  );

  const handleSubmitAction = useCallback(
    (
      actionText: string,
      risk?: RiskLevel,
      source: 'choice' | 'custom' = 'choice'
    ) => {
      if (!activeCampaign || isLoading || activeCampaign.isGameOver) return;
      const genre = getGenreById(activeCampaign.genreId);
      if (!genre) return;

      const resolvedRisk = risk ?? inferCustomActionRisk(actionText);
      const diceRoll = rollD20(resolvedRisk, source === 'custom');

      playSfx(genre.shellPreset, 'select');
      window.setTimeout(() => {
        playSfx(genre.shellPreset, 'dice', { outcomeTier: diceRoll.tier });
      }, 140);

      void executeAction(activeCampaign, genre, {
        actionText,
        risk: resolvedRisk,
        source,
        diceRoll,
      });
    },
    [activeCampaign, executeAction, getGenreById, isLoading]
  );

  const handleRetry = useCallback(() => {
    if (!activeCampaign || !pendingActionRef.current || isLoading) return;
    const genre = getGenreById(activeCampaign.genreId);
    if (!genre) return;
    void executeAction(activeCampaign, genre, pendingActionRef.current);
  }, [activeCampaign, executeAction, getGenreById, isLoading]);

  const handleCancelAction = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsLoading(false);
  }, []);

  const handleDismissError = useCallback(() => {
    setError(null);
  }, []);

  const activeGenre = activeCampaign
    ? getGenreById(activeCampaign.genreId)
    : undefined;
  const providerLabel = getProviderLabel(settings);

  const activeShellPreset = activeGenre?.shellPreset ?? null;
  const activeAmbientIntensity =
    activeCampaign && activeGenre
      ? computeAmbientIntensity(activeCampaign, activeGenre)
      : 0;

  useEffect(() => {
    if (!activeShellPreset) {
      stopAmbient();
      return;
    }
    startAmbient(activeShellPreset, activeAmbientIntensity);
  }, [activeShellPreset]);

  useEffect(() => {
    if (!activeShellPreset) return;
    updateAmbientIntensity(activeAmbientIntensity);
  }, [activeShellPreset, activeAmbientIntensity]);

  useEffect(() => {
    return () => {
      stopAmbient();
    };
  }, []);

  if (!hydrated || !genresLoaded) {
    return (
      <div className="font-ui flex min-h-screen items-center justify-center bg-[#101214] text-xs uppercase tracking-[0.22em] text-zinc-500">
        Loading Second Person...
      </div>
    );
  }

  return (
    <>
      {activeCampaign && activeGenre ? (
        <activeGenre.Shell
          genre={activeGenre}
          gameState={activeCampaign}
          isLoading={isLoading}
          error={error}
          lastRoll={lastRoll}
          providerLabel={providerLabel}
          providerStore={providerStore}
          onSwitchPreset={(presetId) => void handleSwitchPreset(presetId)}
          onSubmitAction={handleSubmitAction}
          onRetry={handleRetry}
          onCancel={handleCancelAction}
          onDismissError={handleDismissError}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenSaves={() => setSavesOpen(true)}
          onReturnTitle={handleReturnTitle}
          onNewCampaign={() => void handleStartGenre(activeGenre)}
        />
      ) : activeCampaign && !activeGenre ? (
        <div className="font-ui flex min-h-screen items-center justify-center bg-[#101214] p-6 text-zinc-100">
          <div className="max-w-md space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6 text-center shadow-2xl">
            <AlertTriangle className="mx-auto h-8 w-8 text-amber-400" />
            <h1 className="text-lg font-semibold text-white">
              Custom Genre Missing
            </h1>
            <p className="text-xs leading-relaxed text-zinc-400">
              The save &ldquo;{activeCampaign.title}&rdquo; references genre ID{' '}
              <code className="rounded bg-zinc-800 px-1.5 py-0.5 text-zinc-200">
                {activeCampaign.genreId}
              </code>
              , which is no longer installed. Re-import its cartridge JSON on the
              Title Screen or export this save for backup.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const json = exportCampaignToJson(activeCampaign);
                  triggerJsonDownload(
                    `second-person-${slugifyGenreTitle(activeCampaign.genreId)}-t${activeCampaign.turn}.json`,
                    json
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs text-zinc-200 hover:bg-zinc-700"
              >
                <Download className="h-3.5 w-3.5" />
                Export Save
              </button>
              <button
                type="button"
                onClick={() => setSavesOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs text-zinc-200 hover:bg-zinc-700"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Open Saves
              </button>
              <button
                type="button"
                onClick={() => void handleReturnTitle()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-white"
              >
                <Home className="h-3.5 w-3.5" />
                Return to Title
              </button>
            </div>
          </div>
        </div>
      ) : (
        <TitleScreen
          genres={genres}
          campaigns={campaigns}
          providerStore={providerStore}
          isMockMode={settings.preset === 'mock'}
          highlightedGenreId={highlightedGenreId}
          onStartGenre={(g) => void handleStartGenre(g)}
          onResumeCampaign={(c) => void handleResumeCampaign(c)}
          onSwitchPreset={(presetId) => void handleSwitchPreset(presetId)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenSaves={() => setSavesOpen(true)}
          onCreateGenre={handleOpenCreateGenre}
          onForkGenre={handleForkGenre}
          onEditGenre={handleEditGenre}
          onExportGenre={handleExportGenre}
          onDeleteGenre={(id) => void handleDeleteCustomGenre(id)}
          onImportGenreFile={handleImportGenreFile}
        />
      )}

      <GenreBuilder
        isOpen={builderOpen}
        mode={builderMode}
        initialConfig={builderInitial}
        existingIds={existingGenreIds}
        providerSettings={settings}
        onSave={handleSaveCustomGenre}
        onClose={() => setBuilderOpen(false)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        store={providerStore}
        onSave={(next) => void handleSaveProviderStore(next)}
        onClose={() => setSettingsOpen(false)}
      />

      <SaveManager
        isOpen={savesOpen}
        campaigns={campaigns}
        genres={genres}
        activeCampaign={activeCampaign}
        isSummarizing={isSummarizing}
        onCompressMemoryNow={handleCompressMemoryNow}
        onLoad={(c) => void handleResumeCampaign(c)}
        onDelete={(id) => void handleDeleteCampaign(id)}
        onImport={handleImportCampaigns}
        onClose={() => setSavesOpen(false)}
      />
    </>
  );
}
