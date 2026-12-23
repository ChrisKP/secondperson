import type { GenreOpeningScene, StatDefinition } from '../../engine/types';

export const VEIL_STATS: StatDefinition[] = [
  {
    key: 'lucidity',
    label: 'Lucidity',
    initial: 90,
    min: 0,
    max: 100,
    displayMode: 'bar',
    criticalThreshold: 30,
    gameOverAt: 'min',
    triggersGlitch: true,
    unit: '%',
    description: 'Your grip on consensus reality.',
  },
  {
    key: 'vitality',
    label: 'Vitality',
    initial: 85,
    min: 0,
    max: 100,
    displayMode: 'bar',
    criticalThreshold: 25,
    gameOverAt: 'min',
    unit: '%',
    description: 'Physical health and endurance.',
  },
  {
    key: 'resolve',
    label: 'Resolve',
    initial: 75,
    min: 0,
    max: 100,
    displayMode: 'bar',
    criticalThreshold: 25,
    gameOverAt: 'none',
    unit: '%',
    description: 'Willpower to resist compulsion or stay put.',
  },
];

export const VEIL_INVENTORY: string[] = [
  'Parish Ledger (1894)',
  'Brass Pocket Watch',
  'Heavy Flashlight',
];

export const VEIL_FLAGS: Record<string, boolean | string> = {};

export const VEIL_OPENING: GenreOpeningScene = {
  narrative:
    "You have been cataloging water-damaged land registries in the Alder Reach pumping house for three days. At least, you have changed your shirt twice and emptied three thermoses of tea. Yet the brass watch on the blotter still reads 11:42, and through the salt-crusted mullion window, the tide line has not shifted an inch from the third brick of the seawall.\n\nOn the table sits the 1894 Parish Ledger, open to a survey map of the marsh. Someone has penciled a fresh margin note beside the pumping house's floor plan in handwriting identical to yours: 'Do not count the steps to the basement twice. There were eleven this morning.' Behind you, the basement latch clicks softly open.",
  choices: [
    {
      id: 'a',
      label: 'Inspect the basement stairs with your flashlight without going down',
      risk: 'low',
    },
    {
      id: 'b',
      label: 'Flip backward through the 1894 ledger for more notes in your handwriting',
      risk: 'medium',
    },
    {
      id: 'c',
      label: 'Step outside onto the seawall and walk toward the stalled tide line',
      risk: 'high',
    },
  ],
  stateDelta: {
    stats: {},
    addItems: [],
    removeItems: [],
    setFlags: { tide_stalled: true },
  },
};
