// When the Mountain Calls — everything the player sees: the ASCII map, the
// HUD panel naming seed, region, quest, clue and gear, the message log, the
// encounter choices and the run's end. It reads the engine's state and never
// changes it; every decision lives in world.js.

import { PALETTE, TILE, MAP_FONT_PX, REGION_NAMES } from './config.js';

const TILE_STYLE = {
  [TILE.WALL]: { ch: '#', color: '#5a6478' },
  [TILE.FLOOR]: { ch: '.', color: '#6d7688' },
  [TILE.GRASS]: { ch: ',', color: '#7ec850' },
  [TILE.PINE]: { ch: 'T', color: '#4f9e4a' },
  [TILE.WATER]: { ch: '~', color: '#4fa3e8' },
  [TILE.ICE]: { ch: '^', color: '#bfe8ff' },
  [TILE.CHASM]: { ch: '=', color: '#e8912d' },
  [TILE.DARK]: { ch: 'D', color: '#7a6fb0' },
  [TILE.ROCKFALL]: { ch: 'R', color: '#b08a5a' },
  [TILE.DOWN]: { ch: '>', color: '#ffd75e' },
  [TILE.UP]: { ch: '<', color: '#ffd75e' },
  [TILE.EXIT]: { ch: 'X', color: '#ffd75e' },
  [TILE.GEAR]: { ch: '*', color: '#ffd75e' },
  [TILE.RELIC]: { ch: '?', color: '#ffd75e' },
  [TILE.BEAST]: { ch: 'B', color: '#e5534b' },
};

const CREATURE_STYLE = {
  wolf: { ch: 'w', color: '#e5534b' },
  bat: { ch: 'b', color: '#b48ce8' },
  crow: { ch: 'c', color: '#8b93a3' },
  beast: { ch: 'B', color: '#e5534b' },
};

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function createRenderer(root) {
  const mapEl = root.querySelector('#map');
  const hudEl = root.querySelector('#hud');
  const logEl = root.querySelector('#log');
  const panelEl = root.querySelector('#panel');
  const endEl = root.querySelector('#end');
  const cells = [];
  for (let y = 0; y < 22; y += 1) {
    const row = document.createElement('div');
    row.className = 'map-row';
    for (let x = 0; x < 64; x += 1) {
      const cell = document.createElement('span');
      cell.className = 'cell';
      row.appendChild(cell);
      cells.push(cell);
    }
    mapEl.appendChild(row);
  }

  function drawMap(game) {
    const region = game.regions[game.region];
    const seeDark = game.hasGear('lantern');
    for (let y = 0; y < 22; y += 1) {
      for (let x = 0; x < 64; x += 1) {
        const cell = cells[y * 64 + x];
        let ch = ' ';
        let color = '#6d7688';
        const tile = region.grid[y][x];
        if (x === game.px && y === game.py) {
          ch = '@';
          color = PALETTE.bright;
        } else {
          const creature = region.creatures.find((c) => c.x === x && c.y === y);
          if (creature) {
            const style = CREATURE_STYLE[creature.kind] || CREATURE_STYLE.wolf;
            ch = style.ch;
            color = style.color;
          } else if (tile === TILE.DARK && !seeDark) {
            ch = ' ';
            color = '#0d1117';
          } else {
            const style = TILE_STYLE[tile] || TILE_STYLE[TILE.FLOOR];
            ch = style.ch;
            color = style.color;
          }
        }
        cell.textContent = ch;
        cell.style.color = color;
        cell.style.fontWeight = ch === '@' || ch === '?' || ch === 'B' || ch === '*' ? '700' : '400';
      }
    }
  }

  function gearLine(game) {
    const names = { rope: 'Rope', boots: 'Crampons', lantern: 'Lantern', pick: 'Pick' };
    const carried = game.gear.map((k) => names[k] || k);
    if (carried.length === 0) carried.push('— none yet —');
    const items = [];
    if (game.items.ration > 0) items.push(`Ration x${game.items.ration}`);
    if (game.items.torch > 0) items.push(`Torch x${game.items.torch}`);
    if (game.items.smoke > 0) items.push(`Smoke x${game.items.smoke}`);
    return { carried: carried.join(' · '), items: items.length > 0 ? items.join(' · ') : '—' };
  }

  function drawHud(game) {
    const gear = gearLine(game);
    const stage = game.questStage === 'seek'
      ? 'Find it'
      : game.questStage === 'return'
        ? 'Bring it home'
        : 'Done';
    hudEl.innerHTML = '';
    const rows = [
      ['SEED', game.seedLabel],
      ['REGION', `${game.region + 1} / 9 — ${REGION_NAMES[game.region]}`],
      ['QUEST', `${game.quest.name}  [${stage}]`],
      ['CLUE', game.clue],
      ['GEAR', gear.carried],
      ['PACK', gear.items],
      ['HEALTH', `${game.hp} / ${game.maxHp} HP`],
      ['TURNS', String(game.turns)],
    ];
    for (const [label, value] of rows) {
      const row = el('div', 'hud-row');
      row.appendChild(el('span', 'hud-label', label));
      row.appendChild(el('span', 'hud-value', value));
      hudEl.appendChild(row);
    }
    const questGoal = el('div', 'hud-goal', game.quest.goal);
    hudEl.appendChild(questGoal);
  }

  function drawLog(game) {
    logEl.innerHTML = '';
    for (const line of game.log.slice(-5)) {
      logEl.appendChild(el('div', 'log-line', line));
    }
  }

  function drawPanel(game) {
    panelEl.innerHTML = '';
    if (game.screen === 'title') {
      panelEl.appendChild(el('div', 'panel-title', 'WHEN THE MOUNTAIN CALLS'));
      panelEl.appendChild(el('div', 'panel-text',
        'One adventurer. Nine regions. One quest. Cross the pass, settle what waits at the top, and walk home — the mountain changes behind you.'));
      panelEl.appendChild(el('div', 'panel-text',
        'Move: arrows / WASD · Wait: . · Rest: R · Gear: I · Help: H · Press Enter to begin.'));
      panelEl.appendChild(el('div', 'panel-credit',
        'Art: original ASCII — no external art · When the Mountain Calls · built for make.fun'));
      return;
    }
    if (game.screen === 'encounter' && game.encounter) {
      const enc = game.encounter;
      panelEl.appendChild(el('div', 'panel-title', `ENCOUNTER — ${enc.name.toUpperCase()}`));
      panelEl.appendChild(el('div', 'panel-text',
        enc.beast
          ? 'The Grey Beast bars the summit. What do you do?'
          : 'It blocks your path. Every choice costs something. What do you do?'));
      for (const option of enc.options) {
        const line = el('div', 'panel-option');
        line.appendChild(el('span', 'opt-key', option.key));
        line.appendChild(el('span', 'opt-label', option.label));
        line.appendChild(el('span', 'opt-detail', option.detail));
        panelEl.appendChild(line);
      }
      return;
    }
    if (game.screen === 'over' && game.over) {
      const over = game.over;
      panelEl.appendChild(el('div', 'panel-title',
        over.kind === 'won' ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU'));
      panelEl.appendChild(el('div', 'panel-text', over.text));
      panelEl.appendChild(el('div', 'panel-text',
        `Outcome: ${over.kind === 'won' ? 'QUEST COMPLETE — you came home.' : 'YOU DIED on the pass.'} ` +
        `Regions reached: ${over.regionsReached}/9 · Turns: ${over.turns} · Quest: ${over.quest} (${over.questDone ? 'done' : 'unfinished'}) · Gear found: ${over.gear.length > 0 ? over.gear.join(', ') : 'none'}.`));
      panelEl.appendChild(el('div', 'panel-text', 'Press N for a new mountain, or Enter to try this seed again.'));
      panelEl.appendChild(el('div', 'panel-credit',
        'Art: original ASCII — no external art · When the Mountain Calls · built for make.fun'));
      return;
    }
    panelEl.appendChild(el('div', 'panel-text',
      'Move: arrows / WASD · Wait: . · Rest: R · Gear: I · Help: H'));
    panelEl.appendChild(el('div', 'panel-credit',
      'Art: original ASCII — no external art · When the Mountain Calls · built for make.fun'));
  }

  function draw(game) {
    drawMap(game);
    drawHud(game);
    drawLog(game);
    drawPanel(game);
    endEl.textContent = game.screen === 'over' && game.over
      ? (game.over.kind === 'won' ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU')
      : '';
  }

  return { draw };
}
