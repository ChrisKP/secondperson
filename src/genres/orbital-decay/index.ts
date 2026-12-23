import type { GenreDefinition } from '../../engine/types';
import { TerminalShell } from '../../shells/TerminalShell';
import {
  ORBITAL_FLAGS,
  ORBITAL_INVENTORY,
  ORBITAL_OPENING,
  ORBITAL_STATS,
} from './config';
import { ORBITAL_SYSTEM_PROMPT } from './prompt';

export const orbitalDecayGenre: GenreDefinition = {
  id: 'orbital-decay',
  title: 'Orbital Decay',
  subtitle: 'Hard Sci-Fi Salvage',
  tagline: 'Three hundred kilometers off the shipping lane, the hull still remembers.',
  description:
    'A phosphor CRT telemetry terminal for boarding dead spacecraft where oxygen, power, and hull integrity tick down with every cut.',
  shellPreset: 'terminal',
  accentColor: '#fbbf24',
  isCustom: false,
  initialStats: ORBITAL_STATS,
  initialInventory: ORBITAL_INVENTORY,
  initialFlags: ORBITAL_FLAGS,
  openingScene: ORBITAL_OPENING,
  systemPrompt: ORBITAL_SYSTEM_PROMPT,
  previewTheme: {
    bg: '#06110c',
    fg: '#b8f5cf',
    accent: '#fbbf24',
    border: 'rgba(52, 211, 153, 0.4)',
    muted: '#5aa67b',
    fontClass: 'font-mono-crt',
    badge: 'CRT TERMINAL',
    sampleLine: '> HULL 75% // O2 85% // PWR 60%',
  },
  Shell: TerminalShell,
};
