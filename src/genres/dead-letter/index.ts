import type { GenreDefinition } from '../../engine/types';
import { CasefileShell } from '../../shells/CasefileShell';
import {
  NOIR_FLAGS,
  NOIR_INVENTORY,
  NOIR_OPENING,
  NOIR_STATS,
} from './config';
import { NOIR_SYSTEM_PROMPT } from './prompt';

export const deadLetterGenre: GenreDefinition = {
  id: 'dead-letter',
  title: 'Dead Letter',
  subtitle: '1940s Noir Mystery',
  tagline: 'The rain washed out the footprints, never the receipts.',
  description:
    'A warm manila case-file dossier with typewriter pages, pinned evidence notes, and a precinct heat gauge watching every slip.',
  shellPreset: 'casefile',
  accentColor: '#8b261d',
  isCustom: false,
  initialStats: NOIR_STATS,
  initialInventory: NOIR_INVENTORY,
  initialFlags: NOIR_FLAGS,
  openingScene: NOIR_OPENING,
  systemPrompt: NOIR_SYSTEM_PROMPT,
  previewTheme: {
    bg: '#f2e9d4',
    fg: '#241c15',
    accent: '#8b261d',
    border: 'rgba(139, 108, 66, 0.5)',
    muted: '#6c563d',
    fontClass: 'font-noir-display',
    badge: 'CASE DOSSIER',
    sampleLine: 'LOCKER #418 // HEAT 15 // CASH $45',
  },
  Shell: CasefileShell,
};
