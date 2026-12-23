import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  PlugZap,
  X,
  XCircle,
} from 'lucide-react';
import {
  PROVIDER_PRESETS,
  getPresetById,
  testConnection,
} from '../engine/provider';
import type { ProviderPresetId, ProviderSettings } from '../engine/types';

interface SettingsModalProps {
  isOpen: boolean;
  settings: ProviderSettings;
  onSave: (next: ProviderSettings) => void;
  onClose: () => void;
}

export function SettingsModal({
  isOpen,
  settings,
  onSave,
  onClose,
}: SettingsModalProps) {
  const [draft, setDraft] = useState<ProviderSettings>(settings);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    latencyMs: number;
    hint?: string;
  } | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(settings);
      setTestResult(null);
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const activePreset = getPresetById(draft.preset);

  const selectPreset = (presetId: ProviderPresetId) => {
    const p = getPresetById(presetId);
    setTestResult(null);
    setDraft((prev) => ({
      ...prev,
      preset: presetId,
      baseUrl: p.baseUrl,
      model: p.defaultModel || prev.model,
      apiKey: presetId === 'mock' ? '' : prev.apiKey,
    }));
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
    onSave(draft);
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
                const selected = draft.preset === preset.id;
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
                    <div className="text-xs font-medium">{preset.shortLabel}</div>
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
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Model ID
                </label>
                <input
                  type="text"
                  value={draft.model}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, model: e.target.value }))
                  }
                  placeholder={activePreset.defaultModel || 'Enter model identifier'}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-400 focus:outline-none"
                />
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

              <div className="grid grid-cols-2 gap-4 pt-1">
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-zinc-300">Temperature</span>
                    <span className="font-mono text-zinc-400">
                      {draft.temperature.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1.2"
                    step="0.05"
                    value={draft.temperature}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        temperature: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-emerald-400"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs">
                    <span className="text-zinc-300">Max Tokens</span>
                    <span className="font-mono text-zinc-400">{draft.maxTokens}</span>
                  </div>
                  <input
                    type="range"
                    min="350"
                    max="2000"
                    step="50"
                    value={draft.maxTokens}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        maxTokens: Number(e.target.value),
                      }))
                    }
                    className="w-full accent-emerald-400"
                  />
                </div>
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
            className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
          >
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}
