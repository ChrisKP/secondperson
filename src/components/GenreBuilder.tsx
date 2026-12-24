import { useEffect, useState } from 'react';
import {
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { draftGenreFromPremise } from '../engine/provider';
import { sanitizeStatKey, slugifyGenreTitle } from '../engine/storage';
import type {
  Choice,
  CustomGenreConfig,
  GameOverTrigger,
  ProviderSettings,
  RiskLevel,
  ShellPreset,
  StatDefinition,
  StatDisplayMode,
} from '../engine/types';

interface GenreBuilderProps {
  isOpen: boolean;
  mode: 'create' | 'edit' | 'fork';
  initialConfig: CustomGenreConfig | null;
  existingIds: Set<string>;
  providerSettings: ProviderSettings;
  onSave: (config: CustomGenreConfig) => Promise<void>;
  onClose: () => void;
}

const ACCENT_SWATCHES = [
  { label: 'Phosphor Amber', value: '#fbbf24' },
  { label: 'Tactical Red', value: '#ef4444' },
  { label: 'Signal Cyan', value: '#38bdf8' },
  { label: 'Crimson Stamp', value: '#8b261d' },
  { label: 'Bruised Plum', value: '#6b2a2a' },
  { label: 'Copper Oxide', value: '#c26d3a' },
  { label: 'Emerald Trace', value: '#34d399' },
];

const SHELL_OPTIONS: Array<{
  id: ShellPreset;
  label: string;
  desc: string;
  bg: string;
  fg: string;
  font: string;
}> = [
  {
    id: 'terminal',
    label: 'Terminal',
    desc: 'CRT scanlines, telemetry bars, CLI input',
    bg: '#06110c',
    fg: '#b8f5cf',
    font: 'font-mono-crt',
  },
  {
    id: 'casefile',
    label: 'Case File',
    desc: 'Manila dossier, pinned evidence, typewriter',
    bg: '#f2e9d4',
    fg: '#241c15',
    font: 'font-noir-display',
  },
  {
    id: 'manuscript',
    label: 'Manuscript',
    desc: 'Literary folio, margins, optional glitch',
    bg: '#f6f2ea',
    fg: '#1f1a17',
    font: 'font-veil-display',
  },
  {
    id: 'tactical',
    label: 'Tactical C2',
    desc: 'Red-light C2, sonar header, NATO stamps',
    bg: '#08090c',
    fg: '#e5e7eb',
    font: 'font-tactical-display',
  },
];

const DEFAULT_SYSTEM_TEMPLATE = `## GENRE: [YOUR GENRE TITLE]
Setting: Describe where and when the story takes place, and who the player is.

VOICE & TONE:
- Define sentence rhythm, atmosphere, and concrete sensory details.
- List any clichés or tropes to avoid.

STAT RULES:
- Explain what causes each stat to rise or drop.
- Describe what happens if a critical stat hits its limit.`;

function makeDefaultConfig(): CustomGenreConfig {
  return {
    id: '',
    title: '',
    subtitle: 'Custom Genre',
    tagline: '',
    description: '',
    shellPreset: 'terminal',
    accentColor: '#fbbf24',
    isCustom: true,
    initialStats: [
      {
        key: 'vitality',
        label: 'Vitality',
        initial: 80,
        min: 0,
        max: 100,
        displayMode: 'bar',
        criticalThreshold: 25,
        gameOverAt: 'min',
        unit: '%',
      },
      {
        key: 'danger',
        label: 'Danger',
        initial: 15,
        min: 0,
        max: 100,
        displayMode: 'inverted-bar',
        criticalThreshold: 75,
        gameOverAt: 'max',
        unit: '%',
      },
    ],
    initialInventory: ['Field Notebook'],
    initialFlags: {},
    systemPrompt: DEFAULT_SYSTEM_TEMPLATE,
    openingScene: {
      narrative: '',
      choices: [
        { id: 'a', label: '', risk: 'low' },
        { id: 'b', label: '', risk: 'medium' },
        { id: 'c', label: '', risk: 'high' },
      ],
    },
  };
}

export function GenreBuilder({
  isOpen,
  mode,
  initialConfig,
  existingIds,
  providerSettings,
  onSave,
  onClose,
}: GenreBuilderProps) {
  const [draft, setDraft] = useState<CustomGenreConfig>(makeDefaultConfig);
  const [itemInput, setItemInput] = useState('');
  const [premise, setPremise] = useState('');
  const [isDrafting, setIsDrafting] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setDraftError(null);
    setValidationError(null);
    setPremise('');
    setItemInput('');

    if (initialConfig) {
      const cloned: CustomGenreConfig = JSON.parse(JSON.stringify(initialConfig));
      if (mode === 'fork') {
        cloned.title = `${cloned.title} (Fork)`;
        cloned.id = '';
        cloned.isCustom = true;
      }
      // Guarantee 3 choice rows in editor
      const choices = [...(cloned.openingScene?.choices ?? [])];
      const ids = ['a', 'b', 'c'];
      while (choices.length < 3) {
        const idx = choices.length;
        choices.push({
          id: ids[idx] ?? `c${idx + 1}`,
          label: '',
          risk: idx === 0 ? 'low' : idx === 1 ? 'medium' : 'high',
        });
      }
      cloned.openingScene = {
        ...cloned.openingScene,
        choices: choices.slice(0, 3),
      };
      setDraft(cloned);
    } else {
      setDraft(makeDefaultConfig());
    }
  }, [isOpen, initialConfig, mode]);

  if (!isOpen) return null;

  const activeShellMeta =
    SHELL_OPTIONS.find((s) => s.id === draft.shellPreset) ?? SHELL_OPTIONS[0];
  const effectiveAccent = draft.accentColor || '#fbbf24';

  const handleDraftWithAI = async () => {
    if (!premise.trim() || isDrafting) return;
    setIsDrafting(true);
    setDraftError(null);
    try {
      const generated = await draftGenreFromPremise(providerSettings, premise);
      const choices = [...generated.openingScene.choices];
      const ids = ['a', 'b', 'c'];
      while (choices.length < 3) {
        choices.push({
          id: ids[choices.length],
          label: '',
          risk: choices.length === 0 ? 'low' : choices.length === 1 ? 'medium' : 'high',
        });
      }
      setDraft({
        ...generated,
        id: mode === 'edit' ? draft.id : '',
        openingScene: {
          ...generated.openingScene,
          choices: choices.slice(0, 3),
        },
      });
    } catch (err) {
      setDraftError(
        err instanceof Error ? err.message : 'Failed to generate genre draft.'
      );
    } finally {
      setIsDrafting(false);
    }
  };

  const updateStat = (index: number, patch: Partial<StatDefinition>) => {
    setDraft((prev) => {
      const next = [...prev.initialStats];
      next[index] = { ...next[index], ...patch };
      return { ...prev, initialStats: next };
    });
  };

  const addStat = () => {
    if (draft.initialStats.length >= 4) return;
    setDraft((prev) => ({
      ...prev,
      initialStats: [
        ...prev.initialStats,
        {
          key: `stat_${prev.initialStats.length + 1}`,
          label: `Stat ${prev.initialStats.length + 1}`,
          initial: 50,
          min: 0,
          max: 100,
          displayMode: 'bar',
          criticalThreshold: 20,
          gameOverAt: 'none',
        },
      ],
    }));
  };

  const removeStat = (index: number) => {
    if (draft.initialStats.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      initialStats: prev.initialStats.filter((_, i) => i !== index),
    }));
  };

  const addInventoryItem = () => {
    const cleaned = itemInput.trim();
    if (!cleaned) return;
    if (draft.initialInventory.some((i) => i.toLowerCase() === cleaned.toLowerCase())) {
      setItemInput('');
      return;
    }
    setDraft((prev) => ({
      ...prev,
      initialInventory: [...prev.initialInventory, cleaned],
    }));
    setItemInput('');
  };

  const removeInventoryItem = (item: string) => {
    setDraft((prev) => ({
      ...prev,
      initialInventory: prev.initialInventory.filter((i) => i !== item),
    }));
  };

  const updateChoice = (index: number, patch: Partial<Choice>) => {
    setDraft((prev) => {
      const nextChoices = [...prev.openingScene.choices];
      nextChoices[index] = { ...nextChoices[index], ...patch };
      return {
        ...prev,
        openingScene: { ...prev.openingScene, choices: nextChoices },
      };
    });
  };

  const handleSave = async () => {
    setValidationError(null);
    const title = draft.title.trim();
    if (!title) {
      setValidationError('Please provide a genre title.');
      return;
    }
    if (draft.initialStats.length === 0) {
      setValidationError('Add at least 1 stat.');
      return;
    }
    const seenKeys = new Set<string>();
    const normalizedStats: StatDefinition[] = [];
    for (const s of draft.initialStats) {
      const key = sanitizeStatKey(s.key || s.label);
      if (!key) {
        setValidationError('Every stat needs a valid label or key.');
        return;
      }
      if (seenKeys.has(key)) {
        setValidationError(`Duplicate stat key "${key}". Keys must be unique.`);
        return;
      }
      if (s.max <= s.min) {
        setValidationError(`Stat "${s.label}" must have Max greater than Min.`);
        return;
      }
      seenKeys.add(key);
      normalizedStats.push({
        ...s,
        key,
        label: s.label.trim() || key,
        initial: Math.max(s.min, Math.min(s.max, s.initial)),
      });
    }

    if (!draft.systemPrompt.trim()) {
      setValidationError('System prompt cannot be empty.');
      return;
    }
    if (!draft.openingScene.narrative.trim()) {
      setValidationError('Opening scene narrative cannot be empty.');
      return;
    }
    const validChoices = draft.openingScene.choices
      .filter((c) => c.label.trim().length > 0)
      .map((c, idx) => ({
        id: c.id || ['a', 'b', 'c'][idx] || `c${idx + 1}`,
        label: c.label.trim(),
        risk: c.risk,
      }));
    if (validChoices.length === 0) {
      setValidationError('Add at least one starter choice for the opening scene.');
      return;
    }

    let id = mode === 'edit' && draft.id ? draft.id : slugifyGenreTitle(title);
    if (mode !== 'edit' && existingIds.has(id)) {
      let suffix = 2;
      while (existingIds.has(`${id}-${suffix}`)) suffix++;
      id = `${id}-${suffix}`;
    }

    setIsSaving(true);
    try {
      await onSave({
        ...draft,
        id,
        title,
        subtitle: draft.subtitle?.trim() || 'Custom Genre',
        tagline: draft.tagline.trim(),
        description: draft.description.trim(),
        isCustom: true,
        initialStats: normalizedStats,
        openingScene: {
          ...draft.openingScene,
          narrative: draft.openingScene.narrative.trim(),
          choices: validChoices,
        },
        systemPrompt: draft.systemPrompt.trim(),
        updatedAt: Date.now(),
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="font-ui fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="genre-builder-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-[#141619] text-zinc-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-6 py-4">
          <div>
            <h2 id="genre-builder-title" className="text-base font-semibold text-white">
              {mode === 'edit'
                ? 'Edit Custom Genre'
                : mode === 'fork'
                  ? 'Fork Genre'
                  : 'Create Custom Genre'}
            </h2>
            <p className="text-xs text-zinc-400">
              Saved locally in IndexedDB. Export anytime as a shareable `.secondperson.json` cartridge.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label="Close genre builder"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Draft from Premise helper */}
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-medium text-emerald-300">
              <Sparkles className="h-3.5 w-3.5" />
              Draft from Premise
              <span className="font-normal text-emerald-400/70">
                ({providerSettings.preset === 'mock' ? 'Mock Mode ready' : 'uses active provider'})
              </span>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={premise}
                onChange={(e) => setPremise(e.target.value)}
                placeholder='e.g. "1982 Cold War submarine thriller in the Barents Sea"'
                className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="button"
                disabled={isDrafting || !premise.trim()}
                onClick={() => void handleDraftWithAI()}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-40"
              >
                {isDrafting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Generate
              </button>
            </div>
            {draftError && (
              <p className="mt-2 text-xs text-red-300">{draftError}</p>
            )}
          </div>

          {/* 1. Identity */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              1. Identity
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-zinc-300">Title</label>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Iron Depth"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-300">Subtitle</label>
                <input
                  type="text"
                  value={draft.subtitle ?? ''}
                  onChange={(e) => setDraft((p) => ({ ...p, subtitle: e.target.value }))}
                  placeholder="Cold War Submarine Thriller"
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-400 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-300">Tagline</label>
              <input
                type="text"
                value={draft.tagline}
                onChange={(e) => setDraft((p) => ({ ...p, tagline: e.target.value }))}
                placeholder="One crisp line displayed on the genre card."
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-zinc-300">Short Description</label>
              <input
                type="text"
                value={draft.description}
                onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
                placeholder="Brief summary of the vibe and stakes."
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-400 focus:outline-none"
              />
            </div>
          </section>

          {/* 2. Visual Shell & Accent */}
          <section className="space-y-3 border-t border-zinc-800 pt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              2. Visual Shell & Accent
            </h3>
            <div className="grid gap-3 md:grid-cols-[1fr_240px]">
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {SHELL_OPTIONS.map((opt) => {
                    const selected = draft.shellPreset === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, shellPreset: opt.id }))}
                        className={`rounded-lg border p-2.5 text-left transition ${
                          selected
                            ? 'border-emerald-400 bg-emerald-500/10'
                            : 'border-zinc-800 bg-zinc-900/60 hover:border-zinc-600'
                        }`}
                      >
                        <div className="text-xs font-medium text-white">{opt.label}</div>
                        <div className="mt-0.5 text-[10px] leading-snug text-zinc-400">
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {ACCENT_SWATCHES.map((sw) => (
                    <button
                      key={sw.value}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, accentColor: sw.value }))}
                      className={`h-6 w-6 rounded-full border-2 transition ${
                        effectiveAccent.toLowerCase() === sw.value.toLowerCase()
                          ? 'scale-110 border-white'
                          : 'border-transparent hover:scale-105'
                      }`}
                      style={{ backgroundColor: sw.value }}
                      title={sw.label}
                    />
                  ))}
                  <input
                    type="text"
                    value={effectiveAccent}
                    onChange={(e) => setDraft((p) => ({ ...p, accentColor: e.target.value }))}
                    placeholder="#fbbf24"
                    className="ml-1 w-24 rounded border border-zinc-700 bg-zinc-950 px-2 py-1 font-mono text-[11px] text-zinc-200 focus:border-emerald-400 focus:outline-none"
                  />
                </div>
              </div>

              {/* Live mini-preview */}
              <div
                className="flex flex-col justify-between rounded-xl border p-4"
                style={{
                  backgroundColor: activeShellMeta.bg,
                  color: activeShellMeta.fg,
                  borderColor: effectiveAccent,
                }}
              >
                <div>
                  <span
                    className={`${activeShellMeta.font} rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-widest`}
                    style={{ borderColor: effectiveAccent, color: effectiveAccent }}
                  >
                    {activeShellMeta.label}
                  </span>
                  <p className={`${activeShellMeta.font} mt-2 text-lg leading-tight`}>
                    {draft.title.trim() || 'Untitled Genre'}
                  </p>
                  <p className="mt-1 text-[11px] opacity-75">
                    {draft.tagline.trim() || 'Live shell preview'}
                  </p>
                </div>
                <div
                  className={`${activeShellMeta.font} mt-3 truncate border-t border-dashed pt-2 text-[10px] opacity-85`}
                  style={{ borderColor: effectiveAccent }}
                >
                  {draft.initialStats
                    .slice(0, 3)
                    .map((s) =>
                      s.displayMode === 'currency'
                        ? `${s.label} $${s.initial}`
                        : `${s.label} ${s.initial}`
                    )
                    .join(' · ')}
                </div>
              </div>
            </div>
          </section>

          {/* 3. Stats Builder */}
          <section className="space-y-3 border-t border-zinc-800 pt-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                3. Stats Builder ({draft.initialStats.length}/4)
              </h3>
              <button
                type="button"
                disabled={draft.initialStats.length >= 4}
                onClick={addStat}
                className="inline-flex items-center gap-1 rounded border border-zinc-700 px-2.5 py-1 text-[11px] text-zinc-200 hover:bg-zinc-800 disabled:opacity-40"
              >
                <Plus className="h-3 w-3" />
                Add Stat
              </button>
            </div>

            <div className="space-y-2.5">
              {draft.initialStats.map((stat, idx) => (
                <div
                  key={idx}
                  className="grid gap-2 rounded-xl border border-zinc-800 bg-zinc-900/50 p-3 sm:grid-cols-12"
                >
                  <div className="sm:col-span-3">
                    <label className="mb-0.5 block text-[10px] text-zinc-400">Label</label>
                    <input
                      type="text"
                      value={stat.label}
                      onChange={(e) => {
                        const label = e.target.value;
                        updateStat(idx, {
                          label,
                          key: sanitizeStatKey(label) || stat.key,
                        });
                      }}
                      className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1 text-xs text-zinc-100"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-0.5 block text-[10px] text-zinc-400">Key</label>
                    <input
                      type="text"
                      value={stat.key}
                      onChange={(e) =>
                        updateStat(idx, { key: sanitizeStatKey(e.target.value) })
                      }
                      className="w-full rounded border border-zinc-700 bg-zinc-950 px-2 py-1 font-mono text-[11px] text-zinc-300"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="mb-0.5 block text-[10px] text-zinc-400">Min</label>
                    <input
                      type="number"
                      value={stat.min}
                      onChange={(e) => updateStat(idx, { min: Number(e.target.value) })}
                      className="w-full rounded border border-zinc-700 bg-zinc-950 px-1.5 py-1 text-xs text-zinc-100"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="mb-0.5 block text-[10px] text-zinc-400">Max</label>
                    <input
                      type="number"
                      value={stat.max}
                      onChange={(e) => updateStat(idx, { max: Number(e.target.value) })}
                      className="w-full rounded border border-zinc-700 bg-zinc-950 px-1.5 py-1 text-xs text-zinc-100"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="mb-0.5 block text-[10px] text-zinc-400">Init</label>
                    <input
                      type="number"
                      value={stat.initial}
                      onChange={(e) => updateStat(idx, { initial: Number(e.target.value) })}
                      className="w-full rounded border border-zinc-700 bg-zinc-950 px-1.5 py-1 text-xs text-zinc-100"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-0.5 block text-[10px] text-zinc-400">Display</label>
                    <select
                      value={stat.displayMode}
                      onChange={(e) =>
                        updateStat(idx, {
                          displayMode: e.target.value as StatDisplayMode,
                        })
                      }
                      className="w-full rounded border border-zinc-700 bg-zinc-950 px-1.5 py-1 text-xs text-zinc-100"
                    >
                      <option value="bar">Bar</option>
                      <option value="inverted-bar">Inverted Bar</option>
                      <option value="currency">Currency ($)</option>
                      <option value="counter">Counter</option>
                    </select>
                  </div>
                  <div className="flex items-end gap-1 sm:col-span-2">
                    <div className="flex-1">
                      <label className="mb-0.5 block text-[10px] text-zinc-400">
                        Game Over
                      </label>
                      <select
                        value={stat.gameOverAt ?? 'none'}
                        onChange={(e) =>
                          updateStat(idx, {
                            gameOverAt: e.target.value as GameOverTrigger,
                          })
                        }
                        className="w-full rounded border border-zinc-700 bg-zinc-950 px-1.5 py-1 text-xs text-zinc-100"
                      >
                        <option value="none">None</option>
                        <option value="min">At Min</option>
                        <option value="max">At Max</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      disabled={draft.initialStats.length <= 1}
                      onClick={() => removeStat(idx)}
                      className="rounded border border-zinc-700 p-1.5 text-zinc-400 hover:border-red-500/50 hover:text-red-300 disabled:opacity-30"
                      title="Remove stat"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {draft.shellPreset === 'manuscript' && (
                    <label className="flex items-center gap-2 pt-1 text-[11px] text-zinc-400 sm:col-span-12">
                      <input
                        type="checkbox"
                        checked={Boolean(stat.triggersGlitch)}
                        onChange={(e) =>
                          updateStat(idx, { triggersGlitch: e.target.checked })
                        }
                        className="accent-emerald-400"
                      />
                      Drives Manuscript progressive distortion when below 60% and 30%
                    </label>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* 4. Starting Inventory */}
          <section className="space-y-3 border-t border-zinc-800 pt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              4. Starting Inventory
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={itemInput}
                onChange={(e) => setItemInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addInventoryItem();
                  }
                }}
                placeholder="Type an item name and press Enter..."
                className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs text-zinc-100 focus:border-emerald-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={addInventoryItem}
                className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs text-zinc-200 hover:bg-zinc-700"
              >
                Add
              </button>
            </div>
            {draft.initialInventory.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {draft.initialInventory.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-xs text-zinc-200"
                  >
                    {item}
                    <button
                      type="button"
                      onClick={() => removeInventoryItem(item)}
                      className="text-zinc-500 hover:text-red-300"
                      aria-label={`Remove ${item}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* 5. System Prompt */}
          <section className="space-y-2 border-t border-zinc-800 pt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              5. System Prompt
            </h3>
            <p className="text-[11px] text-zinc-500">
              The Shared Engine Contract (JSON schema, d20 dice rules, and anti-cliché list) is appended automatically after your prompt.
            </p>
            <textarea
              rows={7}
              value={draft.systemPrompt}
              onChange={(e) => setDraft((p) => ({ ...p, systemPrompt: e.target.value }))}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-3 font-mono text-xs leading-relaxed text-zinc-200 focus:border-emerald-400 focus:outline-none"
            />
          </section>

          {/* 6. Opening Scene */}
          <section className="space-y-3 border-t border-zinc-800 pt-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              6. Opening Scene
            </h3>
            <textarea
              rows={5}
              value={draft.openingScene.narrative}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  openingScene: { ...p.openingScene, narrative: e.target.value },
                }))
              }
              placeholder="Write 2–3 crisp opening paragraphs in second person present tense..."
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-3 text-xs leading-relaxed text-zinc-200 focus:border-emerald-400 focus:outline-none"
            />
            <div className="space-y-2">
              {draft.openingScene.choices.map((choice, idx) => (
                <div key={choice.id} className="flex items-center gap-2">
                  <span className="w-5 text-center font-mono text-xs text-zinc-500">
                    {choice.id.toUpperCase()}
                  </span>
                  <input
                    type="text"
                    value={choice.label}
                    onChange={(e) => updateChoice(idx, { label: e.target.value })}
                    placeholder={`Starter choice ${idx + 1}...`}
                    className="flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs text-zinc-100 focus:border-emerald-400 focus:outline-none"
                  />
                  <select
                    value={choice.risk}
                    onChange={(e) =>
                      updateChoice(idx, { risk: e.target.value as RiskLevel })
                    }
                    className="rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-1.5 text-xs text-zinc-200"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                  </select>
                </div>
              ))}
            </div>
          </section>

          {validationError && (
            <div className="rounded-lg border border-red-500/45 bg-red-950/35 px-3 py-2 text-xs text-red-200">
              {validationError}
            </div>
          )}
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
            disabled={isSaving}
            onClick={() => void handleSave()}
            className="rounded-lg bg-emerald-500 px-5 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : mode === 'edit' ? 'Save Changes' : 'Save Genre'}
          </button>
        </div>
      </div>
    </div>
  );
}
