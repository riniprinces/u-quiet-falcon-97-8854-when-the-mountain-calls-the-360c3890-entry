// When the Mountain Calls — the four screenshot scenes. Each one drives the
// real engine in place on the live game, so the frame is what a short game
// really looks like and the same seed always gives the same frame.
//   cover     — the HUD, the map and the quest at a glance, mid-climb.
//   encounter — an ordinary encounter with its real choice on screen.
//   return    — the pass changed on the way back.
//   end       — the run's end, its outcome, and the credits line.

import { SCREEN_PLAY } from './world.js';

function stageCover(game) {
  // Region 4, Scree Field: the adventurer stands mid-climb with rope and
  // crampons already found, where the pass, a chasm and the quest all read.
  const region = game.regions[3];
  const room = region.rooms[region.rooms.length - 1];
  game.placePlayer(3, room.cx, room.cy);
  game.giveGear('rope');
  game.giveGear('boots');
  game.addItem('ration', 1);
  game.turns = 87;
  game.say('You cross the Scree Field, rope and crampons in your pack.');
  game.say('The white pine is still far above you. Keep climbing.');
}

function stageEncounter(game) {
  // Region 5, Old Shrine: a ridge wolf steps into the trail and the choice
  // panel opens — fight, lure, sneak, or smoke.
  const region = game.regions[4];
  const room = region.rooms[1] || region.rooms[0];
  game.placePlayer(4, room.cx, room.cy);
  game.giveGear('rope');
  game.giveGear('boots');
  game.addItem('ration', 1);
  game.addItem('smoke', 1);
  game.turns = 142;
  game.forceEncounter('wolf');
}

function stageReturn(game) {
  // The climb is done; the adventurer walks home through region 5, and the
  // pass has changed behind them — rockfall, a shifted patrol, floodwater.
  const region = game.regions[4];
  game.placePlayer(4, region.rooms[0].cx, region.rooms[0].cy);
  game.giveGear('rope');
  game.giveGear('boots');
  game.giveGear('lantern');
  game.giveGear('pick');
  game.questStage = 'return';
  game.turns = 301;
  game.maxRegion = 8;
  game.applyReturnChange(4);
  game.say('You turn for home, the quest settled. The pass is not the pass you climbed.');
}

function stageEnd(game) {
  // The run is over: quest complete, home reached, the outcome on screen.
  const region = game.regions[0];
  game.placePlayer(0, region.rooms[0].cx, region.rooms[0].cy);
  game.giveGear('rope');
  game.giveGear('boots');
  game.giveGear('lantern');
  game.giveGear('pick');
  game.turns = 412;
  game.maxRegion = 8;
  game.finishRun('won');
}

/** Stage `name` on the live game and leave it on the play screen. */
export function stageShot(name, game) {
  game.begin();
  game.screen = SCREEN_PLAY;
  if (name === 'encounter') stageEncounter(game);
  else if (name === 'return') stageReturn(game);
  else if (name === 'end') stageEnd(game);
  else stageCover(game);
  return game;
}
