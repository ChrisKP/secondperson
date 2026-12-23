import type { GenreDefinition } from '../../engine/types';
import { ManuscriptShell } from '../../shells/ManuscriptShell';
import {
  VEIL_FLAGS,
  VEIL_INVENTORY,
  VEIL_OPENING,
  VEIL_STATS,
} from './config';
import { VEIL_SYSTEM_PROMPT } from './prompt';

export const thinVeilGenre: GenreDefinition = {
  id: 'thin-veil',
  title: 'Thin Veil',
  subtitle: 'Cosmic Horror',
  tagline: 'The angles of the house no longer agree with the compass.',
  description:
    'A stark literary manuscript whose margins, vignette, and quiet typography subtly unsettle as your Lucidity drops below 60% and 30%.',
  shellPreset: 'manuscript',
  accentColor: '#6b2a2a',
  isCustom: false,
  initialStats: VEIL_STATS,
  initialInventory: VEIL_INVENTORY,
  initialFlags: VEIL_FLAGS,
  openingScene: VEIL_OPENING,
  systemPrompt: VEIL_SYSTEM_PROMPT,
  previewTheme: {
    bg: '#f6f2ea',
    fg: '#1f1a17',
    accent: '#6b2a2a',
    border: 'rgba(130, 114, 99, 0.45)',
    muted: '#6f6154',
    fontClass: 'font-veil-display',
    badge: 'MANUSCRIPT',
    sampleLine: 'Folio I — Lucidity 90%',
  },
  Shell: ManuscriptShell,
};
