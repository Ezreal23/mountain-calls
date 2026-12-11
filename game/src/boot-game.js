// boot-game.js — wires keyboard turns to the rules and draws. The
// ?shot= scenes stage real game states (an encounter mid-wind-up, the
// changed return, the run's end) through the same rules and renderer,
// so screenshots are renders of the game itself, never mock-ups.
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
let world = buildPass(seedFromQuery());

function announce(w) {
  log(w, 'Seed ' + w.seed + ': ' + QUESTS[w.questKind].title + '. Nine regions between you and the Summit Shrine.');
  log(w, QUESTS[w.questKind].clue);
  log(w, 'Gear gates the danger: find it before the terrain that needs it. Bump a foe to strike; watch its wind-up.');
}
announce(world);

function stageShot(name) {
  const w = world, p = w.player;
  if (name === 'cover') {
    p.gear.add('crampons');
    log(w, 'Picked up crampons — bite on ice: no sliding.');
    log(w, 'Region 1/9, Trailhead Pines. The Frozen Tarn (3) and Crevasse Fields (6) wait beyond.');
  } else if (name === 'encounter') {
    // A wolf winds up beside ice and a brazier in the Wind Saddle:
    // strike, shove, brace, stone, bell — the ordinary choice.
    p.x = 27; p.y = 13; p.dir = [1, 0]; p.hp = 9; p.turn = 87;
    w.turn = 87;
    for (const g of ['crampons', 'rope', 'axe', 'bell']) p.gear.add(g);
    w.tiles[13][29] = '='; w.tiles[13][30] = '='; w.tiles[13][31] = '='; w.tiles[12][29] = '*';
    w.enemies = w.enemies.filter((e) => Math.abs(e.x - p.x) + Math.abs(e.y - p.y) > 6);
    w.enemies.push({ kind: 'wolf', x: 28, y: 13, hp: 4, maxHp: 4, dmg: 2, glyph: 'w', intent: 'windup', distracted: 0, stunned: 0 });
    log(w, 'The wolf winds up — it strikes NEXT turn. Brace B, shove F onto the ice, step away, or trade.');
    log(w, 'Ice (=) to its east, a brazier (*) north: the ground is a weapon if you aim it.');
  } else if (name === 'return') {
    for (const g of ['crampons', 'rope', 'lantern', 'axe', 'bell', 'shield']) p.gear.add(g);
    p.x = 47; p.y = 22; p.hp = 8; w.turn = 176;
    w.enemies = w.enemies.filter((e) => e.kind !== 'beast');
    settleQuest(w);
    log(w, 'Region 9/9 behind you. The way back is not the way you came.');
  } else if (name === 'end') {
    for (const g of ['crampons', 'rope', 'lantern', 'axe', 'bell']) p.gear.add(g);
    p.x = 1; p.y = 4; p.hp = 6; w.turn = 214;
    w.objectiveDone = true; w.changed = true; w.over = 'won';
    log(w, 'You come down through the changed pass, alive.');
  }
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);

function draw() {
  drawGame(ctx, world);
  const status = document.getElementById('status');
  if (status) status.textContent = world.log[world.log.length - 1] || '';
}
draw();
if (shot) requestAnimationFrame(() => { draw(); window.__shotReady = true; });

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
};
addEventListener('keydown', (event) => {
  const k = event.key;
  if (k === 'n' || k === 'N') {
    world = buildPass(Math.floor(Math.random() * 900000000) + 1);
    announce(world); draw(); return;
  }
  if (k === 'r' || k === 'R') { world = buildPass(world.seed); announce(world); draw(); return; }
  let action = null;
  if (MOVES[k]) action = { type: 'move', dx: MOVES[k][0], dy: MOVES[k][1] };
  else if (k === '.' || k === ' ') action = { type: 'wait' };
  else if (k === 'b' || k === 'B') action = { type: 'brace' };
  else if (k === 'f' || k === 'F') action = { type: 'shove' };
  else if (k === 't' || k === 'T') action = { type: 'throw' };
  else if (k === 'g' || k === 'G') action = { type: 'gear' };
  if (action) { event.preventDefault(); takeTurn(world, action); draw(); }
});
