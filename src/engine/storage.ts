import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  PROVIDER_PRESETS,
  createDefaultProviderStore,
  getDefaultProfileForPreset,
} from './provider';
import type {
  Choice,
  CustomGenreConfig,
  GameOverTrigger,
  GameState,
  JsonMode,
  ProviderPresetId,
  ProviderSettings,
  ProviderStore,
  ReasoningEffort,
  RiskLevel,
  ShellPreset,
  StatDefinition,
  StatDisplayMode,
} from './types';

interface SecondPersonDB extends DBSchema {
  campaigns: {
    key: string;
    value: GameState;
    indexes: { 'by-updated': number };
  };
  settings: {
    key: string;
    value: unknown;
  };
  customGenres: {
    key: string;
    value: CustomGenreConfig;
    indexes: { 'by-updated': number };
  };
}

const DB_NAME = 'second-person-db';
const DB_VERSION = 2;

let dbPromise: Promise<IDBPDatabase<SecondPersonDB>> | null = null;

function getDb(): Promise<IDBPDatabase<SecondPersonDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SecondPersonDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('campaigns')) {
          const store = db.createObjectStore('campaigns', { keyPath: 'id' });
          store.createIndex('by-updated', 'updatedAt');
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings');
        }
        if (!db.objectStoreNames.contains('customGenres')) {
          const genreStore = db.createObjectStore('customGenres', { keyPath: 'id' });
          genreStore.createIndex('by-updated', 'updatedAt');
        }
      },
    });
  }
  return dbPromise;
}

function normalizeLoadedCampaign(c: GameState): GameState {
  const legacy = c as GameState & { lastSummarizedTurn?: number };
  const summarizedUpToTurn =
    typeof c.summarizedUpToTurn === 'number'
      ? c.summarizedUpToTurn
      : typeof legacy.lastSummarizedTurn === 'number'
        ? legacy.lastSummarizedTurn
        : 0;

  return {
    ...c,
    title:
      typeof c.title === 'string' && c.title.trim()
        ? c.title
        : `${c.genreId} save`,
    flags: c.flags && typeof c.flags === 'object' ? c.flags : {},
    storySummary: typeof c.storySummary === 'string' ? c.storySummary : '',
    summarizedUpToTurn: Math.max(0, summarizedUpToTurn),
    createdAt: typeof c.createdAt === 'number' ? c.createdAt : Date.now(),
    updatedAt: typeof c.updatedAt === 'number' ? c.updatedAt : Date.now(),
  };
}

export async function listCampaigns(): Promise<GameState[]> {
  const db = await getDb();
  const all = await db.getAllFromIndex('campaigns', 'by-updated');
  return all.reverse().map(normalizeLoadedCampaign);
}

export async function getCampaign(id: string): Promise<GameState | undefined> {
  const db = await getDb();
  const found = await db.get('campaigns', id);
  return found ? normalizeLoadedCampaign(found) : undefined;
}

export async function saveCampaign(campaign: GameState): Promise<void> {
  const db = await getDb();
  await db.put('campaigns', {
    ...campaign,
    updatedAt: Date.now(),
  });
}

export async function deleteCampaign(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('campaigns', id);
}

const VALID_PRESET_IDS = new Set<ProviderPresetId>([
  'mock',
  'lmstudio',
  'ollama',
  'openrouter',
  'gemini',
  'custom',
]);

const VALID_REASONING_EFFORTS = new Set<ReasoningEffort>([
  'default',
  'none',
  'low',
  'medium',
  'high',
]);

const VALID_JSON_MODES = new Set<JsonMode>(['prompt-only', 'json_object']);

function normalizeOptionalNumber(val: unknown): number | null {
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

function normalizeProviderProfile(
  presetId: ProviderPresetId,
  raw?: Partial<ProviderSettings>
): ProviderSettings {
  const defaults = getDefaultProfileForPreset(presetId);
  if (!raw || typeof raw !== 'object') {
    return defaults;
  }

  return {
    preset: presetId,
    baseUrl: typeof raw.baseUrl === 'string' ? raw.baseUrl : defaults.baseUrl,
    model: typeof raw.model === 'string' ? raw.model : defaults.model,
    apiKey: typeof raw.apiKey === 'string' ? raw.apiKey : defaults.apiKey,
    temperature:
      typeof raw.temperature === 'number' && Number.isFinite(raw.temperature)
        ? raw.temperature
        : defaults.temperature,
    maxTokens:
      typeof raw.maxTokens === 'number' &&
      Number.isFinite(raw.maxTokens) &&
      raw.maxTokens > 0
        ? raw.maxTokens
        : defaults.maxTokens,
    reasoningEffort:
      raw.reasoningEffort && VALID_REASONING_EFFORTS.has(raw.reasoningEffort)
        ? raw.reasoningEffort
        : defaults.reasoningEffort,
    minP:
      raw.minP === undefined ? defaults.minP : normalizeOptionalNumber(raw.minP),
    topP:
      raw.topP === undefined ? defaults.topP : normalizeOptionalNumber(raw.topP),
    repeatPenalty:
      raw.repeatPenalty === undefined
        ? defaults.repeatPenalty
        : normalizeOptionalNumber(raw.repeatPenalty),
    jsonMode:
      raw.jsonMode && VALID_JSON_MODES.has(raw.jsonMode)
        ? raw.jsonMode
        : defaults.jsonMode,
    extraBodyJson:
      typeof raw.extraBodyJson === 'string'
        ? raw.extraBodyJson
        : defaults.extraBodyJson,
  };
}

export async function loadProviderStore(): Promise<ProviderStore> {
  const db = await getDb();
  const saved = await db.get('settings', 'provider');
  if (!saved || typeof saved !== 'object') {
    return createDefaultProviderStore();
  }

  const record = saved as Record<string, unknown>;

  // Modern ProviderStore format
  if (
    record.profiles &&
    typeof record.profiles === 'object' &&
    !Array.isArray(record.profiles) &&
    typeof record.activePreset === 'string' &&
    VALID_PRESET_IDS.has(record.activePreset as ProviderPresetId)
  ) {
    const rawProfiles = record.profiles as Partial<
      Record<ProviderPresetId, Partial<ProviderSettings>>
    >;
    const profiles = {} as Record<ProviderPresetId, ProviderSettings>;
    for (const preset of PROVIDER_PRESETS) {
      profiles[preset.id] = normalizeProviderProfile(
        preset.id,
        rawProfiles[preset.id]
      );
    }
    return {
      activePreset: record.activePreset as ProviderPresetId,
      profiles,
    };
  }

  // Zero-loss migration from legacy single ProviderSettings record
  const legacy = record as Partial<ProviderSettings>;
  const legacyPreset: ProviderPresetId =
    legacy.preset && VALID_PRESET_IDS.has(legacy.preset)
      ? legacy.preset
      : 'mock';

  const migrated = createDefaultProviderStore();
  migrated.activePreset = legacyPreset;
  migrated.profiles[legacyPreset] = normalizeProviderProfile(legacyPreset, legacy);
  await db.put('settings', migrated, 'provider');
  return migrated;
}

export async function saveProviderStore(store: ProviderStore): Promise<void> {
  const db = await getDb();
  await db.put('settings', store, 'provider');
}

export async function getActiveCampaignId(): Promise<string | null> {
  const db = await getDb();
  const val = await db.get('settings', 'activeCampaignId');
  return typeof val === 'string' ? val : null;
}

export async function setActiveCampaignId(id: string | null): Promise<void> {
  const db = await getDb();
  if (id === null) {
    await db.delete('settings', 'activeCampaignId');
  } else {
    await db.put('settings', id, 'activeCampaignId');
  }
}

/* ============================
   Custom Genres CRUD
   ============================ */
export function sanitizeStatKey(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
}

export function slugifyGenreTitle(title: string): string {
  const slug = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || 'custom-genre';
}

export async function listCustomGenres(): Promise<CustomGenreConfig[]> {
  const db = await getDb();
  const all = await db.getAllFromIndex('customGenres', 'by-updated');
  return all.reverse().map((g) => ({ ...g, isCustom: true }));
}

export async function saveCustomGenre(genre: CustomGenreConfig): Promise<CustomGenreConfig> {
  const db = await getDb();
  const now = Date.now();
  const record: CustomGenreConfig = {
    ...genre,
    isCustom: true,
    createdAt: genre.createdAt ?? now,
    updatedAt: now,
  };
  await db.put('customGenres', record);
  return record;
}

export async function deleteCustomGenre(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('customGenres', id);
}

/* ============================
   JSON Export / Import Helpers
   ============================ */
export function exportCampaignToJson(campaign: GameState): string {
  return JSON.stringify(
    {
      format: 'second-person-save',
      version: 1,
      exportedAt: new Date().toISOString(),
      campaigns: [campaign],
    },
    null,
    2
  );
}

export function exportAllCampaignsToJson(campaigns: GameState[]): string {
  return JSON.stringify(
    {
      format: 'second-person-save',
      version: 1,
      exportedAt: new Date().toISOString(),
      campaigns,
    },
    null,
    2
  );
}

function isValidCampaign(obj: unknown): obj is GameState {
  if (!obj || typeof obj !== 'object') return false;
  const c = obj as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    typeof c.genreId === 'string' &&
    c.genreId.trim().length > 0 &&
    typeof c.turn === 'number' &&
    typeof c.stats === 'object' &&
    c.stats !== null &&
    Array.isArray(c.inventory) &&
    Array.isArray(c.history)
  );
}

export function parseImportedSaves(rawJson: string): GameState[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }

  let candidates: unknown[] = [];
  if (parsed && typeof parsed === 'object') {
    const rec = parsed as Record<string, unknown>;
    if (Array.isArray(rec.campaigns)) {
      candidates = rec.campaigns;
    } else if (isValidCampaign(parsed)) {
      candidates = [parsed];
    }
  } else if (Array.isArray(parsed)) {
    candidates = parsed;
  }

  const validated = candidates.filter(isValidCampaign);
  if (validated.length === 0) {
    throw new Error('No valid Second Person campaigns were found in that JSON file.');
  }

  return validated.map((c) => ({
    ...normalizeLoadedCampaign(c),
    updatedAt: Date.now(),
  }));
}

export function exportGenreToJson(genre: CustomGenreConfig): string {
  const serializable: CustomGenreConfig = {
    id: genre.id,
    title: genre.title,
    subtitle: genre.subtitle,
    tagline: genre.tagline,
    description: genre.description,
    shellPreset: genre.shellPreset,
    accentColor: genre.accentColor,
    isCustom: true,
    initialStats: genre.initialStats,
    initialInventory: genre.initialInventory,
    initialFlags: genre.initialFlags ?? {},
    openingScene: genre.openingScene,
    systemPrompt: genre.systemPrompt,
    createdAt: genre.createdAt,
    updatedAt: genre.updatedAt,
  };

  return JSON.stringify(
    {
      format: 'second-person-genre',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      genre: serializable,
    },
    null,
    2
  );
}

const VALID_SHELLS = new Set<ShellPreset>([
  'terminal',
  'casefile',
  'manuscript',
  'tactical',
]);
const VALID_DISPLAY_MODES = new Set<StatDisplayMode>([
  'bar',
  'inverted-bar',
  'currency',
  'counter',
]);
const VALID_GAME_OVER = new Set<GameOverTrigger>(['min', 'max', 'none']);
const VALID_RISKS = new Set<RiskLevel>(['low', 'medium', 'high']);

export function parseImportedGenre(
  rawJson: string,
  existingIds: Set<string>
): CustomGenreConfig {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Genre file must contain a JSON object.');
  }

  const root = parsed as Record<string, unknown>;
  const rawGenre = (root.genre && typeof root.genre === 'object'
    ? root.genre
    : root) as Record<string, unknown>;

  const title = typeof rawGenre.title === 'string' ? rawGenre.title.trim() : '';
  if (!title) throw new Error('Genre is missing a valid "title".');

  const shellPreset = rawGenre.shellPreset as ShellPreset;
  if (!VALID_SHELLS.has(shellPreset)) {
    throw new Error(
      'Genre has invalid "shellPreset" (expected terminal, casefile, manuscript, or tactical).'
    );
  }

  const systemPrompt =
    typeof rawGenre.systemPrompt === 'string' ? rawGenre.systemPrompt.trim() : '';
  if (!systemPrompt) {
    throw new Error('Genre is missing a "systemPrompt".');
  }

  const openingObj = rawGenre.openingScene as Record<string, unknown> | undefined;
  const openingNarrative =
    openingObj && typeof openingObj.narrative === 'string'
      ? openingObj.narrative.trim()
      : '';
  if (!openingNarrative) {
    throw new Error('Genre is missing "openingScene.narrative".');
  }

  const rawChoices = Array.isArray(openingObj?.choices) ? openingObj.choices : [];
  const choices: Choice[] = rawChoices
    .map((c, idx): Choice | null => {
      if (!c || typeof c !== 'object') return null;
      const rec = c as Record<string, unknown>;
      const label = typeof rec.label === 'string' ? rec.label.trim() : '';
      if (!label) return null;
      const risk = VALID_RISKS.has(rec.risk as RiskLevel)
        ? (rec.risk as RiskLevel)
        : idx === 0
          ? 'low'
          : idx === 1
            ? 'medium'
            : 'high';
      const id =
        typeof rec.id === 'string' && rec.id.trim()
          ? rec.id.trim().toLowerCase()
          : ['a', 'b', 'c'][idx] ?? `c${idx + 1}`;
      return { id, label, risk };
    })
    .filter((c): c is Choice => c !== null)
    .slice(0, 4);

  if (choices.length === 0) {
    throw new Error('Genre must include at least one valid opening choice.');
  }

  const rawStats = Array.isArray(rawGenre.initialStats) ? rawGenre.initialStats : [];
  if (rawStats.length === 0) {
    throw new Error('Genre must define at least 1 stat in "initialStats".');
  }

  const initialStats: StatDefinition[] = [];
  const seenKeys = new Set<string>();
  for (let i = 0; i < Math.min(4, rawStats.length); i++) {
    const s = rawStats[i] as Record<string, unknown> | null;
    if (!s || typeof s !== 'object') continue;
    const label = typeof s.label === 'string' ? s.label.trim() : `Stat ${i + 1}`;
    const key = sanitizeStatKey(typeof s.key === 'string' ? s.key : label);
    if (!key || seenKeys.has(key)) continue;
    seenKeys.add(key);

    const min = typeof s.min === 'number' && Number.isFinite(s.min) ? s.min : 0;
    const maxRaw = typeof s.max === 'number' && Number.isFinite(s.max) ? s.max : 100;
    const max = maxRaw > min ? maxRaw : min + 100;
    const initialRaw =
      typeof s.initial === 'number' && Number.isFinite(s.initial)
        ? s.initial
        : typeof s.value === 'number' && Number.isFinite(s.value)
          ? s.value
          : min;
    const initial = Math.max(min, Math.min(max, initialRaw));
    const displayMode = VALID_DISPLAY_MODES.has(s.displayMode as StatDisplayMode)
      ? (s.displayMode as StatDisplayMode)
      : 'bar';
    const gameOverAt = VALID_GAME_OVER.has(s.gameOverAt as GameOverTrigger)
      ? (s.gameOverAt as GameOverTrigger)
      : 'none';

    initialStats.push({
      key,
      label,
      initial,
      min,
      max,
      displayMode,
      criticalThreshold:
        typeof s.criticalThreshold === 'number' && Number.isFinite(s.criticalThreshold)
          ? s.criticalThreshold
          : undefined,
      gameOverAt,
      triggersGlitch: Boolean(s.triggersGlitch),
      unit: typeof s.unit === 'string' ? s.unit : undefined,
      description: typeof s.description === 'string' ? s.description : undefined,
    });
  }

  if (initialStats.length === 0) {
    throw new Error('Genre "initialStats" contained no valid stat entries.');
  }

  let id =
    typeof rawGenre.id === 'string' && rawGenre.id.trim()
      ? slugifyGenreTitle(rawGenre.id)
      : slugifyGenreTitle(title);

  if (existingIds.has(id)) {
    let suffix = 2;
    while (existingIds.has(`${id}-${suffix}`)) {
      suffix++;
    }
    id = `${id}-${suffix}`;
  }

  const initialInventory = Array.isArray(rawGenre.initialInventory)
    ? rawGenre.initialInventory
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim())
    : [];

  const accentColor =
    typeof rawGenre.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(rawGenre.accentColor.trim())
      ? rawGenre.accentColor.trim()
      : undefined;

  const now = Date.now();
  return {
    id,
    title,
    subtitle:
      typeof rawGenre.subtitle === 'string' && rawGenre.subtitle.trim()
        ? rawGenre.subtitle.trim()
        : 'Custom Genre',
    tagline:
      typeof rawGenre.tagline === 'string' ? rawGenre.tagline.trim() : '',
    description:
      typeof rawGenre.description === 'string' ? rawGenre.description.trim() : '',
    shellPreset,
    accentColor,
    isCustom: true,
    initialStats,
    initialInventory,
    initialFlags:
      rawGenre.initialFlags && typeof rawGenre.initialFlags === 'object'
        ? (rawGenre.initialFlags as Record<string, boolean | string>)
        : {},
    openingScene: {
      narrative: openingNarrative,
      choices,
      stateDelta:
        openingObj?.stateDelta && typeof openingObj.stateDelta === 'object'
          ? (openingObj.stateDelta as CustomGenreConfig['openingScene']['stateDelta'])
          : undefined,
    },
    systemPrompt,
    createdAt: now,
    updatedAt: now,
  };
}

export function triggerJsonDownload(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
