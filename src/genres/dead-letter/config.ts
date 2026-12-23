import type { GenreOpeningScene, StatDefinition } from '../../engine/types';

export const NOIR_STATS: StatDefinition[] = [
  {
    key: 'composure',
    label: 'Composure',
    initial: 80,
    min: 0,
    max: 100,
    displayMode: 'bar',
    criticalThreshold: 25,
    gameOverAt: 'min',
    description: 'Your nerve, focus, and physical endurance.',
  },
  {
    key: 'heat',
    label: 'Heat',
    initial: 15,
    min: 0,
    max: 100,
    displayMode: 'inverted-bar',
    criticalThreshold: 75,
    gameOverAt: 'max',
    description: 'Police and syndicate attention (0 is invisible, 100 is burned).',
  },
  {
    key: 'cash',
    label: 'Cash',
    initial: 45,
    min: 0,
    max: 500,
    displayMode: 'currency',
    criticalThreshold: 5,
    gameOverAt: 'none',
    unit: '$',
    description: 'Dollars in your coat pocket for bribes, cabs, and leverage.',
  },
];

export const NOIR_INVENTORY: string[] = [
  '.32 Snub-Nose (5 rounds)',
  'Brass Locker Key #418',
  'Pawn Ticket (Dated Tomorrow)',
];

export const NOIR_FLAGS: Record<string, boolean | string> = {};

export const NOIR_OPENING: GenreOpeningScene = {
  narrative:
    "At 2:14 AM, someone slides a soaked manila envelope under your office door and takes the stairwell two steps at a time. By the time you reach the landing with your coat half on, the street below is empty except for a Packard idling half a block down, wipers beating slow.\n\nBack under the desk lamp, the envelope yields three things: a brass Union Station locker key stamped 418, a pawnshop ticket from Rosen's on 4th Street dated tomorrow morning, and a torn shipping manifest with your brother's signature at the bottom. Your brother died in a drydock fire four years ago.",
  choices: [
    { id: 'a', label: "Head down the fire escape to get the Packard's plate number", risk: 'medium' },
    { id: 'b', label: 'Take a cab straight to Union Station and open Locker 418', risk: 'low' },
    { id: 'c', label: 'Walk straight down to the idling Packard and knock on the glass', risk: 'high' },
  ],
  stateDelta: {
    stats: {},
    addItems: [],
    removeItems: [],
    setFlags: { envelope_opened: true },
  },
};
