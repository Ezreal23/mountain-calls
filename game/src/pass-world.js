// pass-world.js — builds the seeded pass: nine connected regions in a
// 3x3 grid, one quest chosen by the seed, a true clue, and gear placed
// so the way forward is gated by what you carry, not by a key hunt.
'use strict';

const MAP_W = 57, MAP_H = 27, REG_W = 19, REG_H = 9;
const REGION_NAMES = [
  'Trailhead Pines', 'Scree Slopes', 'The Frozen Tarn',
  'Ember Hollow', 'The Wind Saddle', 'Crevasse Fields',
  'Lantern Dark', 'Goat Steps', 'The Summit Shrine',
];
const GEAR_INFO = {
  crampons: { glyph: 'c', name: 'crampons', use: 'bite on ice: no sliding' },
  rope: { glyph: 'r', name: 'climbing rope', use: 'cross crevasses ~' },
  lantern: { glyph: 'l', name: 'storm lantern', use: 'see in the Lantern Dark' },
  axe: { glyph: 'a', name: 'ice axe', use: 'hit harder, chop pines' },
  bell: { glyph: 'e', name: 'bronze bell', use: 'G rings it: beasts flinch' },
  salt: { glyph: 's', name: 'grave salt', use: 'break a curse safely' },
  shield: { glyph: 'o', name: 'round shield', use: 'brace B blocks fully' },
};
const QUESTS = {
  relic: {
    title: 'Recover the Sun Relic',
    goal: 'Take the Sun Relic (R) from the Summit Shrine, then return to the trailhead >.',
    clue: 'Clue (true): the Relic sleeps past ice and crevasse. Crampons bite where boots skate; a rope crosses what feet cannot.',
  },
  curse: {
    title: 'Break the Pass Curse',
    goal: 'Reach the cursed shrine (Y) in the Summit Shrine and break it with grave salt, then return to the trailhead >.',
    clue: 'Clue (true): the curse bites bare hands. Grave salt, kept dry in the Ember Hollow, breaks it without a wound.',
  },
  beast: {
    title: 'Drive Out the Pass Beast',
    goal: 'Face the beast (B) at the Summit Shrine and drive it out — bell, axe or the ground itself — then return to the trailhead >.',
    clue: 'Clue (true): the beast hates bronze. A rung bell makes it flinch; ice and fire finish what courage starts.',
  },
};

function regionOf(x, y) {
  return Math.min(2, Math.floor(y / REG_H)) * 3 + Math.min(2, Math.floor(x / REG_W));
}
function key(x, y) { return x + ',' + y; }

function buildPass(seed) {
  const rng = makeRng(seed);
  const questKind = ['relic', 'curse', 'beast'][seed % 3];
  const tiles = [];
  for (let y = 0; y < MAP_H; y++) {
    const row = [];
    for (let x = 0; x < MAP_W; x++) {
      const edge = x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1;
      const seamX = x % REG_W === 0 && x > 0;
      const seamY = y % REG_H === 0 && y > 0;
      row.push(edge || seamX || seamY ? '^' : '.');
    }
    tiles.push(row);
  }
  // Gates through every seam, so all nine regions connect in a ring and
  // across: the pass can be crossed more than one way, which is what
  // makes the changed return journey a route choice, not a corridor.
  const gates = [];
  for (let ry = 0; ry < 3; ry++) for (let rx = 0; rx < 2; rx++) {
    const gx = (rx + 1) * REG_W, gy = ry * REG_H + rng.range(2, REG_H - 3);
    tiles[gy][gx] = '+'; gates.push({ x: gx, y: gy });
  }
  for (let ry = 0; ry < 2; ry++) for (let rx = 0; rx < 3; rx++) {
    const gy = (ry + 1) * REG_H, gx = rx * REG_W + rng.range(2, REG_W - 3);
    tiles[gy][gx] = '+'; gates.push({ x: gx, y: gy });
  }
  const free = (x, y) => tiles[y][x] === '.';
  function scatter(region, glyph, count) {
    const rx = (region % 3) * REG_W, ry = Math.floor(region / 3) * REG_H;
    let placed = 0, guard = 0;
    while (placed < count && guard++ < 400) {
      const x = rx + rng.range(1, REG_W - 2), y = ry + rng.range(1, REG_H - 2);
      if (free(x, y)) { tiles[y][x] = glyph; placed++; }
    }
  }
  // Each region has one readable terrain idea, so the map teaches the
  // tactics: ice slides, scree stuns, braziers burn, crevasses swallow.
  scatter(0, 'T', 14); scatter(0, '#', 4);
  scatter(1, ':', 26); scatter(1, '#', 8);
  scatter(2, '=', 60); scatter(2, '#', 5);
  scatter(3, 'T', 10); scatter(3, '*', 5); scatter(3, '#', 5);
  scatter(4, ':', 18); scatter(4, '=', 16); scatter(4, '#', 7);
  for (let y = 1; y < REG_H - 1; y++) tiles[REG_H + y][2 * REG_W + 9] = '~';
  tiles[REG_H + rng.range(2, 6)][2 * REG_W + 9] = '.'; // one narrow snow bridge
  scatter(5, '~', 8); scatter(5, '=', 12);
  scatter(6, '#', 22); scatter(6, 'T', 6);
  scatter(7, ':', 20); scatter(7, '#', 10); scatter(7, '=', 8);
  scatter(8, '=', 14); scatter(8, '*', 3); scatter(8, '#', 6);

  const world = {
    seed, questKind, tiles, gates,
    items: new Map(), enemies: [], log: [],
    player: { x: 2, y: 4, hp: 12, maxHp: 12, gear: new Set(), stones: 3, dir: [1, 0] },
    objectiveDone: false, changed: false, over: null, turn: 0, braced: false,
    exit: { x: 1, y: 4 },
  };
  tiles[4][1] = '>';
  tiles[4][3] = '!'; // the clue signpost, beside the trailhead
  function putItem(region, gear) {
    const rx = (region % 3) * REG_W, ry = Math.floor(region / 3) * REG_H;
    for (let guard = 0; guard < 400; guard++) {
      const x = rx + rng.range(1, REG_W - 2), y = ry + rng.range(1, REG_H - 2);
      if (free(x, y) && !world.items.has(key(x, y))) { world.items.set(key(x, y), gear); return { x, y }; }
    }
    return null;
  }
  // Gear sits one region before the danger it answers: crampons before
  // the tarn, rope before the crevasses, lantern before the dark.
  putItem(0, 'crampons'); putItem(1, 'rope'); putItem(3, 'lantern');
  putItem(3, 'salt'); putItem(4, 'axe'); putItem(4, 'bell'); putItem(7, 'shield');
  const shrine = { x: 2 * REG_W + 15, y: 2 * REG_H + 4 };
  world.shrine = shrine;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) tiles[shrine.y + dy][shrine.x + dx] = '.';
  if (questKind === 'relic') tiles[shrine.y][shrine.x] = 'R';
  if (questKind === 'curse') tiles[shrine.y][shrine.x] = 'Y';
  function addEnemy(kind, region) {
    const rx = (region % 3) * REG_W, ry = Math.floor(region / 3) * REG_H;
    for (let guard = 0; guard < 400; guard++) {
      const x = rx + rng.range(2, REG_W - 3), y = ry + rng.range(1, REG_H - 2);
      if (free(x, y) && !world.enemies.some((e) => e.x === x && e.y === y)) {
        const stats = { wolf: [4, 2, 'w'], bandit: [6, 2, 'b'], wraith: [5, 3, 'W'], beast: [12, 3, 'B'] }[kind];
        world.enemies.push({ kind, x, y, hp: stats[0], maxHp: stats[0], dmg: stats[1], glyph: stats[2], intent: 'prowl', distracted: 0, stunned: 0 });
        return;
      }
    }
  }
  addEnemy('wolf', 1); addEnemy('wolf', 2); addEnemy('bandit', 3);
  addEnemy('wolf', 4); addEnemy('wraith', 6); addEnemy('bandit', 7); addEnemy('wolf', 8);
  if (questKind === 'beast') {
    world.enemies.push({ kind: 'beast', x: shrine.x, y: shrine.y, hp: 12, maxHp: 12, dmg: 3, glyph: 'B', intent: 'prowl', distracted: 0, stunned: 0 });
  }
  world.rng = rng;
  return world;
}
