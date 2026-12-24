import type { GenreDefinition } from '../../engine/types';
import { TacticalShell } from '../../shells/TacticalShell';
import {
  BLACK_WAKE_FLAGS,
  BLACK_WAKE_INVENTORY,
  BLACK_WAKE_OPENING,
  BLACK_WAKE_STATS,
} from './config';
import { BLACK_WAKE_SYSTEM_PROMPT } from './prompt';

export const blackWakeGenre: GenreDefinition = {
  id: 'black-wake',
  title: 'Black Wake',
  subtitle: 'North Atlantic Technothriller',
  tagline: 'Sub-surface intelligence & rules of engagement in the North Atlantic.',
  description:
    'Take the Conn of a Virginia-class SSN in the GIUK Gap. Track an unattributed quiet contact using passive acoustics, TMA, and strict Rules of Engagement.',
  shellPreset: 'tactical',
  accentColor: '#ef4444',
  isCustom: false,
  initialStats: BLACK_WAKE_STATS,
  initialInventory: BLACK_WAKE_INVENTORY,
  initialFlags: BLACK_WAKE_FLAGS,
  openingScene: BLACK_WAKE_OPENING,
  systemPrompt: BLACK_WAKE_SYSTEM_PROMPT,
  previewTheme: {
    bg: '#08090c',
    fg: '#e5e7eb',
    accent: '#ef4444',
    border: 'rgba(239, 68, 68, 0.35)',
    muted: '#9ca3af',
    fontClass: 'font-tactical-display',
    badge: 'NATO SECRET // C2',
    sampleLine: 'COVER 80% // WATCH 85% // ROE 20%',
  },
  Shell: TacticalShell,
};
