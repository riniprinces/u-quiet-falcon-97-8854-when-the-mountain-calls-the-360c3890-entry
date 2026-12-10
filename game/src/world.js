// When the Mountain Calls — the whole game engine, with no drawing and no
// browser in it: nine seeded regions, one quest, gear-gated hazards, ordinary
// encounters with a real choice, a pass that changes behind you, and death
// that ends the run. The renderer only reads this state; input only calls
// its verbs. Nothing here touches the DOM, so node can drive it headless.
//
// The returned game object IS the state: its verbs close over it and mutate
// it in place, so the renderer always sees the same object it was handed.

import {
  MAP_W, MAP_H, REGION_NAMES, REGION_BLURBS, TILE, PLAYER_HP,
  GEAR, CONSUMABLES, CREATURES, QUESTS, RETURN_CHANGES,
} from './config.js';
import { createRandom, hashSeed, pick, rangeInt } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_ENCOUNTER = 'encounter';
export const SCREEN_OVER = 'over';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function blankGrid(fill) {
  const grid = [];
  for (let y = 0; y < MAP_H; y += 1) grid.push(new Array(MAP_W).fill(fill));
  return grid;
}

function carveRoom(grid, x, y, w, h) {
  for (let ry = y; ry < y + h; ry += 1) {
    for (let rx = x; rx < x + w; rx += 1) grid[ry][rx] = TILE.FLOOR;
  }
}

function carveCorridor(grid, x0, y0, x1, y1) {
  let x = x0;
  let y = y0;
  while (x !== x1) {
    grid[y][x] = TILE.FLOOR;
    x += x1 > x ? 1 : -1;
  }
  while (y !== y1) {
    grid[y][x] = TILE.FLOOR;
    y += y1 > y ? 1 : -1;
  }
  grid[y][x] = TILE.FLOOR;
}

function openFloorSpots(grid) {
  const spots = [];
  for (let y = 1; y < MAP_H - 1; y += 1) {
    for (let x = 1; x < MAP_W - 1; x += 1) {
      if (grid[y][x] === TILE.FLOOR) spots.push([x, y]);
    }
  }
  return spots;
}

function randomSpot(random, grid) {
  const spots = openFloorSpots(grid);
  if (spots.length === 0) return null;
  return spots[Math.floor(random() * spots.length)];
}

function makeRegion(random, index) {
  const grid = blankGrid(TILE.WALL);
  const roomCount = 5 + Math.floor(random() * 3);
  const rooms = [];
  for (let i = 0; i < roomCount; i += 1) {
    const w = 8 + Math.floor(random() * 9);
    const h = 5 + Math.floor(random() * 4);
    const x = 2 + Math.floor(random() * (MAP_W - w - 4));
    const y = 2 + Math.floor(random() * (MAP_H - h - 4));
    carveRoom(grid, x, y, w, h);
    rooms.push({ x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2) });
  }
  for (let i = 1; i < rooms.length; i += 1) {
    carveCorridor(grid, rooms[i - 1].cx, rooms[i - 1].cy, rooms[i].cx, rooms[i].cy);
  }
  // Grass and pines dress the floor; pines block, grass does not.
  for (const [x, y] of openFloorSpots(grid)) {
    const roll = random();
    if (roll < 0.16) grid[y][x] = TILE.GRASS;
    else if (roll < 0.2) grid[y][x] = TILE.PINE;
  }
  const first = rooms[0];
  const last = rooms[rooms.length - 1];
  // Passes: down at the far room, up at the first room. Region 0 has the
  // trailhead exit instead of an up-pass; region 8 has no down-pass.
  if (index === 0) grid[first.cy][first.cx] = TILE.EXIT;
  else grid[first.cy][first.cx] = TILE.UP;
  if (index < 8) grid[last.cy][last.cx] = TILE.DOWN;
  // Hazards, placed after the passes so a hazard never sits on a pass tile.
  const hazardSpots = openFloorSpots(grid).filter(([x, y]) => grid[y][x] === TILE.FLOOR);
  function scatter(tile, count) {
    for (let i = 0; i < count; i += 1) {
      const spot = hazardSpots[Math.floor(random() * hazardSpots.length)];
      if (spot) grid[spot[1]][spot[0]] = tile;
    }
  }
  if (index >= 3) scatter(TILE.CHASM, 6);
  if (index >= 4) scatter(TILE.ICE, 6);
  if (index === 6) scatter(TILE.DARK, 9);
  if (index >= 5) scatter(TILE.ROCKFALL, 5);
  return {
    index, name: REGION_NAMES[index], blurb: REGION_BLURBS[index],
    grid, rooms, changed: false, changeKind: null,
    questSpot: null, creatures: [], gearKey: null, extraKey: {},
  };
}

function placeGear(random, regions) {
  const plan = [
    { region: 1, key: 'rope' },
    { region: 2, key: 'boots' },
    { region: 3, key: 'lantern' },
    { region: 4, key: 'pick' },
  ];
  for (const { region, key } of plan) {
    const spot = randomSpot(random, regions[region].grid);
    if (spot) {
      regions[region].grid[spot[1]][spot[0]] = TILE.GEAR;
      regions[region].gearKey = key;
    }
  }
  const extras = [
    { region: 1, key: 'ration' }, { region: 2, key: 'smoke' },
    { region: 3, key: 'ration' }, { region: 5, key: 'ration' },
    { region: 6, key: 'torch' }, { region: 7, key: 'smoke' },
  ];
  for (const { region, key } of extras) {
    const spot = randomSpot(random, regions[region].grid);
    if (spot) {
      regions[region].grid[spot[1]][spot[0]] = TILE.GEAR;
      regions[region].extraKey[`${spot[0]},${spot[1]}`] = key;
    }
  }
}

function placeCreatures(random, regions) {
  const kinds = Object.keys(CREATURES);
  for (let i = 1; i < 9; i += 1) {
    const count = 2 + Math.floor(random() * 2);
    for (let n = 0; n < count; n += 1) {
      const spot = randomSpot(random, regions[i].grid);
      if (!spot) continue;
      const kind = pick(random, kinds);
      regions[i].creatures.push({ kind, x: spot[0], y: spot[1], hp: CREATURES[kind].hp });
    }
  }
}

function placeQuest(random, regions, quest) {
  const region = regions[quest.targetRegion];
  const room = region.rooms[region.rooms.length - 1];
  const x = room.cx;
  const y = room.cy;
  if (quest.key === 'beast') {
    region.grid[y][x] = TILE.BEAST;
    region.creatures.push({ kind: 'beast', x, y, hp: 8, boss: true });
  } else {
    region.grid[y][x] = TILE.RELIC;
  }
  region.questSpot = { x, y };
}

function buildClue(quest) {
  const regionName = REGION_NAMES[quest.targetRegion];
  if (quest.key === 'relic') {
    return `An old climber told you: "The Sun Relic sleeps where the white pine stands — ${regionName}, region ${quest.targetRegion + 1}."`;
  }
  if (quest.key === 'curse') {
    return `A shepherd warned you: "The curse holds at the shrine — ${regionName}, region ${quest.targetRegion + 1}. Break it there."`;
  }
  return `A goatherd swore: "The Grey Beast dens on the high ground — ${regionName}, region ${quest.targetRegion + 1}. Drive it out."`;
}

export function createGame(seedLabel) {
  const seedNumber = hashSeed(seedLabel);
  const random = createRandom(seedNumber);
  const questKey = pick(random, ['relic', 'curse', 'beast']);
  const quest = { ...QUESTS[questKey] };
  const regions = [];
  for (let i = 0; i < 9; i += 1) regions.push(makeRegion(random, i));
  placeGear(random, regions);
  placeCreatures(random, regions);
  placeQuest(random, regions, quest);

  const start = regions[0].rooms[0];
  const game = {
    seedLabel,
    seedNumber,
    quest,
    questStage: 'seek',
    clue: buildClue(quest),
    regions,
    region: 0,
    maxRegion: 0,
    px: start.cx,
    py: start.cy,
    hp: PLAYER_HP,
    maxHp: PLAYER_HP,
    turns: 0,
    gear: [],
    items: { ration: 1, torch: 0, smoke: 0 },
    log: [],
    screen: SCREEN_TITLE,
    encounter: null,
    over: null,
    kills: 0,
    changesSeen: 0,
  };

  game.say = function say(text) {
    game.log.push(text);
    if (game.log.length > 40) game.log.shift();
  };

  game.tileAt = function tileAt(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return TILE.WALL;
    return game.regions[game.region].grid[y][x];
  };

  game.creatureAt = function creatureAt(x, y) {
    return game.regions[game.region].creatures.find((c) => c.x === x && c.y === y) || null;
  };

  game.hasGear = function hasGear(key) {
    return game.gear.includes(key);
  };

  function gateFor(tile) {
    if (tile === TILE.CHASM) return game.hasGear('rope') ? null : 'A chasm yawns ahead — you need a Rope to cross it.';
    if (tile === TILE.ICE) return game.hasGear('boots') ? null : 'The ice slope is glass — you need Crampons to cross it.';
    if (tile === TILE.DARK) return game.hasGear('lantern') ? null : 'Darkness swallows the hollow — you need a Lantern to enter.';
    if (tile === TILE.ROCKFALL) return game.hasGear('pick') ? null : 'A rockfall blocks the way — you need a Pick to clear it.';
    return null;
  }

  function wanderCreatures() {
    const region = game.regions[game.region];
    for (const c of region.creatures) {
      if (c.boss) continue;
      const [dx, dy] = DIRS[Math.floor(random() * DIRS.length)];
      const nx = c.x + dx;
      const ny = c.y + dy;
      const tile = game.tileAt(nx, ny);
      if ((tile === TILE.FLOOR || tile === TILE.GRASS) && !game.creatureAt(nx, ny) && !(nx === game.px && ny === game.py)) {
        c.x = nx;
        c.y = ny;
      }
      // A creature that ends up beside you nips at you.
      if (Math.abs(c.x - game.px) + Math.abs(c.y - game.py) === 1 && game.screen === SCREEN_PLAY && game.hp > 0) {
        game.hp -= 1;
        game.say(`The ${CREATURES[c.kind].name} nips you. (-1 HP)`);
        if (game.hp <= 0) endRun('dead', "A ridge wolf's bite was the last thing you felt.");
      }
    }
  }

  game.applyReturnChange = function applyReturnChange(regionIndex) {
    const region = game.regions[regionIndex];
    if (region.changed) return;
    region.changed = true;
    const change = RETURN_CHANGES[regionIndex % RETURN_CHANGES.length];
    region.changeKind = change.key;
    game.changesSeen += 1;
    const spots = openFloorSpots(region.grid);
    if (change.key === 'collapse' && region.rooms.length > 1) {
      const a = region.rooms[0];
      const b = region.rooms[1];
      let x = a.cx;
      let y = a.cy;
      while (x !== b.cx) { region.grid[y][x] = TILE.WALL; x += b.cx > x ? 1 : -1; }
      while (y !== b.cy) { region.grid[y][x] = TILE.WALL; y += b.cy > y ? 1 : -1; }
    } else if (change.key === 'rockfall') {
      for (let i = 0; i < 6 && spots.length > 0; i += 1) {
        const s = spots[Math.floor(random() * spots.length)];
        region.grid[s[1]][s[0]] = TILE.ROCKFALL;
      }
    } else if (change.key === 'patrol') {
      const spot = randomSpot(random, region.grid);
      if (spot) region.creatures.push({ kind: 'wolf', x: spot[0], y: spot[1], hp: 3 });
    } else if (change.key === 'flood') {
      for (let i = 0; i < 8 && spots.length > 0; i += 1) {
        const s = spots[Math.floor(random() * spots.length)];
        region.grid[s[1]][s[0]] = TILE.WATER;
      }
    }
    game.say(change.text);
  };

  game.enterRegion = function enterRegion(index, fromDown) {
    game.region = index;
    const region = game.regions[index];
    const room = fromDown ? region.rooms[0] : region.rooms[region.rooms.length - 1];
    game.px = room.cx;
    game.py = room.cy;
    if (index > game.maxRegion) game.maxRegion = index;
    else if (index < game.maxRegion) game.applyReturnChange(index);
    game.say(`${region.name} — ${region.blurb}`);
    if (region.changeKind) {
      const change = RETURN_CHANGES.find((c) => c.key === region.changeKind);
      game.say(`This pass has changed: ${change.text}`);
    }
  };

  function endRun(kind, text) {
    game.screen = SCREEN_OVER;
    game.over = {
      kind,
      text,
      regionsReached: game.maxRegion + 1,
      turns: game.turns,
      gear: [...game.gear],
      quest: game.quest.name,
      questDone: game.questStage === 'done',
    };
  }

  function startEncounter(creature) {
    game.screen = SCREEN_ENCOUNTER;
    const isBeast = creature.boss === true;
    game.encounter = {
      creature,
      beast: isBeast,
      name: isBeast ? 'The Grey Beast' : CREATURES[creature.kind].name,
      options: isBeast
        ? [
          { key: '1', label: 'Fight it', detail: 'Drive it off by force. Costs 4 HP.' },
          { key: '2', label: 'Torch it out', detail: 'Needs 1 torch. No harm to you.' },
          { key: '3', label: 'Lure it away', detail: 'Needs 2 rations. It follows the food down the slope.' },
        ]
        : [
          { key: '1', label: 'Fight it', detail: 'You win, but it costs 1–3 HP.' },
          { key: '2', label: 'Lure it', detail: 'Needs 1 ration. It wanders off fed.' },
          { key: '3', label: 'Sneak past', detail: 'A 3-in-5 chance. If it spots you, it bites for 2 HP.' },
          { key: '4', label: 'Smoke bomb', detail: 'Needs 1 smoke bomb. It flees, coughing.' },
        ],
    };
    game.say(`A ${game.encounter.name} blocks your path! Choose: fight, lure, sneak, or smoke.`);
  }

  game.choose = function choose(choice) {
    const enc = game.encounter;
    if (!enc) return;
    const region = game.regions[game.region];
    const c = enc.creature;
    const removeCreature = () => {
      const i = region.creatures.indexOf(c);
      if (i >= 0) region.creatures.splice(i, 1);
    };
    game.turns += 1;
    if (enc.beast) {
      if (choice === '1') {
        game.hp -= 4;
        removeCreature();
        game.questStage = 'done';
        game.say('You drive the Grey Beast off the Summit, bleeding but unbowed. The quest is done — walk home.');
      } else if (choice === '2') {
        if (game.items.torch < 1) { game.say('You have no torch. Pick another choice.'); game.turns -= 1; return; }
        game.items.torch -= 1;
        removeCreature();
        game.questStage = 'done';
        game.say('Firelight sends the Grey Beast bounding down the slope. The quest is done — walk home.');
      } else if (choice === '3') {
        if (game.items.ration < 2) { game.say('You need 2 rations to lure the beast. Pick another choice.'); game.turns -= 1; return; }
        game.items.ration -= 2;
        removeCreature();
        game.questStage = 'done';
        game.say('The beast follows the trail of rations down the mountain. The quest is done — walk home.');
      } else {
        game.say('Choose 1, 2 or 3.');
        game.turns -= 1;
        return;
      }
    } else if (choice === '1') {
      const hurt = 1 + Math.floor(random() * 3);
      game.hp -= hurt;
      removeCreature();
      game.kills += 1;
      game.say(`You fight the ${enc.name} and win. It costs you ${hurt} HP.`);
    } else if (choice === '2') {
      if (game.items.ration < 1) { game.say('You have no ration to lure it with. Pick another choice.'); game.turns -= 1; return; }
      game.items.ration -= 1;
      removeCreature();
      game.say(`You toss a ration aside. The ${enc.name} trots off after it.`);
    } else if (choice === '3') {
      if (random() < 0.6) {
        removeCreature();
        game.say(`You slip past the ${enc.name} like a shadow. It never knew you were there.`);
      } else {
        game.hp -= 2;
        game.say(`The ${enc.name} spots you and bites! (-2 HP) It still blocks the way.`);
        if (game.hp <= 0) { game.encounter = null; endRun('dead', `The ${enc.name} brought you down on the pass.`); }
        return;
      }
    } else if (choice === '4') {
      if (game.items.smoke < 1) { game.say('You have no smoke bomb. Pick another choice.'); game.turns -= 1; return; }
      game.items.smoke -= 1;
      removeCreature();
      game.say(`Smoke blooms. The ${enc.name} flees, coughing.`);
    } else {
      game.say('Choose 1, 2, 3 or 4.');
      game.turns -= 1;
      return;
    }
    game.encounter = null;
    game.screen = SCREEN_PLAY;
    if (game.hp <= 0) endRun('dead', 'Your wounds caught up with you on the pass.');
  };

  function stepOnTile(tile) {
    const region = game.regions[game.region];
    if (tile === TILE.GEAR) {
      const key = region.extraKey[`${game.px},${game.py}`] || region.gearKey;
      const def = GEAR[key] || CONSUMABLES[key];
      if (GEAR[key]) {
        game.gear.push(key);
        game.say(`You found the ${def.name}! Now you can ${def.text}.`);
      } else if (CONSUMABLES[key]) {
        game.items[key] = (game.items[key] || 0) + 1;
        game.say(`You found a ${def.name}. (${def.text}.)`);
      }
      region.grid[game.py][game.px] = TILE.FLOOR;
      return;
    }
    if (tile === TILE.RELIC && game.questStage === 'seek') {
      if (game.quest.key === 'relic') {
        game.questStage = 'return';
        region.grid[game.py][game.px] = TILE.FLOOR;
        game.say('You lift the Sun Relic from its cairn. It is warm as a coal. Now walk it home to the Trailhead.');
      } else if (game.quest.key === 'curse') {
        game.questStage = 'done';
        region.grid[game.py][game.px] = TILE.FLOOR;
        game.say('You speak the old words at the shrine. The curse lifts like morning fog. Now walk home to the Trailhead.');
      }
      return;
    }
    if (tile === TILE.DOWN) {
      game.enterRegion(game.region + 1, true);
      return;
    }
    if (tile === TILE.UP) {
      game.enterRegion(game.region - 1, false);
      return;
    }
    if (tile === TILE.EXIT) {
      if (game.questStage === 'done' || game.questStage === 'return') {
        game.questStage = 'done';
        endRun('won', game.quest.key === 'relic'
          ? 'The Sun Relic is home. The mountain lets you go.'
          : game.quest.key === 'curse'
            ? 'The curse is broken and you are home. The mountain lets you go.'
            : 'The beast is gone and you are home. The mountain lets you go.');
      } else {
        game.say('The trail home waits — but your quest is not done. The mountain is still calling.');
      }
      return;
    }
    if (tile === TILE.WATER) game.say('Cold water soaks your boots.');
  }

  game.move = function move(dx, dy) {
    if (game.screen !== SCREEN_PLAY) return;
    const nx = game.px + dx;
    const ny = game.py + dy;
    const tile = game.tileAt(nx, ny);
    const creature = game.creatureAt(nx, ny);
    if (creature) {
      startEncounter(creature);
      return;
    }
    if (tile === TILE.WALL || tile === TILE.PINE) {
      game.say(tile === TILE.PINE ? 'A pine blocks the way.' : 'Rock. The mountain says no.');
      return;
    }
    const gate = gateFor(tile);
    if (gate) {
      game.say(gate);
      return;
    }
    if (tile === TILE.ROCKFALL && game.hasGear('pick')) {
      game.regions[game.region].grid[ny][nx] = TILE.FLOOR;
      game.say('Your pick rings on stone. The rockfall clears.');
    }
    game.px = nx;
    game.py = ny;
    game.turns += 1;
    stepOnTile(tile);
    if (game.screen === SCREEN_PLAY) wanderCreatures();
    if (game.hp <= 0 && game.screen === SCREEN_PLAY) endRun('dead', 'Your wounds caught up with you on the pass.');
  };

  game.wait = function wait() {
    if (game.screen !== SCREEN_PLAY) return;
    game.turns += 1;
    game.say('You wait, listening to the mountain.');
    wanderCreatures();
  };

  game.rest = function rest() {
    if (game.screen !== SCREEN_PLAY) return;
    game.turns += 1;
    const healed = Math.min(2, game.maxHp - game.hp);
    game.hp += healed;
    game.say(healed > 0 ? `You rest and catch your breath. (+${healed} HP)` : 'You rest, but you are already hale.');
    wanderCreatures();
  };

  game.begin = function begin() {
    game.screen = SCREEN_PLAY;
    game.say(`Seed ${game.seedLabel}. Quest: ${game.quest.name}.`);
    game.say(game.clue);
    game.say(`${REGION_NAMES[0]} — ${REGION_BLURBS[0]}`);
    game.say('Move with arrows or WASD. (.) wait, (R) rest, (I) gear, (H) help.');
  };

  // Staging helpers the screenshot scenes use: they drive the real engine.
  game.placePlayer = function placePlayer(regionIndex, x, y) {
    game.region = regionIndex;
    game.px = x;
    game.py = y;
    if (regionIndex > game.maxRegion) game.maxRegion = regionIndex;
  };

  game.giveGear = function giveGear(key) {
    if (!game.gear.includes(key)) game.gear.push(key);
  };

  game.addItem = function addItem(key, n) {
    game.items[key] = (game.items[key] || 0) + n;
  };

  game.forceEncounter = function forceEncounter(kind) {
    const region = game.regions[game.region];
    const spots = openFloorSpots(region.grid).filter(([x, y]) => Math.abs(x - game.px) + Math.abs(y - game.py) > 2);
    const spot = spots.length > 0 ? spots[Math.floor(random() * spots.length)] : [game.px + 1, game.py];
    const creature = { kind, x: spot[0], y: spot[1], hp: CREATURES[kind].hp };
    region.creatures.push(creature);
    // Stand the player on a floor tile right beside it, then open the choice.
    const candidates = DIRS
      .map(([dx, dy]) => [creature.x + dx, creature.y + dy])
      .filter(([x, y]) => game.tileAt(x, y) === TILE.FLOOR || game.tileAt(x, y) === TILE.GRASS);
    const stand = candidates.length > 0 ? candidates[0] : [creature.x - 1, creature.y];
    game.px = stand[0];
    game.py = stand[1];
    startEncounter(creature);
  };

  game.finishRun = function finishRun(kind) {
    if (kind === 'won') {
      game.questStage = 'done';
      endRun('won', game.quest.key === 'relic'
        ? 'The Sun Relic is home. The mountain lets you go.'
        : game.quest.key === 'curse'
          ? 'The curse is broken and you are home. The mountain lets you go.'
          : 'The beast is gone and you are home. The mountain lets you go.');
    } else {
      endRun('dead', 'The cold found you first, high on the pass.');
    }
  };

  return game;
}
