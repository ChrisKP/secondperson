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
    label: 'Boat & Watch',
    initial: 85,
    min: 0,
    max: 100,
    displayMode: 'bar',
    criticalThreshold: 25,
    gameOverAt: 'min',
    unit: '%',
    description:
      'Hull/plant margin, TMA solution quality, and watchstander discipline.',
  },
  {
    key: 'escalation',
    label: 'ROE / Crisis',
    initial: 20,
    min: 0,
    max: 100,
    displayMode: 'inverted-bar',
    criticalThreshold: 75,
    gameOverAt: 'max',
    unit: '%',
    description:
      'Geopolitical and ROE heat (0 is covert shadow, 100 is open hostilities).',
  },
];

export const BLACK_WAKE_INVENTORY: string[] = [
  'SUBLANT ROE Card (FLASH)',
  'TB-29A Narrowband LOFAR Gram',
  'Bathythermograph (XBT) Trace',
];

export const BLACK_WAKE_FLAGS: Record<string, boolean | string> = {
  emcon_active: true,
  rigged_ultra_quiet: true,
  sierra_1_bearing_only: true,
  below_layer: true,
};

export const BLACK_WAKE_OPENING: GenreOpeningScene = {
  narrative:
    "Control is rigged for red and ultra-quiet. You have the Conn at 420 feet, sixty feet below the winter sonic layer depth, making turns for four knots on course 310 to keep flow noise off the TB-29A towed array. Forty minutes ago, Sonar held a faint, intermittent 50-hertz plant tonal on bearing 295—consistent with a quieted Russian nuclear plant—before it faded into a cold-water eddy near the transatlantic fiber trunk.\n\nThe Sonar Supervisor leans back from the LOFAR waterfall and keys the 21MC. 'Conn, Sonar—regained Sierra-One on the towed array, bearing two-niner-two, drawing left slowly. Faint low-frequency transient just popped at thirty-eight hertz: sounds like a flood-and-equalize or a UUV cradle unlatching. Also holding a new broadband surface contact, Sierra-Two, bearing zero-one-five, high-speed twin-screw turbine, closing.' Your FTOW looks up from the BYG-1 plot: you have bearing only—no range solution yet—and SUBLANT ROE requires positive classification before breaking EMCON.",
  choices: [
    {
      id: 'a',
      label:
        'Order Pilot left to 240 at 4 knots for a passive TMA leg to build range on Sierra-One',
      risk: 'low',
    },
    {
      id: 'b',
      label:
        'Reel out the Floating Wire Antenna below the layer to copy the VLF broadcast without going to PD',
      risk: 'medium',
    },
    {
      id: 'c',
      label:
        'Come above the layer to 150 feet, clear baffles, and prep for a quick PD ESM/HDR burst',
      risk: 'high',
    },
  ],
  stateDelta: {
    stats: {},
    addItems: [],
    removeItems: [],
    setFlags: {
      emcon_active: true,
      rigged_ultra_quiet: true,
      sierra_1_bearing_only: true,
      below_layer: true,
    },
  },
};
