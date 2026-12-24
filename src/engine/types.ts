import type { ComponentType } from 'react';

export type RiskLevel = 'low' | 'medium' | 'high';

export type OutcomeTier =
  | 'Critical Failure'
  | 'Failure'
  | 'Partial Success'
  | 'Success'
  | 'Critical Success';

export type ShellPreset = 'terminal' | 'casefile' | 'manuscript' | 'tactical';

export type StatDisplayMode = 'bar' | 'inverted-bar' | 'currency' | 'counter';

export type GameOverTrigger = 'min' | 'max' | 'none';

export type ReasoningEffort = 'default' | 'none' | 'low' | 'medium' | 'high';

export type JsonMode = 'prompt-only' | 'json_object';

export interface DiceRoll {
  die: number;
  risk: RiskLevel;
  threshold: number;
  tier: OutcomeTier;
  isCustomAction: boolean;
  timestamp: number;
}

export interface Choice {
  id: string;
  label: string;
  risk: RiskLevel;
}

export interface StateDelta {
  stats?: Record<string, number>;
  addItems?: string[];
  removeItems?: string[];
  setFlags?: Record<string, boolean | string>;
}

export interface TurnResponse {
  narrative: string;
  choices: Choice[];
  stateDelta: StateDelta;
  reasoning?: string;
}

export interface TurnEntry {
  turn: number;
  actionText: string;
  actionSource: 'opening' | 'choice' | 'custom';
  diceRoll?: DiceRoll;
  narrative: string;
  choices: Choice[];
  stateDelta?: StateDelta;
  reasoning?: string;
  timestamp: number;
}

export type TurnRecord = TurnEntry;

export interface StatDefinition {
  key: string;
  label: string;
  initial: number;
  min: number;
  max: number;
  displayMode: StatDisplayMode;
  criticalThreshold?: number;
  gameOverAt?: GameOverTrigger;
  triggersGlitch?: boolean;
  unit?: string;
  description?: string;
}

export interface GameState {
  id: string;
  title: string;
  genreId: string;
  turn: number;
  stats: Record<string, number>;
  inventory: string[];
  flags: Record<string, boolean | string>;
  storySummary: string;
  summarizedUpToTurn: number;
  history: TurnEntry[];
  isGameOver?: boolean;
  gameOverReason?: string;
  createdAt: number;
  updatedAt: number;
}

export type ProviderPresetId =
  | 'mock'
  | 'lmstudio'
  | 'ollama'
  | 'openrouter'
  | 'gemini'
  | 'custom';

export interface ProviderPreset {
  id: ProviderPresetId;
  label: string;
  shortLabel: string;
  baseUrl: string;
  defaultModel: string;
  requiresKey: boolean;
  description: string;
  keyPlaceholder?: string;
}

export interface ProviderSettings {
  preset: ProviderPresetId;
  baseUrl: string;
  model: string;
  apiKey: string;
  temperature: number;
  maxTokens: number;
  reasoningEffort?: ReasoningEffort;
  minP?: number | null;
  topP?: number | null;
  repeatPenalty?: number | null;
  jsonMode?: JsonMode;
  extraBodyJson?: string;
}

export interface ProviderStore {
  activePreset: ProviderPresetId;
  profiles: Record<ProviderPresetId, ProviderSettings>;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface GenreShellProps {
  genre: GenreDefinition;
  gameState: GameState;
  isLoading: boolean;
  error: string | null;
  lastRoll: DiceRoll | null;
  providerLabel: string;
  providerStore: ProviderStore;
  onSwitchPreset: (presetId: ProviderPresetId) => void;
  onSubmitAction: (
    actionText: string,
    risk?: RiskLevel,
    source?: 'choice' | 'custom'
  ) => void;
  onRetry: () => void;
  onCancel?: () => void;
  onDismissError?: () => void;
  onOpenSettings: () => void;
  onOpenSaves: () => void;
  onReturnTitle: () => void;
  onNewCampaign: () => void;
}

export interface GenrePreviewTheme {
  bg: string;
  fg: string;
  accent: string;
  border: string;
  muted: string;
  fontClass: string;
  badge: string;
  sampleLine: string;
}

export interface GenreOpeningScene {
  narrative: string;
  choices: Choice[];
  stateDelta?: StateDelta;
}

export interface CustomGenreConfig {
  id: string;
  title: string;
  subtitle?: string;
  tagline: string;
  description: string;
  shellPreset: ShellPreset;
  accentColor?: string;
  isCustom?: boolean;
  initialStats: StatDefinition[];
  initialInventory: string[];
  initialFlags?: Record<string, boolean | string>;
  openingScene: GenreOpeningScene;
  systemPrompt: string;
  createdAt?: number;
  updatedAt?: number;
}

export interface GenreDefinition extends CustomGenreConfig {
  subtitle: string;
  initialFlags: Record<string, boolean | string>;
  previewTheme: GenrePreviewTheme;
  Shell: ComponentType<GenreShellProps>;
}
