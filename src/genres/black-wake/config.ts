import type { GenreOpeningScene, StatDefinition } from '../../engine/types';

export const BLACK_WAKE_STATS: StatDefinition[] = [
  {
    key: 'stealth',
    label: 'Acoustic Cover',
    initial: 80,
    min: 0,
    max: 100,
    displayMode: 'bar',
    criticalThreshold: 25,
    gameOverAt: 'min',
    unit: '%',
    description:
      'Acoustic and electronic concealment under strict emissions control.',
  },
  {
    key: 'readiness',
    label: 'Boat & Crew',
    initial: 85,
    min: 0,
    max: 100,
    displayMode: 'bar',
    criticalThreshold: 25,
    gameOverAt: 'min',
    unit: '%',
    description:
      'Hull integrity, engineering systems, and watchstander discipline.',
  },
  {
    key: 'escalation',
    label: 'Crisis Escalation',
    initial: 20,
    min: 0,
    max: 100,
    displayMode: 'inverted-bar',
    criticalThreshold: 75,
    gameOverAt: 'max',
    unit: '%',
    description:
      'Geopolitical and tactical heat (0 is routine patrol, 100 is open warfare).',
  },
];

export const BLACK_WAKE_INVENTORY: string[] = [
  'FLASH-OVERRIDE ROE Binder',
  'Towed-Array Acoustic Printout',
  'Encrypted ELF Burst Pad',
];

export const BLACK_WAKE_FLAGS: Record<string, boolean | string> = {
  emcon_active: true,
  sierra_1_transient: true,
};

export const BLACK_WAKE_OPENING: GenreOpeningScene = {
  narrative:
    "Control is rigged for red. At 420 feet, just beneath the winter thermocline, the only sounds are the low hum of the fire-control consoles and the steady click of the helmsman's trim adjustments. Two minutes ago, Sonar lost SIERRA-1—a Borei-class boomer that should be sitting under the Arctic ice—when it slipped into a cold-water eddy three thousand yards off your port bow.\n\nThe sonar chief leans over the waterfall display and taps a faint, rhythmic transient on bearing 295. 'Con, Sonar. Narrow-band spike at forty hertz—could be a flooded outer torpedo door, or a subsea crawler decoupling. Also picking up high-speed turbine screws twelve miles north, closing.' Your Executive Officer looks across the plot table. Fleet rules of engagement forbid breaking radio silence unless you have positive identification of hostile intent.",
  choices: [
    {
      id: 'a',
      label: 'Creep to 3 knots along the thermal layer to close bearing 295 passively',
      risk: 'low',
    },
    {
      id: 'b',
      label: 'Come to periscope depth to copy the encrypted ELF/SATCOM fleet burst',
      risk: 'medium',
    },
    {
      id: 'c',
      label: "Flood Tubes 1 and 2 and send a single active sonar ping to force SIERRA-1's hand",
      risk: 'high',
    },
  ],
  stateDelta: {
    stats: {},
    addItems: [],
    removeItems: [],
    setFlags: {
      emcon_active: true,
      sierra_1_transient: true,
    },
  },
};
