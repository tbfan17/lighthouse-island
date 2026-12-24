// node test.js
const assert = require('assert'), W = require('./world.js');
const phase = iso => W.sky(Date.parse(iso), 0).moon.phase;
const near = (a, b, tol, msg) => assert(Math.abs(a - b) < tol, `${msg}: ${a} vs ${b}`);

// Published lunar events. 0.01 of a phase is about 7 hours.
near(phase('2000-01-21T04:40Z'), 0.5, 0.01, 'full moon, Jan 2000 eclipse');
near(phase('2026-08-12T17:37Z') % 0.99, 0, 0.01, 'new moon, Aug 2026 eclipse');
near((phase('2024-04-08T18:21Z') + 0.5) % 1, 0.5, 0.01, 'new moon, Apr 2024 eclipse');

const dayLength = date => { let n = 0; for (let m = 0; m < 1440; m++) n += W.sky(Date.parse(date + 'T00:00Z') + m * 6e4, 0).sun.alt > -0.83; return n / 60; };
near(dayLength('2026-12-21'), 6.6, 0.3, 'midwinter day at 57N');
near(dayLength('2026-06-21'), 17.9, 0.3, 'midsummer day at 57N');

// Same instant, same island, whatever was asked before.
const t = Date.parse('2031-03-04T05:06Z'), a = JSON.stringify(W.at(t, 0));
W.at(t + 1e10, 0); W.log(30000);
assert.equal(JSON.stringify(W.at(t, 0)), a);

// Every boat lands once, in order, and the game finishes every year.
for (let y = 2000; y < 2100; y++) {
  const ks = [];
  for (let d = Date.UTC(y, 0, 1) / 864e5; d < Date.UTC(y + 1, 0, 1) / 864e5; d++) {
    const b = W.boat(d); if (b.state === 'in') ks.push(b.k);
    const l = W.log(d); assert(l.body && !/undefined|NaN/.test(l.head + l.body), `log ${y} ${d}`);
  }
  assert.deepEqual(ks, Array.from({ length: 26 }, (_, i) => i + 1), `boats ${y}`);
}
const eight = Date.UTC(2026, 11, 25, 20), out = [-1, 0, 999, 1000].map(x => W.greeting(eight + x, 0));
assert.deepEqual(out, [false, true, true, false]);
assert.equal(W.at(eight, 0).page, W.dayOf(eight, 0) - 1);
assert.equal(W.at(eight + 36e5, 0).page, W.dayOf(eight, 0));
assert.equal(W.GAME.length, 45);
console.log('ok: moon, day length, determinism, a century of boats and log pages');
