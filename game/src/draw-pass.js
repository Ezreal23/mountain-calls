// draw-pass.js — renders the whole game as ASCII on one canvas: the
// map reads at a glance on the left, and the right panel always names
// the seed, region, quest, clue and gear, so a screenshot alone shows
// what kind of run this is. Colour only separates terrain ideas.
'use strict';

const GLYPH_COLORS = {
  '^': '#8fa3bf', '#': '#6b7a8d', 'T': '#3f9e63', '.': '#c8d4e2', ':': '#c9a86a',
  '=': '#7fd4e8', '~': '#e86a6a', '*': '#ffb347', '+': '#e8e3a1', '>': '#a1e8a1',
  '!': '#ffd76a', 'R': '#ffe95e', 'Y': '#c77dff', '@': '#ffffff',
  'w': '#ff9d76', 'b': '#ff76a1', 'W': '#c77dff', 'B': '#ff5252',
};
function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', cy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxWidth && line) {
      ctx.fillText(line, x, cy); line = ''; cy += lineHeight;
    }
    line += word + ' ';
  }
  if (line) { ctx.fillText(line, x, cy); cy += lineHeight; }
  return cy;
}

function drawGame(ctx, w) {
  ctx.fillStyle = '#0a0e14'; ctx.fillRect(0, 0, 1200, 750);
  ctx.textBaseline = 'top';
  ctx.font = 'bold 26px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#e8f2ff';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 18, 12);
  ctx.font = '14px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#8fa3bf';
  ctx.fillText('an ASCII roguelike — nine regions, one quest, gear that opens the way', 18, 44);

  const cw = 12.6, ch = 19, ox = 14, oy = 72;
  ctx.font = 'bold 16px ui-monospace, Menlo, monospace';
  const dark = regionOf(w.player.x, w.player.y) === 6 && !has(w, 'lantern');
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    let glyph = w.tiles[y][x];
    const item = w.items.get(key(x, y));
    if (item) glyph = GEAR_INFO[item].glyph;
    const foe = enemyAt(w, x, y);
    if (foe) glyph = foe.glyph;
    if (w.player.x === x && w.player.y === y) glyph = '@';
    const far = dark && Math.abs(x - w.player.x) + Math.abs(y - w.player.y) > 3 && regionOf(x, y) === 6;
    ctx.fillStyle = far ? '#1a2230' : (GLYPH_COLORS[glyph] || '#ffd76a');
    if (glyph === '@') { ctx.fillStyle = '#2b6cb0'; ctx.fillRect(ox + x * cw - 1, oy + y * ch - 1, cw + 2, ch); ctx.fillStyle = '#ffffff'; }
    ctx.fillText(far ? ' ' : glyph, ox + x * cw, oy + y * ch);
  }
  // Region seams are labelled so "nine connected regions" is visible.
  ctx.font = '11px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#5b6b80';
  for (let r = 0; r < 9; r++) {
    const rx = (r % 3) * REG_W, ry = Math.floor(r / 3) * REG_H;
    ctx.fillText(String(r + 1), ox + (rx + 1) * cw, oy + ry * ch + 2);
  }

  const px = 752, pw = 428;
  let py = 72;
  ctx.font = 'bold 17px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#e8f2ff';
  const region = regionOf(w.player.x, w.player.y);
  ctx.fillText('Seed ' + w.seed + ' · Region ' + (region + 1) + '/9', px, py); py += 24;
  ctx.font = '15px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#a1e8a1';
  ctx.fillText(REGION_NAMES[region], px, py); py += 26;
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 15px ui-monospace, Menlo, monospace';
  py = wrapText(ctx, 'Quest: ' + QUESTS[w.questKind].title, px, py, pw, 20);
  ctx.font = '14px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#c8d4e2';
  py = wrapText(ctx, QUESTS[w.questKind].goal, px, py, pw, 19); py += 4;
  ctx.fillStyle = '#8fd4e8';
  py = wrapText(ctx, QUESTS[w.questKind].clue, px, py, pw, 19); py += 6;
  ctx.fillStyle = '#e8f2ff';
  ctx.fillText('HP ' + w.player.hp + '/' + w.player.maxHp + '   Stones ' + w.player.stones + '   Turn ' + w.turn, px, py); py += 24;
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('Gear carried:', px, py); py += 20;
  ctx.font = '14px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#c8d4e2';
  if (w.player.gear.size === 0) { ctx.fillText('  (none yet — gear gates the danger ahead)', px, py); py += 19; }
  for (const gear of w.player.gear) {
    ctx.fillText('  ' + GEAR_INFO[gear].glyph + ' ' + GEAR_INFO[gear].name + ' — ' + GEAR_INFO[gear].use, px, py);
    py += 19;
  }
  py += 6;
  const adjacent = w.enemies.find((e) => Math.abs(e.x - w.player.x) + Math.abs(e.y - w.player.y) === 1);
  if (adjacent && !w.over) {
    const boxY = py;
    ctx.strokeStyle = '#ff9d76'; ctx.strokeRect(px - 6, py - 4, pw + 12, 124);
    ctx.fillStyle = '#ff9d76';
    ctx.font = 'bold 15px ui-monospace, Menlo, monospace';
    ctx.fillText('ENCOUNTER: ' + adjacent.kind + ' (' + adjacent.hp + ' HP) — ' + adjacent.intent.toUpperCase(), px, py); py += 22;
    ctx.font = '14px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#e8f2ff';
    py = wrapText(ctx, 'Your choice: bump to strike · F shove it onto ice/fire/scree · B brace the telegraphed blow · T throw a stone to draw it off · G ring the bell · step away and let terrain fight.', px, py, pw, 19);
    py = Math.max(py, boxY + 128);
  }
  if (w.changed && !w.over) {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 15px ui-monospace, Menlo, monospace';
    py = wrapText(ctx, 'THE PASS HAS CHANGED: avalanche, goat crack, storm wolves. Return to > at the trailhead.', px, py, pw, 20);
    py += 6;
  }
  ctx.font = '13px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#8fa3bf';
  py = wrapText(ctx, 'Move WASD/arrows (bump = strike) · . wait · B brace · F shove · T stone · G gear · N new seed', px, py, pw, 18);
  py = wrapText(ctx, 'Legend: ^ peak # rock T pine : scree = ice ~ crevasse * brazier + gate ! clue > trailhead', px, py, pw, 18);

  ctx.font = '14px ui-monospace, Menlo, monospace';
  let ly = 596;
  ctx.fillStyle = '#5b6b80';
  ctx.fillText('— the pass log —', 18, ly); ly += 20;
  for (const line of w.log.slice(-4)) {
    ctx.fillStyle = '#c8d4e2';
    ly = wrapText(ctx, line, 18, ly, 716, 18);
    if (ly > 724) break;
  }
  ctx.font = '12px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#5b6b80';
  wrapText(ctx, 'Original game. ASCII art drawn in code; no external art assets.', 752, 704, 428, 16);

  if (w.over) {
    ctx.fillStyle = '#060a10'; ctx.fillRect(180, 210, 840, 300);
    ctx.strokeStyle = w.over === 'won' ? '#a1e8a1' : '#ff5252'; ctx.strokeRect(180, 210, 840, 300);
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px ui-monospace, Menlo, monospace';
    ctx.fillStyle = w.over === 'won' ? '#a1e8a1' : '#ff8a8a';
    ctx.fillText(w.over === 'won' ? 'THE PASS LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU', 600, 252);
    ctx.font = '18px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#e8f2ff';
    const outcome = w.over === 'won'
      ? QUESTS[w.questKind].title + ' — settled, and the changed pass crossed back in ' + w.turn + ' turns.'
      : QUESTS[w.questKind].title + ' — death ended the run on turn ' + w.turn + ' in ' + REGION_NAMES[region] + '.';
    wrapText(ctx, outcome, 600, 322, 760, 26);
    ctx.font = '15px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#8fa3bf';
    ctx.fillText('Seed ' + w.seed + ' · HP ' + w.player.hp + '/' + w.player.maxHp + ' · gear: ' + ([...w.player.gear].join(', ') || 'none'), 600, 410);
    ctx.fillText('Press N for a new seed, R to retry this mountain.', 600, 444);
    ctx.textAlign = 'left';
  }
}
