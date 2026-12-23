import type { GenreOpeningScene, StatDefinition } from '../../engine/types';

export const ORBITAL_STATS: StatDefinition[] = [
  {
    key: 'hull',
    label: 'Hull',
    initial: 75,
    min: 0,
    max: 100,
    displayMode: 'bar',
    criticalThreshold: 25,
    gameOverAt: 'min',
    unit: '%',
    description: 'Structural integrity of your suit or current compartment.',
  },
  {
    key: 'o2',
    label: 'O2',
    initial: 85,
    min: 0,
    max: 100,
    displayMode: 'bar',
    criticalThreshold: 25,
    gameOverAt: 'min',
    unit: '%',
    description: 'Breathing reserves inside suit tanks.',
  },
  {
    key: 'power',
    label: 'Power',
    initial: 60,
    min: 0,
    max: 100,
    displayMode: 'bar',
    criticalThreshold: 20,
    gameOverAt: 'none',
    unit: '%',
    description: 'Suit battery and tool draw.',
  },
];

export const ORBITAL_INVENTORY: string[] = [
  'Mag-Cutter (40% cell)',
  'Diagnostic Slate',
  '2x Chemical Flares',
];

export const ORBITAL_FLAGS: Record<string, boolean | string> = {};

export const ORBITAL_OPENING: GenreOpeningScene = {
  narrative:
    "The umbilical clamp shears with a dull thud you feel through your soles rather than hear. Through the scratched faceplate, your skiff drifts forty meters off the MV Kestrel's starboard flank, trailing a ribbon of frozen coolant. Your helmet HUD flickers amber: COMMS DEGRADED. ORBITAL DECAY: 02:41:00.\n\nYou are standing inside the Kestrel's unpressurized cargo airlock. The inner bulkhead is dogged shut from the far side, its manual crank welded solid with sloppy slag beads—someone sealed this compartment in a hurry. Beside the hatch, a maintenance junction box hangs open, its status LED pulsing red in a steady three-beat pattern.",
  choices: [
    { id: 'a', label: 'Slice the welded crank off with the Mag-Cutter', risk: 'medium' },
    { id: 'b', label: 'Jack the Diagnostic Slate into the pulsing junction box', risk: 'low' },
    {
      id: 'c',
      label: 'Kick off the bulkhead and jump the forty-meter gap back to your skiff',
      risk: 'high',
    },
  ],
  stateDelta: {
    stats: {},
    addItems: [],
    removeItems: [],
    setFlags: { skiff_adrift: true },
  },
};
