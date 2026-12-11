// verify-game.mjs — headless checks: every seed's nine regions connect,
// the shrine is reachable, and 300 random turns never crash the rules.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const ctx = vm.createContext({ location: { search: '' }, console });
for (const f of ['seeded-rng', 'pass-world', 'turn-rules']) {
  vm.runInContext(readFileSync(new URL('../game/src/' + f + '.js', import.meta.url), 'utf8'), ctx);
}
let failures = 0;
for (const seed of [1, 2, 3, 20261216, 999, 424242]) {
  const w = ctx.buildPass(seed);
  const seen = new Set(['2,4']); const q = [[2, 4]];
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
      if (seen.has(k)) continue;
      if ('^#T*!~'.includes(ctx.tileAt(w, nx, ny))) continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  const regions = new Set([...seen].map((k) => { const [x, y] = k.split(',').map(Number); return ctx.regionOf(x, y); }));
  const shrineOk = seen.has(w.shrine.x + ',' + w.shrine.y);
  console.log(seed, w.questKind, 'regions', regions.size + '/9', 'shrine', shrineOk, 'enemies', w.enemies.length, 'gear', w.items.size);
  if (regions.size !== 9 || !shrineOk) failures++;
  const r = ctx.makeRng(seed * 7);
  for (let i = 0; i < 300 && !w.over; i++) {
    const a = r.int(9);
    ctx.takeTurn(w, a < 4
      ? { type: 'move', dx: [1, -1, 0, 0][a], dy: [0, 0, 1, -1][a] }
      : { type: ['wait', 'brace', 'shove', 'throw', 'gear'][a - 4] });
  }
  console.log('  random play: turn', w.turn, 'hp', w.player.hp, 'over', w.over);
}
console.log(failures === 0 ? 'VERIFY OK' : 'VERIFY FAILED ' + failures);
process.exitCode = failures === 0 ? 0 : 1;
