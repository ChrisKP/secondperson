import type {
  DiceRoll,
  GameState,
  GenreDefinition,
  OutcomeTier,
  RiskLevel,
  StateDelta,
} from './types';

function secureRandomInt(min: number, max: number): number {
  const span = max - min + 1;
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return min + (arr[0] % span);
  }
  return min + Math.floor(Math.random() * span);
}

export function getThresholdForRisk(risk: RiskLevel): number {
  switch (risk) {
    case 'low':
      return 9;
    case 'medium':
      return 13;
    case 'high':
      return 16;
  }
}

export function classifyRoll(die: number, risk: RiskLevel): OutcomeTier {
  if (die === 1) return 'Critical Failure';
  if (die === 20) return 'Critical Success';

  if (risk === 'low') {
    if (die <= 4) return 'Failure';
    if (die <= 8) return 'Partial Success';
    return 'Success';
  }

  if (risk === 'medium') {
    if (die <= 7) return 'Failure';
    if (die <= 12) return 'Partial Success';
    return 'Success';
  }

  // high risk
  if (die <= 10) return 'Failure';
  if (die <= 15) return 'Partial Success';
  return 'Success';
}

export function rollD20(risk: RiskLevel, isCustomAction = false): DiceRoll {
  const die = secureRandomInt(1, 20);
  const threshold = getThresholdForRisk(risk);
  const tier = classifyRoll(die, risk);

  return {
    die,
    risk,
    threshold,
    tier,
    isCustomAction,
    timestamp: Date.now(),
  };
}

export function inferCustomActionRisk(actionText: string): RiskLevel {
  const lower = actionText.toLowerCase();
  const highPatterns = [
    'shoot', 'attack', 'fight', 'jump', 'leap', 'breach', 'hack', 'override',
    'force', 'smash', 'confront', 'steal', 'summon', 'read the forbidden',
    'touch the', 'cut the', 'burn', 'explode', 'detonate', 'sprint', 'dive',
    'disarm', 'threaten', 'bluff', 'descend', 'enter the dark',
  ];
  const lowPatterns = [
    'look', 'listen', 'inspect', 'examine', 'wait', 'rest', 'check', 'read',
    'think', 'recall', 'study', 'observe', 'breathe', 'steady', 'sit', 'scan',
    'inventory', 'review', 'ask quietly', 'step back', 'hide',
  ];

  if (highPatterns.some((p) => lower.includes(p))) return 'high';
  if (lowPatterns.some((p) => lower.includes(p))) return 'low';
  return 'medium';
}

export function formatRollDirective(roll: DiceRoll): string {
  const guidance: Record<OutcomeTier, string> = {
    'Critical Failure':
      'The action fails badly with an unmistakable setback, collateral damage, or severe cost.',
    Failure:
      'The action fails and costs the player something tangible (a stat drop, lost item, or worse situation). Do NOT soften into an accidental win.',
    'Partial Success':
      'The player achieves part of their intent, but pays a clear price or triggers a new complication.',
    Success:
      'The action succeeds cleanly and moves the scene forward with concrete progress.',
    'Critical Success':
      'The action succeeds beyond expectations. Reward ingenuity with an advantage, bonus discovery, item, or modest stat recovery.',
  };

  return `[DICE OUTCOME]: d20 rolled ${roll.die}/20 (Risk: ${roll.risk}, Target: ${roll.threshold}+) -> ${roll.tier}. ${guidance[roll.tier]}`;
}

export function createCampaignId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `camp-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function createInitialGameState(genre: GenreDefinition): GameState {
  const stats: Record<string, number> = {};
  for (const s of genre.initialStats) {
    stats[s.key] = Math.max(s.min, Math.min(s.max, s.initial));
  }

  const openingFlags = genre.openingScene.stateDelta?.setFlags ?? {};
  const now = Date.now();
  return {
    id: createCampaignId(),
    title: `${genre.title} — File #${Math.floor(100 + Math.random() * 899)}`,
    genreId: genre.id,
    turn: 0,
    stats,
    inventory: [...genre.initialInventory],
    flags: { ...genre.initialFlags, ...openingFlags },
    storySummary: '',
    summarizedUpToTurn: 0,
    history: [
      {
        turn: 0,
        actionText: 'Opening Scene',
        actionSource: 'opening',
        narrative: genre.openingScene.narrative,
        choices: genre.openingScene.choices,
        stateDelta: genre.openingScene.stateDelta,
        timestamp: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

export function applyStateDelta(
  state: GameState,
  delta: StateDelta,
  genre: GenreDefinition
): GameState {
  const nextStats: Record<string, number> = { ...state.stats };
  const defMap = new Map(genre.initialStats.map((s) => [s.key, s]));

  if (delta.stats) {
    for (const [key, change] of Object.entries(delta.stats)) {
      const def = defMap.get(key);
      if (!def || typeof change !== 'number' || !Number.isFinite(change)) continue;
      const clampedDelta = Math.max(-40, Math.min(40, Math.round(change)));
      const rawNext = (nextStats[key] ?? def.initial) + clampedDelta;
      nextStats[key] = Math.max(def.min, Math.min(def.max, rawNext));
    }
  }

  let nextInventory = [...state.inventory];
  if (Array.isArray(delta.removeItems) && delta.removeItems.length > 0) {
    const removeSet = new Set(delta.removeItems.map((i) => i.trim().toLowerCase()));
    nextInventory = nextInventory.filter((item) => !removeSet.has(item.trim().toLowerCase()));
  }
  if (Array.isArray(delta.addItems) && delta.addItems.length > 0) {
    const existing = new Set(nextInventory.map((i) => i.trim().toLowerCase()));
    for (const item of delta.addItems) {
      const cleaned = item.trim();
      if (!cleaned) continue;
      if (!existing.has(cleaned.toLowerCase())) {
        nextInventory.push(cleaned);
        existing.add(cleaned.toLowerCase());
      }
    }
  }

  const nextFlags: Record<string, boolean | string> = { ...state.flags };
  if (delta.setFlags) {
    for (const [k, v] of Object.entries(delta.setFlags)) {
      const key = k.trim();
      if (!key) continue;
      if (typeof v === 'boolean' || typeof v === 'string') {
        nextFlags[key] = v;
      }
    }
  }

  let isGameOver = state.isGameOver ?? false;
  let gameOverReason = state.gameOverReason;

  // Dynamic game-over checks driven by each stat's gameOverAt property
  if (!isGameOver) {
    for (const def of genre.initialStats) {
      const val = nextStats[def.key] ?? def.initial;
      if (def.gameOverAt === 'min' && val <= def.min) {
        isGameOver = true;
        gameOverReason = `${def.label} reached ${def.min}${def.unit ?? ''}.`;
        break;
      }
      if (def.gameOverAt === 'max' && val >= def.max) {
        isGameOver = true;
        gameOverReason = `${def.label} reached ${def.max}${def.unit ?? ''}.`;
        break;
      }
    }
  }

  return {
    ...state,
    stats: nextStats,
    inventory: nextInventory,
    flags: nextFlags,
    isGameOver,
    gameOverReason,
    updatedAt: Date.now(),
  };
}
