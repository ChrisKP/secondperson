import type { Choice, GenreDefinition, RiskLevel, StateDelta, TurnResponse } from './types';

export type ParseResult =
  | { ok: true; data: TurnResponse; reasoning?: string }
  | { ok: false; error: string; reasoning?: string };

const TRUNCATED_REASONING_ERROR =
  'Response truncated during reasoning — try increasing Max Output Tokens.';

export function extractAndStripReasoning(raw: string): {
  cleaned: string;
  reasoning?: string;
  hadUnclosedThink: boolean;
} {
  let cleaned = raw;
  const parts: string[] = [];
  let hadUnclosedThink = false;

  // Strip closed <think>, <thought>, and <reasoning> blocks first
  cleaned = cleaned.replace(
    /<(think|thought|reasoning)>([\s\S]*?)<\/\1>/gi,
    (_match, _tag, inner: string) => {
      const trimmed = inner.trim();
      if (trimmed) parts.push(trimmed);
      return '';
    }
  );

  // Handle an unclosed <think>, <thought>, or <reasoning> tag (e.g. token truncation)
  const unclosedMatch = cleaned.match(/<(think|thought|reasoning)>/i);
  if (unclosedMatch && unclosedMatch.index !== undefined) {
    hadUnclosedThink = true;
    const tagIdx = unclosedMatch.index;
    const tagEnd = tagIdx + unclosedMatch[0].length;
    const braceIdx = cleaned.indexOf('{', tagEnd);

    if (braceIdx !== -1) {
      const reasoningPart = cleaned.slice(tagEnd, braceIdx).trim();
      if (reasoningPart) parts.push(reasoningPart);
      const before = cleaned.slice(0, tagIdx).trim();
      const after = cleaned.slice(braceIdx).trim();
      cleaned = before ? `${before} ${after}` : after;
    } else {
      const reasoningPart = cleaned.slice(tagEnd).trim();
      if (reasoningPart) parts.push(reasoningPart);
      cleaned = cleaned.slice(0, tagIdx).trim();
    }
  }

  return {
    cleaned: cleaned.trim(),
    reasoning: parts.length > 0 ? parts.join('\n\n') : undefined,
    hadUnclosedThink,
  };
}

function stripCodeFences(text: string): string {
  const trimmed = text.trim();
  // Extract content inside markdown fenced blocks if present
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    return fenceMatch[1].trim();
  }
  return trimmed;
}

function extractJsonObject(text: string): string | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    return null;
  }
  return text.slice(start, end + 1);
}

function repairCommonJsonIssues(input: string): string {
  let out = input
    // Smart quotes -> ASCII quotes
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    // Trailing commas before closing braces/brackets
    .replace(/,\s*([}\]])/g, '$1');

  // Escape unescaped literal newlines/tabs inside JSON string literals
  let repaired = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < out.length; i++) {
    const ch = out[i];
    if (inString) {
      if (escaped) {
        repaired += ch;
        escaped = false;
      } else if (ch === '\\') {
        repaired += ch;
        escaped = true;
      } else if (ch === '"') {
        repaired += ch;
        inString = false;
      } else if (ch === '\n') {
        repaired += '\\n';
      } else if (ch === '\r') {
        // drop CR inside string
      } else if (ch === '\t') {
        repaired += '\\t';
      } else {
        repaired += ch;
      }
    } else {
      if (ch === '"') inString = true;
      repaired += ch;
    }
  }

  return repaired;
}

function normalizeRisk(value: unknown): RiskLevel {
  if (typeof value === 'string') {
    const v = value.trim().toLowerCase();
    if (v === 'low' || v === 'medium' || v === 'high') return v;
    if (v.includes('safe') || v.includes('easy')) return 'low';
    if (v.includes('danger') || v.includes('hard') || v.includes('extreme')) return 'high';
  }
  return 'medium';
}

function normalizeChoices(rawChoices: unknown): Choice[] {
  const defaultIds = ['a', 'b', 'c', 'd'];
  if (!Array.isArray(rawChoices)) {
    return [
      { id: 'a', label: 'Press forward cautiously', risk: 'low' },
      { id: 'b', label: 'Investigate the immediate threat', risk: 'medium' },
      { id: 'c', label: 'Take a decisive gamble', risk: 'high' },
    ];
  }

  // An explicit empty array signals game over — preserve it verbatim.
  if (rawChoices.length === 0) {
    return [];
  }

  const valid = rawChoices
    .map((item, idx): Choice | null => {
      if (typeof item === 'string' && item.trim()) {
        return {
          id: defaultIds[idx] ?? `c${idx + 1}`,
          label: item.trim(),
          risk: idx === 0 ? 'low' : idx === 1 ? 'medium' : 'high',
        };
      }
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        const label =
          typeof rec.label === 'string'
            ? rec.label.trim()
            : typeof rec.text === 'string'
              ? rec.text.trim()
              : '';
        if (!label) return null;
        const id =
          typeof rec.id === 'string' && rec.id.trim()
            ? rec.id.trim().toLowerCase()
            : defaultIds[idx] ?? `c${idx + 1}`;
        return {
          id,
          label,
          risk: normalizeRisk(rec.risk),
        };
      }
      return null;
    })
    .filter((c): c is Choice => c !== null)
    .slice(0, 4);

  if (valid.length === 0) {
    return [
      { id: 'a', label: 'Survey your surroundings carefully', risk: 'low' },
      { id: 'b', label: 'Follow the strongest lead', risk: 'medium' },
      { id: 'c', label: 'Force the issue immediately', risk: 'high' },
    ];
  }

  return valid;
}

function normalizeStateDelta(rawDelta: unknown, genre: GenreDefinition): StateDelta {
  const validStatKeys = new Set(genre.initialStats.map((s) => s.key));
  const delta: StateDelta = {
    stats: {},
    addItems: [],
    removeItems: [],
    setFlags: {},
  };

  if (!rawDelta || typeof rawDelta !== 'object') {
    return delta;
  }

  const rec = rawDelta as Record<string, unknown>;

  if (rec.stats && typeof rec.stats === 'object') {
    const statsObj: Record<string, number> = {};
    for (const [k, v] of Object.entries(rec.stats as Record<string, unknown>)) {
      if (!validStatKeys.has(k)) continue;
      const num = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
      if (Number.isFinite(num) && num !== 0) {
        statsObj[k] = Math.max(-40, Math.min(40, Math.round(num)));
      }
    }
    delta.stats = statsObj;
  }

  if (Array.isArray(rec.addItems)) {
    delta.addItems = rec.addItems
      .filter((i): i is string => typeof i === 'string' && i.trim().length > 0)
      .map((i) => i.trim())
      .slice(0, 5);
  }

  if (Array.isArray(rec.removeItems)) {
    delta.removeItems = rec.removeItems
      .filter((i): i is string => typeof i === 'string' && i.trim().length > 0)
      .map((i) => i.trim())
      .slice(0, 5);
  }

  if (rec.setFlags && typeof rec.setFlags === 'object') {
    const flagsObj: Record<string, boolean | string> = {};
    for (const [k, v] of Object.entries(rec.setFlags as Record<string, unknown>)) {
      const key = k.trim();
      if (!key) continue;
      if (typeof v === 'boolean' || typeof v === 'string') {
        flagsObj[key] = v;
      }
    }
    delta.setFlags = flagsObj;
  }

  return delta;
}

export function parseTurnResponse(raw: string, genre: GenreDefinition): ParseResult {
  if (!raw || !raw.trim()) {
    return { ok: false, error: 'Model returned an empty response.' };
  }

  const { cleaned, reasoning, hadUnclosedThink } = extractAndStripReasoning(raw);
  const stripped = stripCodeFences(cleaned);
  const candidate = extractJsonObject(stripped);
  if (!candidate) {
    return {
      ok: false,
      error: hadUnclosedThink
        ? TRUNCATED_REASONING_ERROR
        : 'No JSON object found in model response.',
      reasoning,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    try {
      parsed = JSON.parse(repairCommonJsonIssues(candidate));
    } catch (repairErr) {
      if (hadUnclosedThink) {
        return { ok: false, error: TRUNCATED_REASONING_ERROR, reasoning };
      }
      const msg = repairErr instanceof Error ? repairErr.message : 'Invalid JSON syntax';
      return { ok: false, error: `JSON parse failed: ${msg}`, reasoning };
    }
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Parsed JSON is not an object.', reasoning };
  }

  const obj = parsed as Record<string, unknown>;
  const narrative = typeof obj.narrative === 'string' ? obj.narrative.trim() : '';
  if (!narrative) {
    return { ok: false, error: 'Missing or empty "narrative" field.', reasoning };
  }

  return {
    ok: true,
    data: {
      narrative,
      choices: normalizeChoices(obj.choices),
      stateDelta: normalizeStateDelta(obj.stateDelta, genre),
      ...(reasoning ? { reasoning } : {}),
    },
    reasoning,
  };
}
