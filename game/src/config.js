// When the Mountain Calls — every tuning number, name and colour in one place.
// The game is a seeded ASCII roguelike: nine mountain regions, one @ adventurer,
// one quest per seed, and gear that opens the way through hazards.

export const MAP_W = 64;
export const MAP_H = 22;

export const REGION_NAMES = [
  'Trailhead',
  'Pine Hollow',
  'Goat Track',
  'Scree Field',
  'Old Shrine',
  'Wind Gap',
  'Dark Hollow',
  'White Pine',
  'The Summit',
];

export const REGION_BLURBS = [
  'Where the path leaves the last village.',
  'Tall pines, soft ground, a cold stream.',
  'A narrow track cut for goats, not people.',
  'Loose stone under every step.',
  'A roof of fallen slabs. Someone prayed here.',
  'Wind that never stops. The pass narrows.',
  'The light fails here. Bring a lantern.',
  'One white pine, taller than the rest.',
  'The top of the world. The mountain listens.',
];

// Tiles. The map is text; each tile is one character with one colour.
export const TILE = {
  WALL: '#',
  FLOOR: '.',
  GRASS: ',',
  PINE: 'T',
  WATER: '~',
  ICE: '^',
  CHASM: '=',
  DARK: 'D',
  ROCKFALL: 'R',
  DOWN: '>',
  UP: '<',
  EXIT: 'X',
  GEAR: '*',
  RELIC: '?',
  SHRINE: '?',
  BEAST: 'B',
};

export const PLAYER_HP = 10;

export const GEAR = {
  rope: { key: 'rope', name: 'Rope', glyph: 'R', text: 'cross a chasm' },
  boots: { key: 'boots', name: 'Crampons', glyph: 'B', text: 'cross ice and scree' },
  lantern: { key: 'lantern', name: 'Lantern', glyph: 'L', text: 'enter the dark hollow' },
  pick: { key: 'pick', name: 'Pick', glyph: 'P', text: 'clear a rockfall' },
};

export const CONSUMABLES = {
  ration: { key: 'ration', name: 'Ration', glyph: 'r', text: 'lure a creature, or eat to rest' },
  torch: { key: 'torch', name: 'Torch', glyph: 't', text: 'drive out the beast' },
  smoke: { key: 'smoke', name: 'Smoke bomb', glyph: 's', text: 'slip past a creature' },
};

export const CREATURES = {
  wolf: { key: 'wolf', name: 'Ridge Wolf', glyph: 'w', hp: 3 },
  bat: { key: 'bat', name: 'Cave Bat', glyph: 'b', hp: 2 },
  crow: { key: 'crow', name: 'Stone Crow', glyph: 'c', hp: 2 },
};

export const QUESTS = {
  relic: {
    key: 'relic',
    name: 'Recover the Relic',
    goal: 'Find the Sun Relic at the Summit, then walk it home to the Trailhead.',
    targetRegion: 8,
    targetName: 'the Sun Relic',
  },
  curse: {
    key: 'curse',
    name: 'Break the Curse',
    goal: 'Reach the Old Shrine and break the curse, then walk home to the Trailhead.',
    targetRegion: 4,
    targetName: 'the Old Shrine',
  },
  beast: {
    key: 'beast',
    name: 'Drive Out the Beast',
    goal: 'Drive the Grey Beast from the Summit, then walk home to the Trailhead.',
    targetRegion: 8,
    targetName: 'the Grey Beast',
  },
};

// What the pass does to itself when you walk back through it.
export const RETURN_CHANGES = [
  { key: 'collapse', text: 'The trail behind you has COLLAPSED — the way back is walled off.' },
  { key: 'rockfall', text: 'Fresh ROCKFALL blocks the pass — a pick will clear it.' },
  { key: 'patrol', text: 'A patrol has SHIFTED — something new hunts this slope now.' },
  { key: 'flood', text: 'The crossing has FLOODED — cold water where the trail was.' },
];

export const PALETTE = {
  bg: '#0d1117',
  panel: '#161c26',
  panelEdge: '#2b3547',
  text: '#e8e4d8',
  bright: '#ffd75e',
  dim: '#8b93a3',
  green: '#7ec850',
  blue: '#6fb3e8',
  red: '#e5534b',
  orange: '#e8912d',
  purple: '#b48ce8',
  cyan: '#4fc3c7',
};

export const FONT = '"DejaVu Sans Mono", "Courier New", monospace';
export const MAP_FONT_PX = 19;
export const SHOT_SEED = 20261210;
export const SHOT_SEED_LABEL = 'MTN-20261210';
