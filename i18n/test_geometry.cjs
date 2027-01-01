// Optional: node i18n/test_geometry.cjs (Node 18+, no dependencies).
'use strict';
const assert = require('node:assert/strict');
const { days: rows } = require('./sculptures.json');
const { activity, camera, initialView, knot, nautilus, reduceMesh, timeline, LARGE, REVISED, BOTH } =
  require('../public/sculptures.js');

const days = timeline(rows);
assert.equal(days.length, 86);
assert.deepEqual(days.at(-1).total, {
  prs: 1562, work: 1155, reviewed: 1292, repeated: 328, versions: 1792,
  votes: 4163, extra: 500, large: 213, runs: 836, marked: 410, children: 8,
  quick: 969, arches: 1786, chambers: 76,
  both: 90, links: 169, tracks: 23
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
  const entries = rows.map(r => r[2].find(a => a[0] === id + 1));
  assert.deepEqual(values, entries.map(a => a?.[1] || 0));
  assert.equal(track.askDays, entries.filter(a => a?.[2]).length);
  assert.equal(values.filter(Boolean).length, track.days);
  const flags = entries.map(a => a?.[3] || 0);
  assert.equal(flags.filter(f => f & 1).length, track.proposed);
  assert.equal(flags.filter(f => f & 2).length, track.judged);
}
for (const make of [knot, nautilus]) {
  const shell = make === nautilus, mesh = make(days), fast = reduceMesh(mesh);
  for (const arr of [mesh.vertices, mesh.sparks, mesh.bounds, fast.vertices]) {
    assert.ok(arr.every(Number.isFinite));
  }
  assert.equal(mesh.frames.length, days.length);
  assert.equal(mesh.paths.length, 721);
  assert.equal(mesh.pearls.length, 1562);
  assert.equal(mesh.pearls.reduce((n, p) => n + Math.max(0, p.rounds - 1), 0), 500);
  let opals = 0, paths = 0, previous = 0, reduced = 0, requests = 0;
  for (const { day, actors, local, total, pearls } of days) {
    const frame = mesh.frames[day], low = fast.frames[day];
    assert.equal(frame.prs, total.prs);
    assert.deepEqual(mesh.pearls.slice(frame.prs - local.prs, frame.prs).map(p => [p.size, p.rounds]),
      pearls.map(p => [p.size, p.rounds]));
    assert.deepEqual(mesh.paths.slice(paths, frame.paths).map(p => [p.id, p.day, p.flags]),
      local.prs ? actors.map(a => [a.id, day, a.flags]) : []);
    paths = frame.paths;
    if (local.work) opals++;
    const accents = shell ? opals + Number(total.prs > 0) : total.children;
    if (local.prs) requests += actors.filter(a => a.asked).length;
    assert.equal(frame.points, total.prs + total.votes + requests + accents);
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
  // More than 29 strands and nine reviews, with a contribution-only day in between.
  const actors = Array.from({length: 30}, (_, i) => [i + 1, 2, 0, 0]);
  const merged = [[10, 0, 0, 0, 0], [[4, 10, 1]], actors, []];
  const sample = timeline([merged, [[0, 0, 0, 0, 0], [], [[30, 7, 1, 0]], []], merged]);
  assert.equal(activity(sample[1], 29), 7);
  assert.equal(activity(sample[1], LARGE), 0);
  assert.equal(sample[1].tracks[29].askDays, 1);
  const extended = make(sample);
  assert.equal(extended.paths.length, 60);
  assert.deepEqual(extended.frames[1], extended.frames[0]);
  assert.ok(extended.vertices.every(Number.isFinite));
  console.log(make.name, mesh.index / 3, 'triangles,', mesh.frames.length, 'frames OK');
}
