import { formatRollDirective } from './dice';
import type {
  ChatMessage,
  DiceRoll,
  GameState,
  GenreDefinition,
  TurnRecord,
} from './types';

export const RECENT_TURNS_TO_KEEP = 6;
export const SUMMARIZE_BATCH_SIZE = 4;

export const SHARED_ENGINE_CONTRACT = `## ENGINE RULES & OUTPUT FORMAT
You are the narrator for an interactive second-person fiction game.

1. PERSPECTIVE: Always write in present tense, second person ("You..."). Never break character or address the player outside the fiction.
2. OBEY THE DICE: Every player action arrives with a pre-rolled [DICE OUTCOME] (Critical Failure, Failure, Partial Success, Success, Critical Success). You MUST honor it. On Failure or Critical Failure, the action fails and costs the player something tangible (a stat drop, lost item, or worse situation). Do not soften failures into accidental wins.
3. LENGTH: Keep \`narrative\` to 2–3 tight paragraphs (120–200 words max). End on an immediate physical or tactical hook, never a rhetorical question like "What will you do next?"
4. ANTI-CLICHÉ LIST: Never use the phrases "shivers down your spine", "the air is thick with", "a cold sweat", "eyes widen", "heart pounds in your chest", "silence is deafening", "little did you know", or "you can't help but". Show physical details instead of telling emotions.
5. CHOICES: Provide exactly 3 distinct choices with varied risk levels ("low", "medium", "high"). Make them concrete actions, not vague attitudes.
6. STATE DELTAS: Only include stats, items, or flags that actually changed this turn. Stat values in \`stateDelta.stats\` are RELATIVE CHANGES (e.g., -15 or +5), never absolute totals. Use only the valid stat keys for this genre.

Respond with ONLY a single valid JSON object. No markdown fences, no commentary before or after.

{
  "narrative": "string",
  "choices": [
    { "id": "a", "label": "string", "risk": "low" },
    { "id": "b", "label": "string", "risk": "medium" },
    { "id": "c", "label": "string", "risk": "high" }
  ],
  "stateDelta": {
    "stats": {},
    "addItems": [],
    "removeItems": [],
    "setFlags": {}
  }
}`;

export const STORY_LEDGER_SYSTEM_PROMPT = `You maintain a compact continuity ledger for an interactive text adventure.
Merge the NEW TURNS into the EXISTING LEDGER.

RULES:
- Output ONLY the 5 headings below in plain text. No intro, no outro, no markdown code fences.
- Stay under 250 words total. Be ruthlessly telegraphic.
- Preserve exact proper nouns (NPC names, locations, lock codes, dates, items of significance).
- Update NPC status (alive, dead, hostile, allied, last seen).
- Move resolved goals out of OPEN THREADS into KEY EVENTS.
- Never invent facts not present in the existing ledger or new turns.

FORMAT:
CURRENT LOCATION:
[1 line: where the player is right now]

KEY EVENTS:
- [chronological bullet list of major turning points and irreversible consequences]

NPCS:
- [Name — role, disposition, current status/location]

OPEN THREADS:
- [Active mysteries, threats, promises, or leads not yet resolved]

ESTABLISHED FACTS:
- [Concrete clues, codes, environmental rules, or secrets discovered]`;

export function getEligibleSummaryCount(state: GameState): number {
  return Math.max(
    0,
    state.history.length - RECENT_TURNS_TO_KEEP - state.summarizedUpToTurn
  );
}

export function shouldTriggerSummary(state: GameState): boolean {
  return getEligibleSummaryCount(state) >= SUMMARIZE_BATCH_SIZE;
}

export function getTurnsToCompress(
  state: GameState,
  mode: 'auto' | 'manual' = 'auto'
): TurnRecord[] {
  const eligible = getEligibleSummaryCount(state);
  if (mode === 'auto') {
    if (eligible < SUMMARIZE_BATCH_SIZE) return [];
    return state.history.slice(
      state.summarizedUpToTurn,
      state.summarizedUpToTurn + SUMMARIZE_BATCH_SIZE
    );
  }
  if (eligible <= 0) return [];
  return state.history.slice(
    state.summarizedUpToTurn,
    state.summarizedUpToTurn + eligible
  );
}

export function buildTurnMessages(
  genre: GenreDefinition,
  state: GameState,
  actionText: string,
  diceRoll: DiceRoll
): ChatMessage[] {
  const statSpec = genre.initialStats
    .map(
      (s) =>
        `- ${s.key} (${s.label}): range ${s.min}..${s.max}${s.unit ? ` ${s.unit}` : ''}`
    )
    .join('\n');

  // Append SHARED_ENGINE_CONTRACT last so JSON formatting rules sit at the end
  // of the system prompt (critical for 7B–14B local models).
  const systemContent = [
    genre.systemPrompt.trim(),
    `## VALID STAT KEYS\n${statSpec}`,
    SHARED_ENGINE_CONTRACT,
  ].join('\n\n');

  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: systemContent,
    },
  ];

  // Inject Story Ledger + Current State right before the verbatim recent turns.
  const statsWithBounds = genre.initialStats
    .map((s) => {
      const val = state.stats[s.key] ?? s.initial;
      return `${s.key}=${val} (${s.min}..${s.max}${s.unit ?? ''})`;
    })
    .join(', ');

  const memoryAndStateBlocks: string[] = [];
  if (state.storySummary.trim()) {
    memoryAndStateBlocks.push(`[STORY LEDGER]\n${state.storySummary.trim()}`);
  }
  memoryAndStateBlocks.push(
    [
      '[CURRENT STATE]',
      `Turn: ${state.turn + 1}`,
      `Stats: ${statsWithBounds}`,
      `Inventory: ${state.inventory.length > 0 ? state.inventory.join(', ') : '(empty)'}`,
      `Flags: ${Object.keys(state.flags).length > 0 ? JSON.stringify(state.flags) : '{}'}`,
    ].join('\n')
  );

  messages.push({
    role: 'user',
    content: memoryAndStateBlocks.join('\n\n'),
  });

  // Only include unsummarized recent turns verbatim (never re-send compressed turns).
  const recentHistory = state.history.slice(state.summarizedUpToTurn);
  for (const entry of recentHistory) {
    if (entry.actionSource !== 'opening') {
      const rollNote = entry.diceRoll
        ? ` [DICE OUTCOME: d20=${entry.diceRoll.die}/20 -> ${entry.diceRoll.tier}]`
        : '';
      messages.push({
        role: 'user',
        content: `Turn ${entry.turn}: ${entry.actionText}${rollNote}`,
      });
    }
    messages.push({
      role: 'assistant',
      content: JSON.stringify({
        narrative: entry.narrative,
        choices: entry.choices,
        stateDelta: entry.stateDelta ?? {
          stats: {},
          addItems: [],
          removeItems: [],
          setFlags: {},
        },
      }),
    });
  }

  messages.push({
    role: 'user',
    content: [`[PLAYER ACTION]\n${actionText}`, formatRollDirective(diceRoll)].join(
      '\n\n'
    ),
  });

  return messages;
}

export function buildSummaryMessages(
  previousSummary: string,
  turnsToCompress: TurnRecord[],
  activeFlags: Record<string, boolean | string>,
  genreTitle: string
): ChatMessage[] {
  const flagEntries = Object.entries(activeFlags);
  const flagsBlock =
    flagEntries.length > 0
      ? flagEntries.map(([k, v]) => `- ${k}: ${String(v)}`).join('\n')
      : '(none)';

  const turnsBlock = turnsToCompress
    .map((entry) => {
      const outcome = entry.diceRoll
        ? `${entry.diceRoll.tier} (d20=${entry.diceRoll.die})`
        : entry.actionSource === 'opening'
          ? 'Opening'
          : 'Resolved';
      const compactNarrative = entry.narrative.replace(/\s+/g, ' ').trim();
      return `Turn ${entry.turn} | Action: ${entry.actionText} | Outcome: ${outcome} | Narrative: ${compactNarrative}`;
    })
    .join('\n');

  return [
    {
      role: 'system',
      content: STORY_LEDGER_SYSTEM_PROMPT,
    },
    {
      role: 'user',
      content: [
        `GENRE: ${genreTitle}`,
        `EXISTING LEDGER:\n${previousSummary.trim() || '(none yet)'}`,
        `ACTIVE FLAGS:\n${flagsBlock}`,
        `NEW TURNS TO MERGE:\n${turnsBlock}`,
      ].join('\n\n'),
    },
  ];
}

export function buildCorrectionMessages(
  originalMessages: ChatMessage[],
  rawOutput: string,
  parseError: string
): ChatMessage[] {
  return [
    ...originalMessages,
    {
      role: 'assistant',
      content: rawOutput.slice(0, 2000),
    },
    {
      role: 'user',
      content: `Your previous output could not be parsed as valid JSON (${parseError}). Reply again with ONLY a single valid JSON object containing "narrative", "choices" (array of 3 objects with id, label, risk — or [] if game over), and "stateDelta" (stats, addItems, removeItems, setFlags). No markdown fences, no commentary.`,
    },
  ];
}
