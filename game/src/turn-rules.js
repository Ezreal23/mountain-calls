// turn-rules.js — one keyboard turn at a time. The tactical heart:
// enemies telegraph a wind-up before they strike, so an ordinary
// encounter is a choice — trade blows, brace, shove them onto ice,
// fire or scree, throw a stone to draw them off, or ring the bell.
'use strict';

function tileAt(w, x, y) {
  return x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? '^' : w.tiles[y][x];
}
function enemyAt(w, x, y) { return w.enemies.find((e) => e.x === x && e.y === y); }
function log(w, text) { w.log.push(text); if (w.log.length > 60) w.log.shift(); }
function has(w, gear) { return w.player.gear.has(gear); }
function solidFor(w, x, y, isPlayer) {
  const t = tileAt(w, x, y);
  if (t === '^' || t === '#' || t === 'T' || t === '*' || t === '!') return true;
  if (t === '~') return !(isPlayer && has(w, 'rope'));
  if (t === 'R' || t === 'Y') return false;
  return false;
}

function hurtPlayer(w, dmg, why) {
  if (w.braced) dmg = has(w, 'shield') ? 0 : Math.ceil(dmg / 2);
  w.player.hp -= dmg;
  log(w, why + ' (-' + dmg + ' HP' + (w.braced ? ', braced' : '') + ')');
  if (w.player.hp <= 0) { w.player.hp = 0; w.over = 'dead'; log(w, 'The mountain keeps you. Death ends the run.'); }
}
function hurtEnemy(w, e, dmg, why) {
  e.hp -= dmg;
  log(w, why + ' (' + e.kind + ' -' + dmg + ' HP)');
  if (e.hp <= 0) {
    w.enemies = w.enemies.filter((o) => o !== e);
    log(w, 'The ' + e.kind + ' is down.');
    if (e.kind === 'beast' && w.questKind === 'beast') settleQuest(w);
  }
}

// Sliding on ice without crampons, for whoever is pushed or steps on:
// the same rule for @ and for wolves is what makes a shove a weapon.
function slide(w, who, dx, dy, isPlayer) {
  let moved = 0;
  while (tileAt(w, who.x, who.y) === '=' && moved < 12) {
    const nx = who.x + dx, ny = who.y + dy;
    if (solidFor(w, nx, ny, isPlayer) || enemyAt(w, nx, ny) || (!isPlayer && w.player.x === nx && w.player.y === ny)) break;
    who.x = nx; who.y = ny; moved++;
  }
  if (moved > 0 && tileAt(w, who.x + dx, who.y + dy) !== '.') {
    if (isPlayer) hurtPlayer(w, 1, 'You skid on the ice and crash');
    else hurtEnemy(w, who, 2, 'It skids across the ice and crashes');
  }
  return moved;
}
function terrainHit(w, e) {
  const t = tileAt(w, e.x, e.y);
  if (t === '*') hurtEnemy(w, e, 3, 'Shoved into the brazier, it burns');
  else if (t === ':') { e.stunned = 2; hurtEnemy(w, e, 1, 'Scree gives way under it — stunned'); }
  else if (t === '~') hurtEnemy(w, e, 99, 'It falls into the crevasse');
}

function settleQuest(w) {
  if (w.objectiveDone) return;
  w.objectiveDone = true;
  // The pass changes behind you: an avalanche seals the Wind Saddle
  // gate, a goat shortcut cracks open, and the storm drives wolves down.
  w.changed = true;
  const saddle = w.gates.find((g) => regionOf(g.x, g.y) === 4 || regionOf(g.x, g.y) === 5);
  if (saddle) w.tiles[saddle.y][saddle.x] = '^';
  w.tiles[REG_H][8] = '+'; // new crack between Trailhead and Ember Hollow
  const rng = w.rng;
  for (let i = 0; i < 3; i++) {
    const x = rng.range(20, 36), y = rng.range(10, 16);
    if (!solidFor(w, x, y, false) && !enemyAt(w, x, y)) {
      w.enemies.push({ kind: 'wolf', x, y, hp: 4, maxHp: 4, dmg: 2, glyph: 'w', intent: 'prowl', distracted: 0, stunned: 0 });
    }
  }
  log(w, 'Quest settled. Behind you the pass CHANGES: an avalanche seals a saddle gate, a goat crack opens, wolves come down with the storm. Get back to >.');
}

function playerStep(w, dx, dy) {
  const p = w.player;
  p.dir = [dx, dy];
  const nx = p.x + dx, ny = p.y + dy;
  const foe = enemyAt(w, nx, ny);
  if (foe) {
    hurtEnemy(w, foe, has(w, 'axe') ? 3 : 2, has(w, 'axe') ? 'Your ice axe bites' : 'You strike');
    return true;
  }
  const t = tileAt(w, nx, ny);
  if (t === 'T' && has(w, 'axe')) { w.tiles[ny][nx] = '.'; log(w, 'You chop through the pine.'); return true; }
  if (solidFor(w, nx, ny, true)) {
    if (t === '~') log(w, 'A crevasse. Without a rope, no crossing.');
    else if (t === '!') log(w, QUESTS[w.questKind].clue);
    return false;
  }
  p.x = nx; p.y = ny;
  if (t === '=' && !has(w, 'crampons')) { log(w, 'Ice! Without crampons you slide…'); slide(w, p, dx, dy, true); }
  if (t === ':') log(w, 'Scree shifts underfoot — a shove here stuns.');
  const item = w.items.get(key(p.x, p.y));
  if (item) {
    w.items.delete(key(p.x, p.y));
    p.gear.add(item);
    log(w, 'Picked up ' + GEAR_INFO[item].name + ' — ' + GEAR_INFO[item].use + '.');
  }
  if (t === 'R' && w.questKind === 'relic') { w.tiles[ny][nx] = '.'; log(w, 'The Sun Relic is yours, warm through your glove.'); settleQuest(w); }
  if (t === 'Y' && w.questKind === 'curse') {
    w.tiles[ny][nx] = '.';
    if (has(w, 'salt')) log(w, 'Grave salt hisses on the shrine. The curse breaks clean.');
    else { log(w, 'Bare hands on the cursed shrine!'); hurtPlayer(w, 4, 'The curse lashes back'); }
    settleQuest(w);
  }
  if (t === '>' && w.objectiveDone) { w.over = 'won'; log(w, 'You come down through the changed pass, alive.'); }
  else if (t === '>') log(w, 'The trailhead. The quest is not settled yet — the mountain is still calling.');
  return true;
}

function shove(w) {
  const p = w.player, [dx, dy] = p.dir;
  const foe = enemyAt(w, p.x + dx, p.y + dy);
  if (!foe) { log(w, 'Nothing to shove that way — face an enemy first (move toward it).'); return false; }
  const nx = foe.x + dx, ny = foe.y + dy;
  if (tileAt(w, nx, ny) === '~') { foe.x = nx; foe.y = ny; terrainHit(w, foe); return true; }
  if (solidFor(w, nx, ny, false) || enemyAt(w, nx, ny)) {
    hurtEnemy(w, foe, 1, 'You slam it against the rock');
    foe.stunned = Math.max(foe.stunned, 1);
    return true;
  }
  foe.x = nx; foe.y = ny;
  log(w, 'You shove the ' + foe.kind + ' ' + (tileAt(w, nx, ny) === '=' ? 'onto the ice!' : 'back.'));
  if (tileAt(w, nx, ny) === '=') slide(w, foe, dx, dy, false);
  terrainHit(w, foe);
  return true;
}

function throwStone(w) {
  const p = w.player;
  if (p.stones <= 0) { log(w, 'No stones left.'); return false; }
  p.stones--;
  const [dx, dy] = p.dir;
  const tx = p.x + dx * 4, ty = p.y + dy * 4;
  let drawn = 0;
  for (const e of w.enemies) {
    if (Math.abs(e.x - tx) + Math.abs(e.y - ty) <= 5) { e.distracted = 3; e.intent = 'distracted'; drawn++; }
  }
  log(w, 'Your stone clatters away' + (drawn ? ' — ' + drawn + ' foe(s) turn toward the sound.' : '. Nothing hears it.'));
  return true;
}

function useGear(w) {
  const p = w.player;
  if (has(w, 'bell')) {
    let flinched = 0;
    for (const e of w.enemies) {
      if (Math.abs(e.x - p.x) + Math.abs(e.y - p.y) <= 4) { e.stunned = Math.max(e.stunned, 1); e.intent = 'flinched'; flinched++; }
    }
    log(w, 'You ring the bronze bell' + (flinched ? ' — ' + flinched + ' foe(s) flinch!' : '. The pass echoes.'));
    return true;
  }
  log(w, 'No bell to ring. Gear works by being carried: crampons, rope, lantern, axe, salt, shield.');
  return false;
}

function enemyTurn(w) {
  const p = w.player;
  for (const e of [...w.enemies]) {
    if (w.over) return;
    const dist = Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
    if (e.stunned > 0) { e.stunned--; e.intent = 'stunned'; continue; }
    if (e.distracted > 0) {
      e.distracted--; e.intent = 'distracted';
      const dx = Math.sign(p.x + p.dir[0] * 4 - e.x), dy = Math.sign(p.y + p.dir[1] * 4 - e.y);
      if (!solidFor(w, e.x + dx, e.y, false) && !enemyAt(w, e.x + dx, e.y)) e.x += dx;
      else if (!solidFor(w, e.x, e.y + dy, false) && !enemyAt(w, e.x, e.y + dy)) e.y += dy;
      continue;
    }
    if (dist > 9) { e.intent = 'prowl'; continue; }
    if (dist === 1) {
      if (e.intent === 'windup') {
        e.intent = 'prowl';
        hurtPlayer(w, e.dmg, 'The ' + e.kind + ' lands its telegraphed strike');
      } else {
        e.intent = 'windup';
        log(w, 'The ' + e.kind + ' winds up — it strikes NEXT turn. Brace B, shove F, step away, or trade.');
      }
      continue;
    }
    e.intent = 'hunt';
    const dx = Math.sign(p.x - e.x), dy = Math.sign(p.y - e.y);
    const tries = Math.abs(p.x - e.x) >= Math.abs(p.y - e.y) ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
    for (const [mx, my] of tries) {
      const nx = e.x + mx, ny = e.y + my;
      if ((mx || my) && !solidFor(w, nx, ny, false) && !enemyAt(w, nx, ny) && !(nx === p.x && ny === p.y)) {
        e.x = nx; e.y = ny;
        if (tileAt(w, nx, ny) === '=') slide(w, e, mx, my, false);
        break;
      }
    }
  }
}

function takeTurn(w, action) {
  if (w.over) return;
  w.braced = false;
  let spent = false;
  if (action.type === 'move') spent = playerStep(w, action.dx, action.dy);
  else if (action.type === 'wait') { log(w, 'You wait, breath fogging.'); spent = true; }
  else if (action.type === 'brace') { w.braced = true; log(w, 'You brace' + (has(w, 'shield') ? ' behind your shield' : '') + '.'); spent = true; }
  else if (action.type === 'shove') spent = shove(w);
  else if (action.type === 'throw') spent = throwStone(w);
  else if (action.type === 'gear') spent = useGear(w);
  if (!spent) return;
  w.turn++;
  enemyTurn(w);
  w.braced = false;
}
