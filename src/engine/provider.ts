import { extractAndStripReasoning, parseTurnResponse } from './parser';
import {
  buildCorrectionMessages,
  buildSummaryMessages,
  buildTurnMessages,
} from './prompt';
import { parseImportedGenre, sanitizeStatKey, slugifyGenreTitle } from './storage';
import type {
  ChatMessage,
  CustomGenreConfig,
  DiceRoll,
  GameState,
  GenreDefinition,
  ProviderPreset,
  ProviderPresetId,
  ProviderSettings,
  ProviderStore,
  StateDelta,
  TurnRecord,
  TurnResponse,
} from './types';

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: 'mock',
    label: 'Mock Mode (Built-In)',
    shortLabel: 'Mock Mode',
    baseUrl: '',
    defaultModel: 'local-stub-v1',
    requiresKey: false,
    description:
      'Deterministic offline narrator for testing all genres, dice tiers, and visual themes with zero setup.',
  },
  {
    id: 'lmstudio',
    label: 'LM Studio (Local)',
    shortLabel: 'LM Studio',
    baseUrl: 'http://localhost:1234/v1',
    defaultModel: 'local-model',
    requiresKey: false,
    description: 'Connect to LM Studio running its Local Server on port 1234.',
  },
  {
    id: 'ollama',
    label: 'Ollama (Local)',
    shortLabel: 'Ollama',
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'llama3.1:8b',
    requiresKey: false,
    description: 'Connect to Ollama OpenAI-compatible endpoint on port 11434.',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter (Cloud)',
    shortLabel: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct',
    requiresKey: true,
    description: 'Bring your own OpenRouter API key to access cloud models.',
    keyPlaceholder: 'sk-or-v1-...',
  },
  {
    id: 'gemini',
    label: 'Google Gemini (Cloud)',
    shortLabel: 'Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-2.5-flash',
    requiresKey: true,
    description: 'Bring your own Google AI Studio key using the OpenAI-compatible route.',
    keyPlaceholder: 'AIza...',
  },
  {
    id: 'custom',
    label: 'Custom Endpoint',
    shortLabel: 'Custom',
    baseUrl: 'http://localhost:8000/v1',
    defaultModel: '',
    requiresKey: false,
    description: 'Any OpenAI-compatible /chat/completions server (vLLM, llama.cpp, etc.).',
    keyPlaceholder: 'Optional API key',
  },
];

export const DEFAULT_PRESET_PROFILES: Record<ProviderPresetId, ProviderSettings> = {
  mock: {
    preset: 'mock',
    baseUrl: '',
    model: 'local-stub-v1',
    apiKey: '',
    temperature: 0.85,
    maxTokens: 2048,
    reasoningEffort: 'default',
    minP: null,
    topP: null,
    repeatPenalty: null,
    jsonMode: 'prompt-only',
    extraBodyJson: '',
  },
  lmstudio: {
    preset: 'lmstudio',
    baseUrl: 'http://localhost:1234/v1',
    model: 'local-model',
    apiKey: '',
    temperature: 0.85,
    maxTokens: 2500,
    reasoningEffort: 'low',
    minP: 0.05,
    topP: null,
    repeatPenalty: 1.08,
    jsonMode: 'prompt-only',
    extraBodyJson: '',
  },
  ollama: {
    preset: 'ollama',
    baseUrl: 'http://localhost:11434/v1',
    model: 'llama3.1:8b',
    apiKey: '',
    temperature: 0.85,
    maxTokens: 2048,
    reasoningEffort: 'default',
    minP: 0.05,
    topP: null,
    repeatPenalty: 1.08,
    jsonMode: 'prompt-only',
    extraBodyJson: '',
  },
  openrouter: {
    preset: 'openrouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'meta-llama/llama-3.3-70b-instruct',
    apiKey: '',
    temperature: 0.85,
    maxTokens: 2048,
    reasoningEffort: 'default',
    minP: null,
    topP: null,
    repeatPenalty: null,
    jsonMode: 'json_object',
    extraBodyJson: '',
  },
  gemini: {
    preset: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-2.5-flash',
    apiKey: '',
    temperature: 0.85,
    maxTokens: 2560,
    reasoningEffort: 'low',
    minP: null,
    topP: null,
    repeatPenalty: null,
    jsonMode: 'json_object',
    extraBodyJson: '',
  },
  custom: {
    preset: 'custom',
    baseUrl: 'http://localhost:8000/v1',
    model: '',
    apiKey: '',
    temperature: 0.85,
    maxTokens: 2048,
    reasoningEffort: 'default',
    minP: null,
    topP: null,
    repeatPenalty: null,
    jsonMode: 'prompt-only',
    extraBodyJson: '',
  },
};

export const DEFAULT_PROVIDER_SETTINGS: ProviderSettings = DEFAULT_PRESET_PROFILES.mock;

export function getDefaultProfileForPreset(presetId: ProviderPresetId): ProviderSettings {
  return { ...DEFAULT_PRESET_PROFILES[presetId] };
}

export function createDefaultProviderStore(): ProviderStore {
  return {
    activePreset: 'mock',
    profiles: {
      mock: getDefaultProfileForPreset('mock'),
      lmstudio: getDefaultProfileForPreset('lmstudio'),
      ollama: getDefaultProfileForPreset('ollama'),
      openrouter: getDefaultProfileForPreset('openrouter'),
      gemini: getDefaultProfileForPreset('gemini'),
      custom: getDefaultProfileForPreset('custom'),
    },
  };
}

export function getActiveProviderSettings(store: ProviderStore): ProviderSettings {
  return (
    store.profiles[store.activePreset] ??
    getDefaultProfileForPreset(store.activePreset)
  );
}

export function getPresetById(id: ProviderSettings['preset']): ProviderPreset {
  return PROVIDER_PRESETS.find((p) => p.id === id) ?? PROVIDER_PRESETS[0];
}

export function isPresetConfigured(profile: ProviderSettings): boolean {
  if (profile.preset === 'mock') return false;
  const preset = getPresetById(profile.preset);
  if (profile.apiKey.trim()) return true;
  const model = profile.model.trim();
  return Boolean(model && model !== preset.defaultModel);
}

export function isPresetReadyForQuickSwitch(
  presetId: ProviderPresetId,
  profile: ProviderSettings,
  activePreset: ProviderPresetId
): boolean {
  if (
    presetId === 'mock' ||
    presetId === 'lmstudio' ||
    presetId === 'ollama' ||
    presetId === activePreset
  ) {
    return true;
  }
  const preset = getPresetById(presetId);
  if (preset.requiresKey) {
    return Boolean(profile.apiKey.trim());
  }
  // custom endpoint
  return Boolean(profile.baseUrl.trim() && profile.model.trim());
}

export function getProviderLabel(settings: ProviderSettings): string {
  const preset = getPresetById(settings.preset);
  if (settings.preset === 'mock') return 'Mock Mode';
  return settings.model ? `${preset.shortLabel} · ${settings.model}` : preset.shortLabel;
}

function normalizeEndpoint(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  if (trimmed.endsWith('/chat/completions')) return trimmed;
  return `${trimmed}/chat/completions`;
}

function normalizeModelsEndpoint(baseUrl: string): string {
  const trimmed = baseUrl.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  const withoutChat = trimmed.replace(/\/chat\/completions$/i, '');
  if (withoutChat.endsWith('/models')) return withoutChat;
  return `${withoutChat}/models`;
}

export async function fetchAvailableModels(
  baseUrl: string,
  apiKey?: string
): Promise<string[]> {
  const endpoint = normalizeModelsEndpoint(baseUrl);
  if (!endpoint) {
    throw new Error('Base URL is required to fetch models.');
  }

  const headers: Record<string, string> = {};
  if (apiKey?.trim()) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }

  let response: Response;
  try {
    response = await fetch(endpoint, { method: 'GET', headers });
  } catch (err) {
    throw new Error(
      diagnoseFetchError(err, { ...DEFAULT_PROVIDER_SETTINGS, baseUrl })
    );
  }

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    const snippet = errorText.slice(0, 220).replace(/\s+/g, ' ').trim();
    throw new Error(
      `HTTP ${response.status}${snippet ? `: ${snippet}` : ` ${response.statusText}`}`
    );
  }

  const payload = (await response.json()) as unknown;
  let items: unknown[] = [];
  if (Array.isArray(payload)) {
    items = payload;
  } else if (
    payload &&
    typeof payload === 'object' &&
    Array.isArray((payload as { data?: unknown }).data)
  ) {
    items = (payload as { data: unknown[] }).data;
  }

  const ids = new Set<string>();
  for (const item of items) {
    if (typeof item === 'string' && item.trim()) {
      ids.add(item.trim());
    } else if (
      item &&
      typeof item === 'object' &&
      typeof (item as { id?: unknown }).id === 'string'
    ) {
      const id = (item as { id: string }).id.trim();
      if (id) ids.add(id);
    }
  }

  return Array.from(ids).sort((a, b) => a.localeCompare(b));
}

export function diagnoseFetchError(err: unknown, settings: ProviderSettings): string {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();

  const isNetworkOrCors =
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed') ||
    lower.includes('cors');

  if (isNetworkOrCors) {
    if (settings.preset === 'lmstudio' || settings.baseUrl.includes('1234')) {
      return 'Connection blocked or refused. In LM Studio, open the Local Server panel, confirm the server is started, and enable CORS.';
    }
    if (settings.preset === 'ollama' || settings.baseUrl.includes('11434')) {
      return 'Connection blocked or refused. Make sure Ollama is running and start it with OLLAMA_ORIGINS="*" (or your app origin) to allow browser requests.';
    }
    return 'Network or CORS error. Verify the endpoint URL is reachable from your browser and allows cross-origin requests.';
  }

  return msg;
}

export interface ChatCompletionOptions {
  maxTokens?: number;
  temperature?: number;
  forSummary?: boolean;
  forTest?: boolean;
  signal?: AbortSignal;
}

export interface ChatCompletionResult {
  content: string;
  reasoning?: string;
}

export function buildChatRequestBody(
  settings: ProviderSettings,
  messages: ChatMessage[],
  options?: ChatCompletionOptions
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model: settings.model.trim(),
    messages,
    temperature: options?.temperature ?? settings.temperature ?? 0.85,
    max_tokens: options?.maxTokens ?? settings.maxTokens ?? 2048,
  };

  if (options?.forSummary) {
    body.temperature = 0.2;
    body.max_tokens = 500;
    if (settings.reasoningEffort === 'high' || settings.reasoningEffort === 'medium') {
      body.reasoning_effort = 'low';
    } else if (settings.reasoningEffort === 'none' || settings.reasoningEffort === 'low') {
      body.reasoning_effort = settings.reasoningEffort;
    }
    return body;
  }

  if (options?.forTest) {
    body.temperature = options.temperature ?? 0;
    body.max_tokens = options.maxTokens ?? 64;
    if (settings.reasoningEffort === 'none' || settings.reasoningEffort === 'low') {
      body.reasoning_effort = settings.reasoningEffort;
    }
    return body;
  }

  if (settings.reasoningEffort && settings.reasoningEffort !== 'default') {
    body.reasoning_effort = settings.reasoningEffort;
  }
  if (settings.minP != null && Number.isFinite(settings.minP)) {
    body.min_p = settings.minP;
  }
  if (settings.topP != null && Number.isFinite(settings.topP)) {
    body.top_p = settings.topP;
  }
  if (settings.repeatPenalty != null && Number.isFinite(settings.repeatPenalty)) {
    body.repeat_penalty = settings.repeatPenalty;
  }
  if (settings.jsonMode === 'json_object') {
    body.response_format = { type: 'json_object' };
  }

  if (settings.extraBodyJson?.trim()) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(settings.extraBodyJson);
    } catch {
      throw new Error('Extra Request Body is not valid JSON.');
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Extra Request Body must be a JSON object.');
    }
    Object.assign(body, parsed as Record<string, unknown>);
  }

  return body;
}

export async function callChatCompletion(
  settings: ProviderSettings,
  messages: ChatMessage[],
  options?: ChatCompletionOptions
): Promise<ChatCompletionResult> {
  const endpoint = normalizeEndpoint(settings.baseUrl);
  if (!endpoint) {
    throw new Error('Base URL is required for non-Mock providers.');
  }
  if (!settings.model.trim()) {
    throw new Error('Model ID is required.');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (settings.apiKey.trim()) {
    headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
  }

  const body = buildChatRequestBody(settings, messages, options);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: options?.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    throw new Error(diagnoseFetchError(err, settings));
  }

  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    const snippet = errorText.slice(0, 220).replace(/\s+/g, ' ').trim();
    throw new Error(
      `HTTP ${response.status}${snippet ? `: ${snippet}` : ` ${response.statusText}`}`
    );
  }

  const data = (await response.json()) as {
    choices?: Array<{
      message?: {
        content?: string | null;
        reasoning_content?: string | null;
        reasoning?: string | null;
      };
    }>;
  };
  const message = data?.choices?.[0]?.message;
  const content = typeof message?.content === 'string' ? message.content : '';
  const rawReasoning =
    typeof message?.reasoning_content === 'string' && message.reasoning_content.trim()
      ? message.reasoning_content.trim()
      : typeof message?.reasoning === 'string' && message.reasoning.trim()
        ? message.reasoning.trim()
        : undefined;

  if (!content.trim()) {
    if (options?.forTest && rawReasoning) {
      return { content: '', reasoning: rawReasoning };
    }
    if (rawReasoning) {
      throw new Error(
        'Response truncated during reasoning — try increasing Max Output Tokens.'
      );
    }
    throw new Error(
      'Provider returned an unexpected response payload (missing message content).'
    );
  }

  return { content, reasoning: rawReasoning };
}

export async function testConnection(settings: ProviderSettings): Promise<{
  ok: boolean;
  message: string;
  latencyMs: number;
  hint?: string;
}> {
  const start = performance.now();
  if (settings.preset === 'mock') {
    await new Promise((r) => setTimeout(r, 180));
    return {
      ok: true,
      message: 'Mock Mode is active and ready. No external endpoint required.',
      latencyMs: Math.round(performance.now() - start),
    };
  }

  try {
    await callChatCompletion(
      settings,
      [
        { role: 'system', content: 'Respond with the single word OK.' },
        { role: 'user', content: 'Ping' },
      ],
      { maxTokens: 64, temperature: 0, forTest: true }
    );
    return {
      ok: true,
      message: `Connected to ${settings.model || 'endpoint'}.`,
      latencyMs: Math.round(performance.now() - start),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Connection failed.';
    const isCorsHint =
      message.toLowerCase().includes('cors') ||
      message.toLowerCase().includes('lm studio') ||
      message.toLowerCase().includes('ollama');
    return {
      ok: false,
      message: isCorsHint ? 'Could not reach the endpoint from the browser.' : message,
      latencyMs: Math.round(performance.now() - start),
      hint: isCorsHint ? message : undefined,
    };
  }
}

/* =========================================
   DETERMINISTIC MOCK NARRATOR (Zero Setup)
   ========================================= */
function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function generateMockTurn(
  genre: GenreDefinition,
  state: GameState,
  actionText: string,
  diceRoll: DiceRoll
): TurnResponse {
  const nextTurn = state.turn + 1;
  const seed = hashString(`${genre.id}:${nextTurn}:${actionText}:${diceRoll.die}`);
  const isFailure =
    diceRoll.tier === 'Critical Failure' || diceRoll.tier === 'Failure';
  const isPartial = diceRoll.tier === 'Partial Success';
  const isCrit = diceRoll.tier === 'Critical Success';

  if (genre.id === 'orbital-decay') {
    const scenes = [
      {
        lead: `You commit to "${actionText}" inside the drifting spine of the *Kestrel-9*. Frost needles swirl out of your suit vent as the bulkhead answers with a slow metallic groan.`,
        good: `The auxiliary bus snaps green across your wrist HUD. Beyond the pressure iris, a sealed salvage locker slides free of its iced track, revealing a cold-packed reserve cell still blinking amber.`,
        partial: `You clear the jam, though a sharp arc jumps the conduit and scorches your glove seam. The corridor opens, but your suit scrubber climbs half a notch louder.`,
        bad: `A sheared bolt whips free under decompression torque and clips the forward bulkhead. Warning strobes bleed red across the deck while reserve valves hiss to compensate for the drop.`,
        choices: [
          { id: 'a', label: 'Seal the bulkhead valve and check telemetry', risk: 'low' as const },
          { id: 'b', label: 'Siphon power from the salvage locker relay', risk: 'medium' as const },
          { id: 'c', label: 'Cut straight into the reactor access shaft', risk: 'high' as const },
        ],
        item: 'Reserve Fuel Cell',
        flag: 'aft_iris_open',
      },
      {
        lead: `Moving along the zero-G tether line, you execute "${actionText}". Dust and detached insulation glitter in your headlamp cone like suspended brass.`,
        good: `Your telemetry catches the drift pattern before the hull rotates. You lock the magnetic boots onto a solid rib and pull a clean data core from the flight recorder bay.`,
        partial: `You snag the recorder housing just as the hull torque rolls the corridor sideways. The housing holds, though your O2 manifold vents a short panicked burst.`,
        bad: `The tether anchor slips half a meter and slams your shoulder against an exposed strut. The micro-fracture sensor chirps in amber as pressure bleeds from the forward bay.`,
        choices: [
          { id: 'a', label: 'Patch the seam and log the hull stress', risk: 'low' as const },
          { id: 'b', label: 'Decode the flight recorder on suit power', risk: 'medium' as const },
          { id: 'c', label: 'Override the docking clamps manually', risk: 'high' as const },
        ],
        item: 'Corrupted Flight Core',
        flag: 'flight_core_found',
      },
    ];
    const scene = scenes[seed % scenes.length];
    const outcomeParagraph =
      isFailure ? scene.bad : isPartial ? scene.partial : scene.good;
    const closing = isCrit
      ? 'Better still, the bypass clears a secondary conduit and stabilizes your reserve bank.'
      : 'Above your boots, the wreck settles into a different angle against the sunline. You have minutes before the thermal shift stresses the seals again.';

    const delta: StateDelta = {
      stats: isFailure
        ? { hull: -12, o2: -9, power: -6 }
        : isPartial
          ? { hull: -4, o2: -7, power: -3 }
          : isCrit
            ? { hull: 4, o2: -2, power: 10 }
            : { o2: -4, power: 5 },
      addItems: !isFailure && !state.inventory.includes(scene.item) ? [scene.item] : [],
      removeItems: [],
      setFlags: { [scene.flag]: !isFailure },
    };

    return {
      narrative: `${scene.lead}\n\n${outcomeParagraph}\n\n${closing}`,
      choices: scene.choices,
      stateDelta: delta,
    };
  }

  if (genre.id === 'dead-letter') {
    const scenes = [
      {
        lead: `You decide to "${actionText}". Rain ticks hard against the transom glass while the neon outside smears red across the wet linoleum.`,
        good: `The gamble lands quiet and clean. Under the blotter you find a pawn ticket stamped three nights before the harbor fire, written in the same slanted ink as the envelope in your coat.`,
        partial: `You get the name you came for, but someone in the hall heard your heels stop. A cigarette stub is still warm beside the stairwell door, and your margin for discretion just narrowed.`,
        bad: `The hinge screams louder than you expected. A shadow shifts behind the frosted glass, followed by the crisp click of a rotary dial turning toward precinct numbers.`,
        choices: [
          { id: 'a', label: 'Quietly pocket the lead and slip out the alley', risk: 'low' as const },
          { id: 'b', label: 'Question the night clerk with a folded bill', risk: 'medium' as const },
          { id: 'c', label: 'Confront the shadow behind the frosted door', risk: 'high' as const },
        ],
        item: 'Harbor Pawn Ticket',
        flag: 'pawn_ticket_logged',
      },
      {
        lead: `You press on with "${actionText}". The radiator knocks like a nervous witness as smoke hangs low over the mahogany desk.`,
        good: `The clue snaps into place. A telephone exchange number circles the margin of an old shipping ledger—someone moved the crate through Pier 14 before the ink was dry.`,
        partial: `You piece together half the ledger before footsteps pause at the landing. You fold the torn sheet into your cuff, though the night watch won't forget your face.`,
        bad: `The drawer sticks and the desk lamp tips with a hollow crack. By the time you steady it, the street below has gone conspicuously quiet—a siren wailing two blocks east.`,
        choices: [
          { id: 'a', label: 'Duck into the back booth and check your notes', risk: 'low' as const },
          { id: 'b', label: 'Trace the Pier 14 exchange from the payphone', risk: 'medium' as const },
          { id: 'c', label: 'Break into the locked dockmaster ledger office', risk: 'high' as const },
        ],
        item: 'Torn Shipping Ledger',
        flag: 'pier_14_lead',
      },
    ];
    const scene = scenes[seed % scenes.length];
    const outcomeParagraph =
      isFailure ? scene.bad : isPartial ? scene.partial : scene.good;
    const closing = isCrit
      ? 'You even recover a crisp twenty slipped behind the false backing—quiet money for a loud night.'
      : 'The city keeps its receipts, even the ones somebody tried to burn.';

    const delta: StateDelta = {
      stats: isFailure
        ? { composure: -12, heat: 16, cash: -10 }
        : isPartial
          ? { composure: -5, heat: 8 }
          : isCrit
            ? { composure: 8, heat: -5, cash: 20 }
            : { composure: 3, heat: 2, cash: -5 },
      addItems: !isFailure && !state.inventory.includes(scene.item) ? [scene.item] : [],
      removeItems: [],
      setFlags: { [scene.flag]: !isFailure },
    };

    return {
      narrative: `${scene.lead}\n\n${outcomeParagraph}\n\n${closing}`,
      choices: scene.choices,
      stateDelta: delta,
    };
  }

  if (genre.id === 'thin-veil') {
    // thin-veil (Cosmic Horror) — intentionally drains Lucidity steadily so users can observe <60% and <30% effects
    const scenes = [
      {
        lead: `You attempt to "${actionText}". The salt air inside the house holds no wind, yet the candle flame leans steadily toward the east wall.`,
        good: `You hold your gaze steady long enough to see the geometry for what it is: a chalk notation hidden beneath peeling varnish, dating back to the winter your grandfather stopped sending letters.`,
        partial: `You uncover the inscription, though the angles refuse to flatten when you blink. For three seconds you could swear the floorboards breathed once beneath your heels.`,
        bad: `The silence snaps taut like wire. In the corner of your vision, the doorway appears a handspan taller than it was a moment ago—and a faint, patient knocking answers from the cellar side.`,
        choices: [
          { id: 'a', label: 'Close your eyes and recite a steady memory', risk: 'low' as const },
          { id: 'b', label: 'Copy the chalk angles into the ledger', risk: 'medium' as const },
          { id: 'c', label: 'Unlatch the cellar door and look down', risk: 'high' as const },
        ],
        item: 'Rubbing of the East Sign',
        flag: 'east_wall_marked',
      },
      {
        lead: `You proceed to "${actionText}". Somewhere below the tide-line, the harbor bell tolls once—then stops short of the echo.`,
        good: `Your lamp catches a dry brass key wedged inside the wainscoting. Whatever lived behind the mortar left no dust, only a cold rim of brine along the groove.`,
        partial: `You claim the key, though the metal burns painfully cold against your palm. The ledger pages behind you rustle open to a page in handwriting uncomfortably close to your own.`,
        bad: `The compass needle spins twice and freezes straight down into the wood. A whisper—too low to place, too close to ignore—threads along the baseboard until your pulse hammers in your throat.`,
        choices: [
          { id: 'a', label: 'Step back toward the lit threshold', risk: 'low' as const },
          { id: 'b', label: 'Compare the ledger ink to the new marks', risk: 'medium' as const },
          { id: 'c', label: 'Press your ear flat against the salt-stained door', risk: 'high' as const },
        ],
        item: 'Brine-Pitted Key',
        flag: 'cellar_key_found',
      },
    ];
    const scene = scenes[seed % scenes.length];
    const outcomeParagraph =
      isFailure ? scene.bad : isPartial ? scene.partial : scene.good;
    const closing = isCrit
      ? 'A rare stillness settles in the room—as if the house, for this heartbeat, chose to let you pass.'
      : 'The ink in your grandfather’s margin seems slightly darker than it did a turn ago.';

    const delta: StateDelta = {
      stats: isFailure
        ? { lucidity: -18, vitality: -10, resolve: -12 }
        : isPartial
          ? { lucidity: -14, resolve: -4 }
          : isCrit
            ? { lucidity: -6, resolve: 8, vitality: 4 }
            : { lucidity: -10, resolve: 2 },
      addItems: !isFailure && !state.inventory.includes(scene.item) ? [scene.item] : [],
      removeItems: [],
      setFlags: { [scene.flag]: true },
    };

    return {
      narrative: `${scene.lead}\n\n${outcomeParagraph}\n\n${closing}`,
      choices: scene.choices,
      stateDelta: delta,
    };
  }

  if (genre.id === 'black-wake') {
    const scenes = [
      {
        lead: `From the Conn under red battle lights, you order "${actionText}". The Pilot acknowledges with a crisp repeat-back as the fly-by-wire planes settle Halcyon smoothly beneath the sonic layer.`,
        good: `'Conn, Sonar—bearing rate shift on Sierra-One, now two-eight-eight, drawing left zero-point-four degrees per minute.' Your FTOW locks the leg into AN/BYG-1 and calls out the Ekelund convergence: range is resolving near 6,400 yards. Contact promoted to Master-One—a quieted nuclear plant hovering over the transatlantic fiber trunk.`,
        partial: `The TB-29A stays quiet enough to hold the 50-hertz plant tonal, though Sierra-Two's twin-screw broadband wash bleeds across the north quadrant and degrades the bearing rate. You have a loose TMA ellipse, not yet a firing-point track.`,
        bad: `A momentary trim-pump surge thumps forward through the hull frame as you clear the turn. Seconds later, Sonar snaps into the 21MC: 'Conn, Sonar—active chirp, bearing two-eight-nine, probable mid-frequency intercept! Sounds like Sierra-One just swung into a baffle-clear and heard us.'`,
        choices: [
          { id: 'a', label: 'Order Pilot slow to 3 knots and stay below the layer to refine Master-One passively', risk: 'low' as const },
          { id: 'b', label: 'Come right 60 degrees for a second TMA cross-leg while monitoring DEMON blade rates', risk: 'medium' as const },
          { id: 'c', label: 'Shift depth above the layer to 150 feet and prep photonics mast #1 for an ESM sweep', risk: 'high' as const },
        ],
        item: 'BYG-1 TMA Solution (Master-1)',
        flag: 'master_1_solution',
      },
      {
        lead: `You execute "${actionText}". In the dim red glow of Control, the COW tracks depth-to-layer margin while the EOOW confirms Maneuvering is holding steady on ultra-quiet.`,
        good: `The Floating Wire Antenna streams clean beneath the winter thermocline and pulls down the VLF broadcast with zero surface exposure. SUBLANT tasking confirms EMCON stays tight: trail Master-One passively, verify any seabed activity, and do not flood Mk 48 tubes without hostile intent.`,
        partial: `You capture the priority message group before a low-frequency fade drops the tail end of the traffic. Control logs the updated ROE posture, though the antenna drag nudged your towed array slightly off its optimal horizontal trim.`,
        bad: `A pressure-hull valve transient pops faintly in Maneuvering during the evolution. On the LOFAR waterfall, Sierra-One's 50-hertz line abruptly shifts frequency—a probable *Yasen-M* or GUGI host boat cutting speed to transition dead quiet and listen back down your bearing.`,
        choices: [
          { id: 'a', label: 'Hold course at 4 knots ultra-quiet and let the cold eddy stabilize the acoustic picture', risk: 'low' as const },
          { id: 'b', label: 'Cross-check Sierra-One narrowband harmonics against the TB-29A LOFAR gram', risk: 'medium' as const },
          { id: 'c', label: 'Prep for a rapid PD HDR mast SATCOM burst after clearing baffles at 150 feet', risk: 'high' as const },
        ],
        item: 'VLF Broadcast Copy (SUBLANT)',
        flag: 'vlf_copy_complete',
      },
      {
        lead: `You pass the order: "${actionText}". Watchstanders relay acknowledgments quietly across the 21MC while the XBT trace curves sharply across the plotting board.`,
        good: `Sonar confirms all clear around the stern arc after the baffle clear. FTOW's DEMON readout isolates a slow seven-blade harmonic and a faint metallic decoupling transient—enough evidence to support positive classification under the SUBLANT ROE card without compromising EMCON.`,
        partial: `The turn clears your baffles cleanly, though flow noise briefly masks Sierra-Two's closing bearing rate. Your watch team regains the line after two minutes, leaving a slightly wider uncertainty box on the BYG-1 plot.`,
        bad: `Your speed crosses cavitation margin during the climb toward the layer. The towed array washes out in broadband flow noise, and a sharp knuckle-decoy transient blooms off bearing 290 as the Russian CO executes a textbook counter-detection dive.`,
        choices: [
          { id: 'a', label: 'Slow to bare steerageway, re-rig ultra-quiet, and re-acquire on the bow array', risk: 'low' as const },
          { id: 'b', label: 'Conduct an all-around deep-to-PD sonar sweep at 150 feet before deciding on ESM', risk: 'medium' as const },
          { id: 'c', label: 'Flood and equalize Tubes 1 and 2 as a defensive Mk 48 ADCAP Mod 7 precaution', risk: 'high' as const },
        ],
        item: 'DEMON Blade-Rate Plot',
        flag: 'baffles_cleared',
      },
    ];
    const scene = scenes[seed % scenes.length];
    const outcomeParagraph =
      isFailure ? scene.bad : isPartial ? scene.partial : scene.good;
    const closing = isCrit
      ? 'Control stays dead quiet—the Sonar Sup taps his console with a tight nod: textbook passive geometry, zero counter-detection.'
      : 'Sixty feet below the winter sonic layer depth, patience is the only weapon that does not announce your bearing.';

    const delta: StateDelta = {
      stats: isFailure
        ? { stealth: -16, readiness: -10, escalation: 18 }
        : isPartial
          ? { stealth: -8, readiness: -4, escalation: 9 }
          : isCrit
            ? { stealth: 6, readiness: 4, escalation: -6 }
            : { stealth: -3, readiness: -2, escalation: 4 },
      addItems: !isFailure && !state.inventory.includes(scene.item) ? [scene.item] : [],
      removeItems: [],
      setFlags: { [scene.flag]: !isFailure },
    };

    return {
      narrative: `${scene.lead}\n\n${outcomeParagraph}\n\n${closing}`,
      choices: scene.choices,
      stateDelta: delta,
    };
  }

  // Dynamic mock response for any custom or forked genre
  const dynamicStats: Record<string, number> = {};
  for (const s of genre.initialStats) {
    const span = Math.max(10, s.max - s.min);
    const step = Math.max(1, Math.round(span * 0.08));
    const isInverted = s.displayMode === 'inverted-bar';
    if (isFailure) {
      dynamicStats[s.key] = isInverted ? step * 2 : -step * 2;
    } else if (isPartial) {
      dynamicStats[s.key] = isInverted ? step : -step;
    } else if (isCrit) {
      dynamicStats[s.key] = isInverted ? -step : step;
    } else {
      dynamicStats[s.key] = isInverted ? 0 : -Math.max(1, Math.round(step * 0.5));
    }
  }

  const outcomeLine = isFailure
    ? 'The attempt breaks against an unforeseen snag, forcing you back a step with less margin than you started.'
    : isPartial
      ? 'You gain ground, though not cleanly—something shifts in the background and narrows your options.'
      : isCrit
        ? 'The move lands decisively. For the first time in hours, leverage tilts sharply in your favor.'
        : 'You clear the obstacle cleanly and uncover a tighter thread running beneath the surface.';

  return {
    narrative: `In **${genre.title}**, you follow through on "${actionText}".\n\n${outcomeLine}\n\nYour readings update immediately as the scene settles into its next beat.`,
    choices: [
      { id: 'a', label: 'Hold position and check your readings', risk: 'low' },
      { id: 'b', label: 'Push further down the current lead', risk: 'medium' },
      { id: 'c', label: 'Force a breakthrough before conditions turn', risk: 'high' },
    ],
    stateDelta: {
      stats: dynamicStats,
      addItems: [],
      removeItems: [],
      setFlags: { [`turn_${nextTurn}_resolved`]: !isFailure },
    },
  };
}

export async function generateTurn(
  settings: ProviderSettings,
  genre: GenreDefinition,
  state: GameState,
  actionText: string,
  diceRoll: DiceRoll,
  signal?: AbortSignal
): Promise<TurnResponse> {
  if (settings.preset === 'mock') {
    // Brief pause so loading states and dice toast read cleanly
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(resolve, 420);
      if (signal) {
        if (signal.aborted) {
          clearTimeout(timer);
          reject(new DOMException('Request cancelled.', 'AbortError'));
          return;
        }
        signal.addEventListener(
          'abort',
          () => {
            clearTimeout(timer);
            reject(new DOMException('Request cancelled.', 'AbortError'));
          },
          { once: true }
        );
      }
    });
    return generateMockTurn(genre, state, actionText, diceRoll);
  }

  const messages = buildTurnMessages(genre, state, actionText, diceRoll);
  const firstResult = await callChatCompletion(settings, messages, { signal });
  const firstParse = parseTurnResponse(firstResult.content, genre);
  if (firstParse.ok) {
    const combinedReasoning = [firstResult.reasoning, firstParse.reasoning]
      .filter(Boolean)
      .join('\n\n');
    return {
      ...firstParse.data,
      ...(combinedReasoning ? { reasoning: combinedReasoning } : {}),
    };
  }

  // One automatic corrective retry for malformed model JSON
  const retryMessages = buildCorrectionMessages(
    messages,
    firstResult.content,
    firstParse.error
  );
  const retryResult = await callChatCompletion(settings, retryMessages, { signal });
  const retryParse = parseTurnResponse(retryResult.content, genre);
  if (retryParse.ok) {
    const combinedReasoning = [retryResult.reasoning, retryParse.reasoning]
      .filter(Boolean)
      .join('\n\n');
    return {
      ...retryParse.data,
      ...(combinedReasoning ? { reasoning: combinedReasoning } : {}),
    };
  }

  throw new Error(
    `Model returned invalid JSON twice. Last error: ${retryParse.error}`
  );
}

function extractKeyEventsFromLedger(ledger: string): string[] {
  const match = ledger.match(/KEY EVENTS:\s*([\s\S]*?)(?:\n[A-Z ]+:|$)/);
  if (!match || !match[1]) return [];
  return match[1]
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('-'));
}

function buildMockStoryLedger(
  previousSummary: string,
  turnsToCompress: TurnRecord[],
  activeFlags: Record<string, boolean | string>,
  genreTitle: string
): string {
  const priorEvents = extractKeyEventsFromLedger(previousSummary);
  const newEvents = turnsToCompress.map((t) => {
    const outcome = t.diceRoll ? t.diceRoll.tier : 'Opening';
    const action = t.actionText.length > 60 ? `${t.actionText.slice(0, 57)}...` : t.actionText;
    return `- Turn ${t.turn}: ${action} (${outcome})`;
  });
  const mergedEvents = [...priorEvents, ...newEvents].slice(-10);

  const flagEntries = Object.entries(activeFlags);
  const established =
    flagEntries.length > 0
      ? flagEntries.map(([k, v]) => `- ${k} = ${String(v)}`)
      : ['- No confirmed flags recorded yet.'];

  const lastTurn = turnsToCompress[turnsToCompress.length - 1];
  const locationLine =
    genreTitle === 'Orbital Decay'
      ? 'MV Kestrel — forward salvage corridor'
      : genreTitle === 'Dead Letter'
        ? 'Rain-slicked harbor district (1947)'
        : genreTitle === 'Black Wake'
          ? 'USS Halcyon (SSN-814) — GIUK Gap, 420 ft below layer'
          : 'Alder Reach pumping house';

  return [
    'CURRENT LOCATION:',
    `${locationLine} (as of Turn ${lastTurn ? lastTurn.turn : 0})`,
    '',
    'KEY EVENTS:',
    ...mergedEvents,
    '',
    'NPCS:',
    '- None confirmed in compressed batch.',
    '',
    'OPEN THREADS:',
    `- Continue investigating active leads beyond Turn ${lastTurn ? lastTurn.turn : 0}.`,
    '',
    'ESTABLISHED FACTS:',
    ...established,
  ].join('\n');
}

export async function summarizeHistory(
  settings: ProviderSettings,
  previousSummary: string,
  turnsToCompress: TurnRecord[],
  activeFlags: Record<string, boolean | string>,
  genreTitle: string
): Promise<string> {
  if (turnsToCompress.length === 0) {
    return previousSummary;
  }

  if (settings.preset === 'mock') {
    await new Promise((r) => setTimeout(r, 120));
    return buildMockStoryLedger(
      previousSummary,
      turnsToCompress,
      activeFlags,
      genreTitle
    );
  }

  const messages = buildSummaryMessages(
    previousSummary,
    turnsToCompress,
    activeFlags,
    genreTitle
  );
  const res = await callChatCompletion(settings, messages, {
    forSummary: true,
  });

  // Strip reasoning blocks and accidental markdown fences
  return extractAndStripReasoning(res.content)
    .cleaned.replace(/^```(?:text|markdown)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

/* =========================================
   DRAFT CUSTOM GENRE FROM PREMISE
   ========================================= */
function buildMockDraftGenre(premise: string): CustomGenreConfig {
  const lower = premise.toLowerCase();
  const isSub =
    lower.includes('sub') ||
    lower.includes('cold war') ||
    lower.includes('barents') ||
    lower.includes('ocean');
  const now = Date.now();

  if (isSub) {
    return {
      id: 'iron-depth',
      title: 'Iron Depth',
      subtitle: '1982 Cold War Submarine Thriller',
      tagline: 'Four hundred meters under the Barents ice, silence is armor.',
      description:
        'Command a damaged diesel-electric listening boat running silent beneath a hostile surface fleet.',
      shellPreset: 'tactical',
      accentColor: '#ef4444',
      isCustom: true,
      initialStats: [
        {
          key: 'hull',
          label: 'Hull Integrity',
          initial: 80,
          min: 0,
          max: 100,
          displayMode: 'bar',
          criticalThreshold: 25,
          gameOverAt: 'min',
          unit: '%',
        },
        {
          key: 'noise',
          label: 'Acoustic Signature',
          initial: 20,
          min: 0,
          max: 100,
          displayMode: 'inverted-bar',
          criticalThreshold: 75,
          gameOverAt: 'max',
          unit: '%',
        },
        {
          key: 'battery',
          label: 'Battery Reserve',
          initial: 68,
          min: 0,
          max: 100,
          displayMode: 'bar',
          criticalThreshold: 20,
          gameOverAt: 'min',
          unit: '%',
        },
      ],
      initialInventory: [
        'Cipher Book (One-Time Pad)',
        'Grease Pencil & Hydro Chart',
        'Emergency Breathing Canister',
      ],
      initialFlags: { silent_running: true },
      systemPrompt: `## GENRE: IRON DEPTH (1982 Cold War Submarine Thriller)
Setting: November 1982 beneath the Barents Sea. You are the watch officer aboard a crippled reconnaissance submarine dodging surface destroyers.

VOICE & TONE:
- Taut, technical, claustrophobic. Condensation dripping on sonar dials, diesel oil, red battle lanterns, clipped naval brevity.
- Zero Hollywood heroics. Sound carries forever underwater; every wrench drop is a death sentence.

STAT RULES:
- \`hull\`: Pressure-hull strength. Drops on depth excursions or depth-charge shockwaves.
- \`noise\`: Acoustic signature (0 is silent, 100 is pinged and hunted). Rises on machinery use or panic.
- \`battery\`: Remaining submerged power. Drops every turn you avoid surfacing.`,
      openingScene: {
        narrative:
          "Red emergency bulbs glow dimly over the plotting table. Four hundred meters above the pack ice, a surface frigate's active sonar sweeps again—a metallic chime that rings through the steel deck plates beneath your boots.\n\nThe port ballast manifold is weeping cold seawater into the bilge, and the hydrophone operator holds up two fingers: another screw bearing south-southeast. Your dive watch ticks steadily toward battery depletion.",
        choices: [
          { id: 'a', label: 'Cut ventilation fans and drift dead in the thermal layer', risk: 'low' },
          { id: 'b', label: 'Send a machinist forward to tighten the weeping valve', risk: 'medium' },
          { id: 'c', label: 'Drop a decoy canister and kick ahead full to break contact', risk: 'high' },
        ],
        stateDelta: { stats: {}, addItems: [], removeItems: [], setFlags: { sonar_ping: true } },
      },
      createdAt: now,
      updatedAt: now,
    };
  }

  const shortTitle = premise.trim().split(/\s+/).slice(0, 3).join(' ') || 'Custom Story';
  const title = shortTitle.charAt(0).toUpperCase() + shortTitle.slice(1);
  return {
    id: slugifyGenreTitle(title),
    title,
    subtitle: 'Custom Interactive Fiction',
    tagline: premise.trim().slice(0, 90) || 'A custom world drafted from your premise.',
    description: premise.trim() || 'An original interactive story created in the Genre Builder.',
    shellPreset: lower.includes('horror') || lower.includes('ghost') || lower.includes('manor')
      ? 'manuscript'
      : lower.includes('detective') || lower.includes('noir') || lower.includes('mystery')
        ? 'casefile'
        : 'terminal',
    accentColor: '#fbbf24',
    isCustom: true,
    initialStats: [
      {
        key: sanitizeStatKey('composure'),
        label: 'Composure',
        initial: 80,
        min: 0,
        max: 100,
        displayMode: 'bar',
        criticalThreshold: 25,
        gameOverAt: 'min',
        triggersGlitch: true,
        unit: '%',
      },
      {
        key: sanitizeStatKey('threat'),
        label: 'Threat',
        initial: 20,
        min: 0,
        max: 100,
        displayMode: 'inverted-bar',
        criticalThreshold: 75,
        gameOverAt: 'max',
        unit: '%',
      },
      {
        key: sanitizeStatKey('supplies'),
        label: 'Supplies',
        initial: 5,
        min: 0,
        max: 20,
        displayMode: 'counter',
        criticalThreshold: 1,
        gameOverAt: 'none',
      },
    ],
    initialInventory: ['Field Journal', 'Tarnished Key', 'Flashlight'],
    initialFlags: { scene_started: true },
    systemPrompt: `## GENRE: ${title.toUpperCase()}
Setting: ${premise.trim()}

VOICE & TONE:
- Grounded, vivid, present-tense second person. Anchor scenes in concrete sensory details.
- Avoid melodrama and clichés; let stakes emerge naturally from consequences.

STAT RULES:
- \`composure\`: Focus and nerve. Drops on setbacks or frightening discoveries.
- \`threat\`: Escalating danger (0 is safe, 100 is overwhelmed).
- \`supplies\`: Expendable resources carried in the field.`,
    openingScene: {
      narrative: `You arrive at the threshold of a world defined by one promise: ${premise.trim()}. The details settle around you sharply—cold light, distant movement, and a silence that feels carefully arranged.\n\nBefore you lies the first concrete complication, waiting to see whether you step softly or force the door open.`,
      choices: [
        { id: 'a', label: 'Observe the immediate surroundings before moving', risk: 'low' },
        { id: 'b', label: 'Approach the closest landmark and inspect it', risk: 'medium' },
        { id: 'c', label: 'Commit boldly and announce your presence', risk: 'high' },
      ],
      stateDelta: { stats: {}, addItems: [], removeItems: [], setFlags: { drafted: true } },
    },
    createdAt: now,
    updatedAt: now,
  };
}

export async function draftGenreFromPremise(
  settings: ProviderSettings,
  premise: string
): Promise<CustomGenreConfig> {
  const trimmed = premise.trim();
  if (!trimmed) {
    throw new Error('Enter a premise first before generating a genre draft.');
  }

  if (settings.preset === 'mock') {
    await new Promise((r) => setTimeout(r, 380));
    return buildMockDraftGenre(trimmed);
  }

  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: `You design custom interactive fiction genres for Second Person.
Given a user premise, respond with ONLY a single valid JSON object (no markdown fences, no commentary) using this exact structure:
{
  "title": "Short evocative title (2-4 words)",
  "subtitle": "Subgenre label",
  "tagline": "One-sentence hook",
  "description": "One-sentence description of the experience",
  "shellPreset": "terminal | casefile | manuscript | tactical",
  "accentColor": "#hexcolor",
  "initialStats": [
    {
      "key": "lowercase_snake_case",
      "label": "Human Label",
      "initial": 75,
      "min": 0,
      "max": 100,
      "displayMode": "bar | inverted-bar | currency | counter",
      "criticalThreshold": 25,
      "gameOverAt": "min | max | none",
      "triggersGlitch": false
    }
  ],
  "initialInventory": ["Item 1", "Item 2", "Item 3"],
  "systemPrompt": "Multi-line prompt covering Setting, Voice & Tone, and Stat Rules.",
  "openingScene": {
    "narrative": "2 crisp paragraphs in second person present tense.",
    "choices": [
      { "id": "a", "label": "Low risk concrete action", "risk": "low" },
      { "id": "b", "label": "Medium risk concrete action", "risk": "medium" },
      { "id": "c", "label": "High risk concrete action", "risk": "high" }
    ]
  }
}
Provide exactly 3 distinct stats.`,
    },
    {
      role: 'user',
      content: `PREMISE: ${trimmed}`,
    },
  ];

  const res = await callChatCompletion(settings, messages, {
    temperature: 0.7,
    maxTokens: Math.max(1100, settings.maxTokens || 2048),
  });

  const stripped = extractAndStripReasoning(res.content)
    .cleaned.replace(/```(?:json)?\s*/gi, '')
    .replace(/\s*```/g, '')
    .trim();
  const start = stripped.indexOf('{');
  const end = stripped.lastIndexOf('}');
  if (start === -1 || end <= start) {
    throw new Error('Model did not return a valid JSON genre object.');
  }

  return parseImportedGenre(stripped.slice(start, end + 1), new Set());
}
