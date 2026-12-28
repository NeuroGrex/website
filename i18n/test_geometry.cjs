// Optional: node i18n/test_geometry.cjs (Node 18+, no dependencies).
'use strict';
const assert = require('node:assert/strict');
const rows = require('./sculptures.json');
const { activity, camera, initialView, knot, nautilus, reduceMesh, timeline, LARGE, REVISED, BOTH } =
  require('../public/sculptures.js');

const days = timeline(rows);
assert.equal(days.length, 82);
assert.deepEqual(days.at(-1).total, {
  prs: 1524, work: 1124, reviewed: 1257, repeated: 326, versions: 1755,
  votes: 4091, extra: 498, large: 203, runs: 835, marked: 409, children: 8,
  quick: 942, posts: 16871, asks: 105, arches: 1719, chambers: 72,
  both: 89, links: 183, tracks: 29
});

for (const [id, key] of [[-1, 'prs'], [LARGE, 'large'], [REVISED, 'repeated'], [BOTH, 'both']]) {
  let total = 0;
  for (const d of days) {
    total += activity(d, id);
    assert.equal(total, d.total[key]);
  }
}
for (const [id, track] of days.at(-1).tracks.entries()) {
  const values = days.map(d => activity(d, id));
  assert.equal(values.reduce((a, b) => a + b), track.posts);
  assert.equal(values.filter(Boolean).length, track.days);
  const flags = rows.map(r => r[2].find(a => a[0] === id + 1)?.[3] || 0);
  assert.equal(flags.filter(f => f & 1).length, track.proposed);
  assert.equal(flags.filter(f => f & 2).length, track.judged);
}
for (const make of [knot, nautilus]) {
  const shell = make === nautilus, mesh = make(days), fast = reduceMesh(mesh);
  for (const arr of [mesh.vertices, mesh.sparks, mesh.bounds, fast.vertices]) {
    assert.ok(arr.every(Number.isFinite));
  }
  assert.equal(mesh.frames.length, days.length);
  assert.equal(mesh.paths.length, 685);
  assert.equal(mesh.pearls.length, 1524);
  assert.equal(mesh.pearls.reduce((n, p) => n + Math.max(0, p.rounds - 1), 0), 498);
  let opals = 0, paths = 0, previous = 0, reduced = 0;
  for (const { day, actors, local, total, pearls } of days) {
    const frame = mesh.frames[day], low = fast.frames[day];
    assert.equal(frame.prs, total.prs);
    assert.deepEqual(mesh.pearls.slice(frame.prs - local.prs, frame.prs).map(p => [p.size, p.rounds]),
      pearls.map(p => [p.size, p.rounds]));
    assert.deepEqual(mesh.paths.slice(paths, frame.paths).map(p => [p.id, p.day, p.flags]),
      actors.map(a => [a.id, day, a.flags]));
    paths = frame.paths;
    if (local.work) opals++;
    const accents = shell ? opals + Number(total.prs > 0) : total.children;
    assert.equal(frame.points, total.prs + total.votes + total.asks + accents);
    // Geometry from a future day must not be referenced by an earlier frame.
    assert.ok(mesh.indices.subarray(previous, frame.indices).every(i => i < frame.vertices));
    assert.ok(fast.indices.subarray(reduced, low.indices).every(i => i < low.vertices));
    previous = frame.indices;
    reduced = low.indices;
    const c = camera(mesh, day, initialView(shell), 390, 350, shell);
    assert.ok(c.scale > 0 && [c.scale, c.ox, c.oy].every(Number.isFinite));
  }
  assert.equal(previous, mesh.indices.length);
  assert.equal(reduced, fast.indices.length);
  console.log(make.name, mesh.index / 3, 'triangles,', mesh.frames.length, 'frames OK');
}
