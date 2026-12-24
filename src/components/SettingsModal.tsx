import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  PlugZap,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import {
  PROVIDER_PRESETS,
  fetchAvailableModels,
  getDefaultProfileForPreset,
  getPresetById,
  isPresetConfigured,
  testConnection,
} from '../engine/provider';
import type {
  JsonMode,
  ProviderPresetId,
  ProviderSettings,
  ProviderStore,
  ReasoningEffort,
} from '../engine/types';

interface SettingsModalProps {
  isOpen: boolean;
  store: ProviderStore;
  onSave: (next: ProviderStore) => void;
  onClose: () => void;
}

function validateExtraBodyJson(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON syntax';
    return `Invalid JSON: ${msg}`;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return 'Must be a JSON object (e.g. {"dry_multiplier": 0.8}).';
  }
  return null;
}

function parseOptionalNumberInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function cloneProfiles(
  profiles: Record<ProviderPresetId, ProviderSettings>
): Record<ProviderPresetId, ProviderSettings> {
  const cloned = {} as Record<ProviderPresetId, ProviderSettings>;
  for (const preset of PROVIDER_PRESETS) {
    const source = profiles[preset.id] ?? getDefaultProfileForPreset(preset.id);
    cloned[preset.id] = {
      ...getDefaultProfileForPreset(preset.id),
      ...source,
      preset: preset.id,
      minP: source.minP ?? null,
      topP: source.topP ?? null,
      repeatPenalty: source.repeatPenalty ?? null,
      extraBodyJson: source.extraBodyJson ?? '',
    };
  }
  return cloned;
}

export function SettingsModal({
  isOpen,
  store,
  onSave,
  onClose,
}: SettingsModalProps) {
  const [activePresetId, setActivePresetId] = useState<ProviderPresetId>(
    store.activePreset
  );
  const [profiles, setProfiles] = useState<
    Record<ProviderPresetId, ProviderSettings>
  >(() => cloneProfiles(store.profiles));
  const [showKey, setShowKey] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const [fetchingModels, setFetchingModels] = useState(false);
  const [fetchedModels, setFetchedModels] = useState<string[]>([]);
  const [modelsStatus, setModelsStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    latencyMs: number;
    hint?: string;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActivePresetId(store.activePreset);
      setProfiles(cloneProfiles(store.profiles));
      setTestResult(null);
      setFetchedModels([]);
      setModelsStatus(null);
      setAdvancedOpen(false);
      setShowKey(false);
    }
  }, [isOpen, store]);

  if (!isOpen) return null;

  const draft = profiles[activePresetId] ?? getDefaultProfileForPreset(activePresetId);
  const activePreset = getPresetById(activePresetId);
  const extraBodyError =
    draft.preset !== 'mock'
      ? validateExtraBodyJson(draft.extraBodyJson ?? '')
      : null;

  const setDraft = (updater: (prev: ProviderSettings) => ProviderSettings) => {
    setProfiles((prevProfiles) => {
      const current =
        prevProfiles[activePresetId] ?? getDefaultProfileForPreset(activePresetId);
      const next = updater(current);
      return {
        ...prevProfiles,
        [activePresetId]: { ...next, preset: activePresetId },
      };
    });
  };

  const selectPreset = (presetId: ProviderPresetId) => {
    if (presetId === activePresetId) return;
    setTestResult(null);
    setFetchedModels([]);
    setModelsStatus(null);
    setShowKey(false);
    setActivePresetId(presetId);
  };

  const handleFetchModels = async () => {
    setFetchingModels(true);
    setModelsStatus(null);
    try {
      const models = await fetchAvailableModels(draft.baseUrl, draft.apiKey);
      setFetchedModels(models);
      if (models.length === 0) {
        setModelsStatus({
          ok: false,
          message: 'Endpoint returned 0 models.',
        });
      } else {
        setModelsStatus({
          ok: true,
          message: `${models.length} model${models.length === 1 ? '' : 's'} loaded`,
        });
        if (!draft.model.trim() || draft.model === activePreset.defaultModel) {
          setDraft((prev) => ({ ...prev, model: models[0] }));
        }
      }
    } catch (err) {
      setFetchedModels([]);
      setModelsStatus({
        ok: false,
        message: err instanceof Error ? err.message : 'Failed to fetch models.',
      });
    } finally {
      setFetchingModels(false);
    }
  };

  const applyLocalReasoningPreset = () => {
    setDraft((prev) => ({
      ...prev,
      reasoningEffort: 'low',
      maxTokens: 2500,
      temperature: 0.85,
      minP: 0.05,
      repeatPenalty: 1.08,
      jsonMode: 'prompt-only',
    }));
  };

  const resetAdvancedDefaults = () => {
    const defaults = getDefaultProfileForPreset(activePresetId);
    setDraft(() => defaults);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const result = await testConnection(draft);
      setTestResult(result);
    } finally {
      setTesting(false);
    }
  };

  const handleSave = () => {
    if (extraBodyError) return;
    for (const preset of PROVIDER_PRESETS) {
      if (preset.id === 'mock') continue;
      const err = validateExtraBodyJson(profiles[preset.id]?.extraBodyJson ?? '');
      if (err) {
        setActivePresetId(preset.id);
        setAdvancedOpen(true);
        return;
      }
    }
    onSave({
      activePreset: activePresetId,
      profiles: cloneProfiles(profiles),
    });
    onClose();
  };

  return (
    <div
      className="font-ui fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-[#141619] text-zinc-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <div>
            <h2 id="settings-modal-title" className="text-base font-semibold text-white">
              Model Provider Settings
            </h2>
            <p className="text-xs text-zinc-400">
              Stored locally in IndexedDB. Requests go directly from your browser.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          {/* Presets */}
          <div>
            <label className="mb-2 block text-xs font-medium uppercase tracking-wider text-zinc-400">
              Provider Preset
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PROVIDER_PRESETS.map((preset) => {
                const selected = activePresetId === preset.id;
                const configured = isPresetConfigured(profiles[preset.id]);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => selectPreset(preset.id)}
                    className={`rounded-lg border px-3 py-2 text-left transition ${
                      selected
                        ? 'border-emerald-400/70 bg-emerald-500/10 text-white'
                        : 'border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate text-xs font-medium">
                        {preset.shortLabel}
                      </span>
                      {configured && (
                        <span
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-medium text-emerald-300"
                          title="Has saved configuration"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                          Configured
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[10px] text-zinc-400">
                      {preset.id === 'mock'
                        ? 'Offline stub'
                        : preset.requiresKey
                          ? 'Cloud · BYOK'
                          : preset.id === 'custom'
                            ? 'OpenAI-compat'
                            : 'Local · No key'}
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-xs text-zinc-400">{activePreset.description}</p>
          </div>

          {draft.preset !== 'mock' && (
            <div className="space-y-4 rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Base URL
                </label>
                <input
                  type="text"
                  value={draft.baseUrl}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, baseUrl: e.target.value }))
                  }
                  placeholder="http://localhost:1234/v1"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-zinc-300">Model ID</label>
                  {modelsStatus && (
                    <span
                      className={`text-[11px] ${
                        modelsStatus.ok ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {modelsStatus.message}
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={draft.model}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, model: e.target.value }))
                    }
                    placeholder={activePreset.defaultModel || 'Enter model identifier'}
                    className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handleFetchModels()}
                    disabled={fetchingModels || !draft.baseUrl.trim()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:bg-zinc-700 disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 text-emerald-400 ${
                        fetchingModels ? 'animate-spin' : ''
                      }`}
                    />
                    Fetch Models
                  </button>
                </div>

                {fetchedModels.length > 0 && (
                  <select
                    aria-label="Select fetched model"
                    value={fetchedModels.includes(draft.model) ? draft.model : ''}
                    onChange={(e) => {
                      if (e.target.value) {
                        setDraft((prev) => ({ ...prev, model: e.target.value }));
                      }
                    }}
                    className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 font-mono text-xs text-zinc-200 focus:border-emerald-400 focus:outline-none"
                  >
                    <option value="">-- Choose from fetched models --</option>
                    {fetchedModels.map((id) => (
                      <option key={id} value={id}>
                        {id}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  API Key{' '}
                  <span className="font-normal text-zinc-500">
                    {activePreset.requiresKey ? '(Required)' : '(Optional)'}
                  </span>
                </label>
                <div className="relative">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={draft.apiKey}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, apiKey: e.target.value }))
                    }
                    placeholder={activePreset.keyPlaceholder ?? 'Optional bearer token'}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-950 py-2 pl-3 pr-10 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-400 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    className="absolute inset-y-0 right-2.5 flex items-center text-zinc-500 hover:text-zinc-300"
                    aria-label={showKey ? 'Hide API key' : 'Show API key'}
                  >
                    {showKey ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {draft.preset === 'ollama' && (
                <div className="rounded-lg border border-amber-500/30 bg-amber-950/25 px-3 py-2 text-[11px] leading-relaxed text-amber-200/90">
                  Ollama&apos;s <code>/v1</code> endpoint defaults to a 4K context window.
                  For longer campaigns, set <code>OLLAMA_CONTEXT_LENGTH</code> or create a
                  custom Modelfile with a higher <code>num_ctx</code> (e.g. 8192–16384).
                </div>
              )}

              {/* Collapsible Advanced & Local Model Settings */}
              <div className="overflow-hidden rounded-lg border border-zinc-800 bg-zinc-950/40">
                <button
                  type="button"
                  onClick={() => setAdvancedOpen((v) => !v)}
                  className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-medium text-zinc-200 transition hover:bg-zinc-900/70"
                  aria-expanded={advancedOpen}
                >
                  <span className="flex items-center gap-1.5">
                    {advancedOpen ? (
                      <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />
                    )}
                    Advanced &amp; Local Model Settings
                  </span>
                  <span className="font-mono text-[10px] text-zinc-500">
                    {draft.maxTokens} tok · temp {draft.temperature.toFixed(2)}
                    {draft.reasoningEffort && draft.reasoningEffort !== 'default'
                      ? ` · ${draft.reasoningEffort}`
                      : ''}
                  </span>
                </button>

                {advancedOpen && (
                  <div className="space-y-4 border-t border-zinc-800 p-3.5">
                    {/* Quick Presets Row */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={applyLocalReasoningPreset}
                        className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-300 transition hover:bg-emerald-500/20"
                      >
                        <Sparkles className="h-3 w-3" />
                        Local Creative / Reasoning
                      </button>
                      <button
                        type="button"
                        onClick={resetAdvancedDefaults}
                        className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition hover:bg-zinc-800"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reset Defaults
                      </button>
                    </div>

                    {/* Reasoning Effort + Max Output Tokens */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="reasoning-effort-select"
                          className="mb-1 block text-[11px] font-medium text-zinc-300"
                        >
                          Reasoning Effort
                        </label>
                        <select
                          id="reasoning-effort-select"
                          value={draft.reasoningEffort ?? 'default'}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              reasoningEffort: e.target.value as ReasoningEffort,
                            }))
                          }
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-emerald-400 focus:outline-none"
                        >
                          <option value="default">Default (Server Native)</option>
                          <option value="none">None</option>
                          <option value="low">Low</option>
                          <option value="medium">Medium</option>
                          <option value="high">High</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="max-tokens-input"
                          className="mb-1 block text-[11px] font-medium text-zinc-300"
                        >
                          Max Output Tokens
                        </label>
                        <input
                          id="max-tokens-input"
                          type="number"
                          min={256}
                          max={16384}
                          step={256}
                          value={draft.maxTokens}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (Number.isFinite(val)) {
                              setDraft((prev) => ({
                                ...prev,
                                maxTokens: Math.max(256, Math.min(16384, val)),
                              }));
                            }
                          }}
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-100 focus:border-emerald-400 focus:outline-none"
                        />
                        <p className="mt-1 text-[10px] leading-snug text-zinc-500">
                          Use 2048–4096 for reasoning models so thinking tokens don&apos;t
                          truncate JSON.
                        </p>
                      </div>
                    </div>

                    {/* JSON Mode */}
                    <div>
                      <label
                        htmlFor="json-mode-select"
                        className="mb-1 block text-[11px] font-medium text-zinc-300"
                      >
                        JSON Mode
                      </label>
                      <select
                        id="json-mode-select"
                        value={draft.jsonMode ?? 'prompt-only'}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            jsonMode: e.target.value as JsonMode,
                          }))
                        }
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-100 focus:border-emerald-400 focus:outline-none"
                      >
                        <option value="prompt-only">
                          Prompt-Only (Recommended for local/reasoning)
                        </option>
                        <option value="json_object">Strict json_object</option>
                      </select>
                    </div>

                    {/* Samplers Grid */}
                    <div>
                      <div className="mb-1.5 text-[11px] font-medium text-zinc-300">
                        Samplers{' '}
                        <span className="font-normal text-zinc-500">
                          (optional fields omitted from request when blank)
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        <div>
                          <label
                            htmlFor="sampler-temp"
                            className="mb-1 block text-[10px] text-zinc-400"
                          >
                            Temperature
                          </label>
                          <input
                            id="sampler-temp"
                            type="number"
                            min={0}
                            max={2}
                            step={0.05}
                            value={draft.temperature}
                            onChange={(e) => {
                              const val = Number(e.target.value);
                              if (Number.isFinite(val)) {
                                setDraft((prev) => ({
                                  ...prev,
                                  temperature: Math.max(0, Math.min(2, val)),
                                }));
                              }
                            }}
                            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-100 focus:border-emerald-400 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="sampler-minp"
                            className="mb-1 block text-[10px] text-zinc-400"
                          >
                            Min-P
                          </label>
                          <input
                            id="sampler-minp"
                            type="number"
                            min={0}
                            max={0.5}
                            step={0.01}
                            placeholder="off"
                            value={draft.minP ?? ''}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                minP: parseOptionalNumberInput(e.target.value),
                              }))
                            }
                            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-400 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="sampler-repeat"
                            className="mb-1 block text-[10px] text-zinc-400"
                          >
                            Repeat Penalty
                          </label>
                          <input
                            id="sampler-repeat"
                            type="number"
                            min={1}
                            max={1.5}
                            step={0.01}
                            placeholder="off"
                            value={draft.repeatPenalty ?? ''}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                repeatPenalty: parseOptionalNumberInput(e.target.value),
                              }))
                            }
                            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-400 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="sampler-topp"
                            className="mb-1 block text-[10px] text-zinc-400"
                          >
                            Top-P
                          </label>
                          <input
                            id="sampler-topp"
                            type="number"
                            min={0}
                            max={1}
                            step={0.01}
                            placeholder="off"
                            value={draft.topP ?? ''}
                            onChange={(e) =>
                              setDraft((prev) => ({
                                ...prev,
                                topP: parseOptionalNumberInput(e.target.value),
                              }))
                            }
                            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-400 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Extra Request Body JSON */}
                    <div>
                      <label
                        htmlFor="extra-body-json"
                        className="mb-1 block text-[11px] font-medium text-zinc-300"
                      >
                        Extra Request Body (JSON)
                      </label>
                      <textarea
                        id="extra-body-json"
                        rows={3}
                        value={draft.extraBodyJson ?? ''}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            extraBodyJson: e.target.value,
                          }))
                        }
                        placeholder='{"dry_multiplier": 0.8}'
                        spellCheck={false}
                        className={`w-full rounded-lg border bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:outline-none ${
                          extraBodyError
                            ? 'border-red-500/70 focus:border-red-400'
                            : 'border-zinc-700 focus:border-emerald-400'
                        }`}
                      />
                      {extraBodyError && (
                        <p className="mt-1 text-[11px] text-red-400">
                          {extraBodyError}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Test Connection */}
          <div className="space-y-3">
            <button
              type="button"
              onClick={handleTest}
              disabled={testing}
              className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-medium text-zinc-100 transition hover:bg-zinc-700 disabled:opacity-50"
            >
              {testing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <PlugZap className="h-3.5 w-3.5 text-emerald-400" />
              )}
              {testing ? 'Testing Connection...' : 'Test Connection'}
            </button>

            {testResult && (
              <div
                className={`rounded-lg border p-3 text-xs ${
                  testResult.ok
                    ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                    : 'border-red-500/40 bg-red-950/30 text-red-200'
                }`}
              >
                <div className="flex items-start gap-2">
                  {testResult.ok ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  )}
                  <div className="space-y-1">
                    <p className="font-medium">
                      {testResult.message}{' '}
                      <span className="font-normal opacity-75">
                        ({testResult.latencyMs}ms)
                      </span>
                    </p>
                    {testResult.hint && (
                      <p className="leading-relaxed text-amber-200/95">
                        Hint: {testResult.hint}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-zinc-800 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-zinc-700 px-4 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={Boolean(extraBodyError)}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}
