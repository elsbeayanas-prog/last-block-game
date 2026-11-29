import type { DistrictId, LevelConfig, OutfitId, UpgradeKey } from './types';

export const CAMPAIGN_ORDER: DistrictId[] = [
  'old-quarter',
  'rooftop-run',
  'street-market',
  'underground-garage',
  'black-hq',
];

export const ALL_LEVEL_IDS: DistrictId[] = [...CAMPAIGN_ORDER, 'coastal-chase'];

export interface OutfitDefinition {
  id: OutfitId;
  name: string;
  description: string;
  cost: number;
  shirtColor: number;
  sleeveColor: number;
  pantsColor: number;
  accentColor: number;
  swatchHex: string;
}

export const OUTFITS: OutfitDefinition[] = [
  {
    id: 'classic-teal',
    name: 'Classic Teal',
    description: 'Signature Old Quarter tee, charcoal cargos, crisp white kicks.',
    cost: 0,
    shirtColor: 0x1f7a74,
    sleeveColor: 0x1f7a74,
    pantsColor: 0x353942,
    accentColor: 0x2ec4b6,
    swatchHex: '#1f7a74',
  },
  {
    id: 'sunset-bomber',
    name: 'Rooftop Amber',
    description: 'Teal base tee layered under a burnt-orange street vest.',
    cost: 180,
    shirtColor: 0xd96b27,
    sleeveColor: 0x1f7a74,
    pantsColor: 0x29303d,
    accentColor: 0xf59e0b,
    swatchHex: '#d96b27',
  },
  {
    id: 'midnight-stealth',
    name: 'Night Patrol',
    description: 'Stealth slate jacket with glowing cyan trim for Black HQ.',
    cost: 360,
    shirtColor: 0x1e293b,
    sleeveColor: 0x162032,
    pantsColor: 0x111827,
    accentColor: 0x22d3ee,
    swatchHex: '#1e293b',
  },
  {
    id: 'champion-gold',
    name: 'Block Champion',
    description: 'Emerald-gold street champion jersey earned by city legends.',
    cost: 600,
    shirtColor: 0x0f766e,
    sleeveColor: 0xd97706,
    pantsColor: 0x1f2937,
    accentColor: 0xfbbf24,
    swatchHex: '#fbbf24',
  },
];

export interface UpgradeDefinition {
  key: UpgradeKey;
  label: string;
  summary: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  perLevelBonus: string;
}

export const UPGRADE_DEFS: UpgradeDefinition[] = [
  {
    key: 'health',
    label: 'Max Vitality',
    summary: 'Increases maximum HP and medkit recovery.',
    maxLevel: 5,
    baseCost: 75,
    costStep: 65,
    perLevelBonus: '+25 HP',
  },
  {
    key: 'damage',
    label: 'Heavy Hands',
    summary: 'Boosts punches, kicks, combos, and weapon hits.',
    maxLevel: 5,
    baseCost: 85,
    costStep: 75,
    perLevelBonus: '+18% DMG',
  },
  {
    key: 'speed',
    label: 'Street Footwork',
    summary: 'Faster sprint speed and snappier dodge rolls.',
    maxLevel: 5,
    baseCost: 70,
    costStep: 60,
    perLevelBonus: '+8% SPD',
  },
  {
    key: 'special',
    label: 'Block Buster',
    summary: 'Stronger shockwave blast and faster energy charge.',
    maxLevel: 5,
    baseCost: 90,
    costStep: 80,
    perLevelBonus: '+25% SPEC',
  },
];

export const LEVELS: Record<DistrictId, LevelConfig> = {
  'old-quarter': {
    id: 'old-quarter',
    index: 0,
    mode: 'brawler',
    name: 'The Old Quarter',
    subtitle: 'District 01 · Mediterranean Alleyway',
    bossName: 'THE GHOST',
    bossTitle: 'Phantom of the Courtyard',
    bossArchetypeTheme: 'ghost',
    arenaHalfW: 15.5,
    arenaHalfD: 11.5,
    skyColor: 0x5d9fd6,
    fogColor: 0xc2d5e3,
    fogNear: 28,
    fogFar: 74,
    sunColor: 0xffd79a,
    sunIntensity: 1.55,
    hemiSky: 0x8cc9fa,
    hemiGround: 0x7c5032,
    hemiIntensity: 0.72,
    floorTheme: 'cobble',
    rewardCoins: 110,
    bossBonusCoins: 80,
    targetClearTimeSec: 95,
    introDialogue: [
      {
        speaker: 'You',
        role: 'hero',
        text: 'I stepped out for one falafel wrap and the whole block got taken over by clowns in matching hoodies.',
        durationSec: 4.0,
      },
      {
        speaker: 'Street Runner',
        role: 'thug',
        text: 'Pay the sidewalk tax, teal shirt! Nobody walks past our crates for free!',
        durationSec: 3.4,
      },
    ],
    miniBossDialogue: {
      speaker: 'Big Tariq (Mini-Boss)',
      role: 'thug',
      text: 'You broke my favorite crate?! That was imported olive wood! Get him!',
      durationSec: 3.6,
    },
    bossDialogue: [
      {
        speaker: 'THE GHOST',
        role: 'boss',
        text: 'Impressive footwork. They call me The Ghost... mostly because I vanish before paying rent.',
        durationSec: 4.0,
      },
      {
        speaker: 'You',
        role: 'hero',
        text: 'Cool cape. Let us see if it blocks a three-hit combo.',
        durationSec: 3.0,
      },
    ],
    victoryQuip: 'The Ghost floated right into a dumpster. Wait—he dropped a map pointing to the rooftops!',
    waves: [
      [
        { archetype: 'runner', x: 6.5, z: -2.2 },
        { archetype: 'runner', x: 7.4, z: 3.0 },
        { archetype: 'trickster', x: 10.2, z: 0.2 },
      ],
      [
        { archetype: 'bruiser', x: 8.5, z: 0, isMiniBoss: true, name: 'Big Tariq' },
        { archetype: 'runner', x: -7.5, z: -4.0 },
        { archetype: 'runner', x: 6.0, z: 4.8 },
        { archetype: 'trickster', x: -8.5, z: 4.2 },
      ],
    ],
    obstacles: [
      { id: 'oq-c1', x: -5.2, z: -4.5, halfW: 0.75, halfD: 0.75, height: 1.15, kind: 'crate', destructible: true, hp: 30 },
      { id: 'oq-c2', x: 4.8, z: -5.2, halfW: 0.75, halfD: 0.75, height: 1.15, kind: 'crate', destructible: true, hp: 30 },
      { id: 'oq-b1', x: -1.5, z: 5.5, halfW: 0.55, halfD: 0.55, height: 1.1, kind: 'barrel', destructible: true, hp: 25, color: 0x2563eb },
      { id: 'oq-c3', x: 8.8, z: 5.2, halfW: 0.75, halfD: 0.75, height: 1.15, kind: 'crate', destructible: true, hp: 30 },
      { id: 'oq-car1', x: -10.8, z: -6.8, halfW: 2.2, halfD: 1.05, height: 1.45, kind: 'car', color: 0xd96b43 },
      { id: 'oq-car2', x: 11.2, z: -7.0, halfW: 2.2, halfD: 1.05, height: 1.45, kind: 'car', color: 0x3b8ea5 },
    ],
    initialPickups: [
      { kind: 'bat', x: -3.2, z: 2.6 },
      { kind: 'medkit', x: 9.8, z: -3.6 },
    ],
  },

  'rooftop-run': {
    id: 'rooftop-run',
    index: 1,
    mode: 'brawler',
    name: 'Rooftop Run',
    subtitle: 'District 02 · Sunset Skyline',
    bossName: 'THE NINJA',
    bossTitle: 'Shadow of the Water Tower',
    bossArchetypeTheme: 'ninja',
    arenaHalfW: 16.0,
    arenaHalfD: 10.5,
    skyColor: 0xe67e52,
    fogColor: 0xd97d65,
    fogNear: 26,
    fogFar: 70,
    sunColor: 0xffa952,
    sunIntensity: 2.4,
    hemiSky: 0xffb38a,
    hemiGround: 0x4b335c,
    hemiIntensity: 0.95,
    floorTheme: 'rooftop',
    rewardCoins: 145,
    bossBonusCoins: 105,
    targetClearTimeSec: 105,
    introDialogue: [
      {
        speaker: 'You',
        role: 'hero',
        text: 'Great view up here. Also, why do rooftop gangs always park next to giant AC vents?',
        durationSec: 3.8,
      },
    ],
    miniBossDialogue: {
      speaker: 'Viper Scout (Mini-Boss)',
      role: 'thug',
      text: 'The Ninja left us in charge of the skyline! Try keeping up!',
      durationSec: 3.5,
    },
    bossDialogue: [
      {
        speaker: 'THE NINJA',
        role: 'boss',
        text: 'You climbed six flights of stairs just to lose at sunset? Bold cardio.',
        durationSec: 3.8,
      },
    ],
    victoryQuip: 'The Ninja dropped a smoke bomb—and accidentally coughed himself into surrender. Next stop: the Street Market!',
    waves: [
      [
        { archetype: 'runner', x: 7.2, z: -3.2 },
        { archetype: 'runner', x: 8.5, z: 3.1 },
        { archetype: 'trickster', x: 11.2, z: 0 },
        { archetype: 'runner', x: -7.0, z: 3.8 },
      ],
      [
        { archetype: 'elite', x: 8.5, z: 0, isMiniBoss: true, name: 'Viper Scout' },
        { archetype: 'runner', x: -8.0, z: -3.5 },
        { archetype: 'trickster', x: 7.5, z: -4.5 },
        { archetype: 'bruiser', x: 6.5, z: 4.2 },
      ],
    ],
    obstacles: [
      { id: 'rt-h1', x: -5.8, z: -4.2, halfW: 1.15, halfD: 0.95, height: 1.25, kind: 'hvac' },
      { id: 'rt-h2', x: 5.8, z: 4.0, halfW: 1.15, halfD: 0.95, height: 1.25, kind: 'hvac' },
      { id: 'rt-c1', x: 0.5, z: -5.2, halfW: 0.75, halfD: 0.75, height: 1.1, kind: 'crate', destructible: true, hp: 30 },
      { id: 'rt-b1', x: -8.5, z: 4.5, halfW: 0.55, halfD: 0.55, height: 1.1, kind: 'barrel', destructible: true, hp: 25, color: 0xe11d48 },
      { id: 'rt-c2', x: 9.8, z: -4.8, halfW: 0.75, halfD: 0.75, height: 1.1, kind: 'crate', destructible: true, hp: 30 },
    ],
    initialPickups: [
      { kind: 'pipe', x: -3.5, z: 2.2 },
      { kind: 'energy', x: 6.2, z: -1.5 },
    ],
  },

  'street-market': {
    id: 'street-market',
    index: 2,
    mode: 'brawler',
    name: 'Street Market',
    subtitle: 'District 03 · Grand Bazaar Clash',
    bossName: 'THE BEAST',
    bossTitle: 'Heavyweight of the Bazaar',
    bossArchetypeTheme: 'beast',
    arenaHalfW: 16.0,
    arenaHalfD: 11.5,
    skyColor: 0x5ea8e5,
    fogColor: 0xd9cdb8,
    fogNear: 28,
    fogFar: 74,
    sunColor: 0xffe9be,
    sunIntensity: 2.25,
    hemiSky: 0x99d6ff,
    hemiGround: 0xb67b4b,
    hemiIntensity: 1.05,
    floorTheme: 'market',
    rewardCoins: 180,
    bossBonusCoins: 130,
    targetClearTimeSec: 115,
    introDialogue: [
      {
        speaker: 'You',
        role: 'hero',
        text: 'Watch the watermelon stalls! If we bruise the produce, Auntie Nadia will be scarier than the gang.',
        durationSec: 4.0,
      },
    ],
    miniBossDialogue: {
      speaker: 'Crusher Karim (Mini-Boss)',
      role: 'thug',
      text: 'Everything in this market belongs to The Beast! Clear the aisle!',
      durationSec: 3.5,
    },
    bossDialogue: [
      {
        speaker: 'THE BEAST',
        role: 'boss',
        text: 'HA! You look like you lift grocery bags! Come test my championship right hook!',
        durationSec: 3.8,
      },
    ],
    victoryQuip: 'The Beast tapped out right beside the spice rack. Keys to the Underground Garage acquired!',
    waves: [
      [
        { archetype: 'bruiser', x: 7.5, z: -2.0 },
        { archetype: 'runner', x: 6.2, z: 3.8 },
        { archetype: 'trickster', x: 10.5, z: 2.5 },
        { archetype: 'runner', x: -7.5, z: -3.5 },
      ],
      [
        { archetype: 'bruiser', x: 9.0, z: 0, isMiniBoss: true, name: 'Crusher Karim' },
        { archetype: 'elite', x: -8.0, z: 2.5 },
        { archetype: 'trickster', x: 8.5, z: -4.8 },
        { archetype: 'runner', x: -6.5, z: -4.5 },
      ],
    ],
    obstacles: [
      { id: 'sm-s1', x: -8.2, z: -6.2, halfW: 2.1, halfD: 1.0, height: 2.3, kind: 'stall', color: 0xdc2626 },
      { id: 'sm-s2', x: 8.2, z: -6.2, halfW: 2.1, halfD: 1.0, height: 2.3, kind: 'stall', color: 0x0284c7 },
      { id: 'sm-c1', x: -3.2, z: -3.8, halfW: 0.75, halfD: 0.75, height: 1.1, kind: 'crate', destructible: true, hp: 30 },
      { id: 'sm-c2', x: 3.5, z: 4.5, halfW: 0.75, halfD: 0.75, height: 1.1, kind: 'crate', destructible: true, hp: 30 },
      { id: 'sm-c3', x: -7.8, z: 4.5, halfW: 0.75, halfD: 0.75, height: 1.1, kind: 'crate', destructible: true, hp: 30 },
      { id: 'sm-b1', x: 9.8, z: 4.2, halfW: 0.55, halfD: 0.55, height: 1.1, kind: 'barrel', destructible: true, hp: 25, color: 0xd97706 },
    ],
    initialPickups: [
      { kind: 'bat', x: -2.2, z: 3.2 },
      { kind: 'medkit', x: 9.2, z: -2.0 },
    ],
  },

  'underground-garage': {
    id: 'underground-garage',
    index: 3,
    mode: 'brawler',
    name: 'Underground Garage',
    subtitle: 'District 04 · Sub-Level Ambush',
    bossName: 'THE IRON CAPTAIN',
    bossTitle: 'Armored Enforcer of Deck B',
    bossArchetypeTheme: 'iron-captain',
    arenaHalfW: 16.5,
    arenaHalfD: 11.5,
    skyColor: 0x18212e,
    fogColor: 0x1e293b,
    fogNear: 20,
    fogFar: 60,
    sunColor: 0xdbeafe,
    sunIntensity: 1.85,
    hemiSky: 0x93c5fd,
    hemiGround: 0x334155,
    hemiIntensity: 0.9,
    floorTheme: 'garage',
    rewardCoins: 220,
    bossBonusCoins: 160,
    targetClearTimeSec: 120,
    introDialogue: [
      {
        speaker: 'You',
        role: 'hero',
        text: 'Fluorescent flicker, concrete pillars, suspiciously parked sedans... yep, definitely an ambush.',
        durationSec: 4.0,
      },
    ],
    miniBossDialogue: {
      speaker: 'Torque Squad Leader (Mini-Boss)',
      role: 'thug',
      text: 'Seal the exit ramps! The Iron Captain wants this guy flattened!',
      durationSec: 3.5,
    },
    bossDialogue: [
      {
        speaker: 'THE IRON CAPTAIN',
        role: 'boss',
        text: 'Solid steel armor versus a cotton T-shirt. Let us run the physics experiment.',
        durationSec: 3.8,
      },
    ],
    victoryQuip: 'The Iron Captain blew a fuse! Now only The Black HQ stands between us and the whole city.',
    waves: [
      [
        { archetype: 'elite', x: 7.5, z: -2.8 },
        { archetype: 'bruiser', x: 8.8, z: 2.8 },
        { archetype: 'trickster', x: -8.0, z: 3.0 },
        { archetype: 'runner', x: -6.8, z: -3.5 },
      ],
      [
        { archetype: 'elite', x: 9.2, z: 0, isMiniBoss: true, name: 'Torque Leader' },
        { archetype: 'bruiser', x: -8.2, z: -2.2 },
        { archetype: 'trickster', x: 7.2, z: 5.0 },
        { archetype: 'elite', x: -7.0, z: 4.5 },
      ],
    ],
    obstacles: [
      { id: 'ug-p1', x: -6.2, z: -4.2, halfW: 0.9, halfD: 0.9, height: 4.2, kind: 'pillar' },
      { id: 'ug-p2', x: 6.2, z: -4.2, halfW: 0.9, halfD: 0.9, height: 4.2, kind: 'pillar' },
      { id: 'ug-p3', x: -6.2, z: 4.2, halfW: 0.9, halfD: 0.9, height: 4.2, kind: 'pillar' },
      { id: 'ug-p4', x: 6.2, z: 4.2, halfW: 0.9, halfD: 0.9, height: 4.2, kind: 'pillar' },
      { id: 'ug-car1', x: -11.5, z: -7.2, halfW: 2.2, halfD: 1.05, height: 1.45, kind: 'car', color: 0x64748b },
      { id: 'ug-car2', x: 11.5, z: 7.0, halfW: 2.2, halfD: 1.05, height: 1.45, kind: 'car', color: 0xeab308 },
      { id: 'ug-b1', x: 0, z: -5.5, halfW: 0.55, halfD: 0.55, height: 1.1, kind: 'barrel', destructible: true, hp: 25, color: 0x0284c7 },
    ],
    initialPickups: [
      { kind: 'pipe', x: -2.8, z: 2.5 },
      { kind: 'medkit', x: 10.2, z: -2.5 },
      { kind: 'energy', x: -10.0, z: 1.5 },
    ],
  },

  'black-hq': {
    id: 'black-hq',
    index: 4,
    mode: 'brawler',
    name: 'The Black HQ',
    subtitle: 'District 05 · Neon Syndicate Penthouse',
    bossName: 'THE BOSS',
    bossTitle: 'Kingpin of Last Block',
    bossArchetypeTheme: 'the-boss',
    arenaHalfW: 16.5,
    arenaHalfD: 12.0,
    skyColor: 0x120b24,
    fogColor: 0x1b1035,
    fogNear: 24,
    fogFar: 68,
    sunColor: 0xffc88a,
    sunIntensity: 1.9,
    hemiSky: 0xa855f7,
    hemiGround: 0x0e7490,
    hemiIntensity: 1.05,
    floorTheme: 'neon',
    rewardCoins: 300,
    bossBonusCoins: 250,
    targetClearTimeSec: 135,
    introDialogue: [
      {
        speaker: 'You',
        role: 'hero',
        text: 'Neon floor, arcade cabinets, zero taste in interior design. Time to shut down this whole syndicate.',
        durationSec: 4.0,
      },
    ],
    miniBossDialogue: {
      speaker: 'Syndicate Captain (Mini-Boss)',
      role: 'thug',
      text: 'No unauthorized sneakers on the VIP dancefloor! Take him out!',
      durationSec: 3.5,
    },
    bossDialogue: [
      {
        speaker: 'THE BOSS',
        role: 'boss',
        text: 'Ah, the famous teal-shirt troublemaker! Every district fell, yet here you stand. Allow me to finish my espresso—then finish you!',
        durationSec: 4.5,
      },
      {
        speaker: 'You',
        role: 'hero',
        text: 'Save the speech. This is the Last Block—and we are taking our city back.',
        durationSec: 3.4,
      },
    ],
    victoryQuip: 'THE BOSS is out cold! The syndicate is dismantled and the entire city is cheering your name!',
    waves: [
      [
        { archetype: 'elite', x: 7.2, z: -3.2 },
        { archetype: 'elite', x: 7.2, z: 3.2 },
        { archetype: 'trickster', x: 11.0, z: 0 },
        { archetype: 'bruiser', x: -7.5, z: -3.0 },
      ],
      [
        { archetype: 'bruiser', x: 9.2, z: 0, isMiniBoss: true, name: 'Syndicate Captain' },
        { archetype: 'elite', x: -8.0, z: 3.5 },
        { archetype: 'elite', x: -8.0, z: -3.5 },
        { archetype: 'trickster', x: 8.5, z: 5.2 },
        { archetype: 'runner', x: 5.5, z: -5.2 },
      ],
    ],
    obstacles: [
      { id: 'hq-p1', x: -8.0, z: -5.5, halfW: 0.9, halfD: 0.9, height: 4.5, kind: 'pillar' },
      { id: 'hq-p2', x: 8.0, z: -5.5, halfW: 0.9, halfD: 0.9, height: 4.5, kind: 'pillar' },
      { id: 'hq-p3', x: -8.0, z: 5.5, halfW: 0.9, halfD: 0.9, height: 4.5, kind: 'pillar' },
      { id: 'hq-p4', x: 8.0, z: 5.5, halfW: 0.9, halfD: 0.9, height: 4.5, kind: 'pillar' },
      { id: 'hq-c1', x: -3.2, z: -5.0, halfW: 0.75, halfD: 0.75, height: 1.1, kind: 'crate', destructible: true, hp: 35 },
      { id: 'hq-c2', x: 3.2, z: 5.0, halfW: 0.75, halfD: 0.75, height: 1.1, kind: 'crate', destructible: true, hp: 35 },
    ],
    initialPickups: [
      { kind: 'pipe', x: -2.6, z: 2.8 },
      { kind: 'medkit', x: 10.5, z: -2.8 },
      { kind: 'energy', x: -10.5, z: 2.5 },
    ],
  },

  'coastal-chase': {
    id: 'coastal-chase',
    index: 5,
    mode: 'chase',
    name: 'Coastal Chase',
    subtitle: 'Bonus Mission · High-Speed Pursuit',
    bossName: 'PURSUIT SQUAD',
    bossTitle: 'Syndicate Interceptors',
    bossArchetypeTheme: 'chase',
    arenaHalfW: 6.5,
    arenaHalfD: 60,
    skyColor: 0x5ab1eb,
    fogColor: 0xaad4f0,
    fogNear: 38,
    fogFar: 115,
    sunColor: 0xfff0c4,
    sunIntensity: 2.35,
    hemiSky: 0x99dcff,
    hemiGround: 0xc2935b,
    hemiIntensity: 1.0,
    floorTheme: 'highway',
    rewardCoins: 160,
    bossBonusCoins: 90,
    targetClearTimeSec: 42,
    chaseDistance: 950,
    introDialogue: [
      {
        speaker: 'You',
        role: 'hero',
        text: 'Borrowed a convertible! Dodge the barricades, grab the gold, and outrun the Syndicate interceptors!',
        durationSec: 4.0,
      },
    ],
    miniBossDialogue: {
      speaker: 'Pursuit Radio',
      role: 'thug',
      text: 'All units! Box in that red convertible before he hits the finish bridge!',
      durationSec: 3.5,
    },
    bossDialogue: [],
    victoryQuip: 'Smoked the whole pursuit squad without a scratch on the paint! Ready for the next district.',
    waves: [],
    obstacles: [],
    initialPickups: [],
  },
};
