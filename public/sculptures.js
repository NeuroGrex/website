/* NeuroGrex · Schwarmknoten & Nautilus
 * Local counts and pseudonymous activity bands. No network calls or storage.
 * Run python3 i18n/render.py after editing to renew the script integrity hash.
 */
(() => {
'use strict';

// Data model. A row is a calendar day. Within a day the order is artistic.
const { cos, sin, sqrt, abs, min, max, PI } = Math;
const TAU = 2 * PI;
const clamp = (x, lo = 0, hi = 1) => max(lo, min(hi, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sum = (list, fn) => list.reduce((s, item) => s + fn(item), 0);
const ramp = t => t * t * (3 - 2 * t);
const plus = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const mix = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => mul(a, 1 / (Math.hypot(...a) || 1));
const rgb = n => [n >> 16, n >> 8 & 255, n & 255];
const gold = rgb(0xefaa49), ivory = rgb(0xffe6bc), bronze = rgb(0xb36228);
const silver = rgb(0x9caebd), ink = rgb(0x113743), aqua = rgb(0x33ffea), fire = rgb(0xffaa34);
const colors = [
  0x048e89, 0x13c7e2, 0xff244f, 0xff8319, 0xffc333, 0x7355fb,
  0xfedcb6, 0x00c5ac, 0xeb5129, 0xa060e9, 0x1471eb, 0x48ffd1,
  0xd8399d, 0xe9a052, 0x2793bd, 0xf47d9f, 0x1edbd6, 0xe61842,
  0x4cb5fc, 0x735dfa, 0xd66629, 0xe299f8, 0x157ea0, 0xf64973,
  0x35afa8, 0xf4ca6b, 0x418cff, 0xb44e79, 0x75eece
].map(rgb);

// Lenses are disjoint from strand indices. A pearl is never assigned to a
// particular role. The aggregate describes only size and review history.
const LARGE = 64, REVISED = LARGE + 1, BOTH = LARGE + 2;
const originalColors = colors.length;
for (let i = originalColors; i < LARGE; i++) {
  colors.push(mix(colors[i % originalColors], colors[(i + 7) % originalColors], 0.41).map(Math.round));
}
const accents = [[79, 245, 214], [255, 190, 84], [255, 113, 157]];
const shade = id => id < 0 ? ivory : colors[id] || accents[id - LARGE];
const matches = (id, pearl) => (id === REVISED || pearl.size === 4) && (id === LARGE || pearl.rounds > 1);
function activity(d, id) {
  if (id < 0) return d.local.prs;
  if (id >= LARGE) return d.pearls.filter(p => matches(id, p)).length;
  return d.actors.find(a => a.id === id)?.level || 0;
}

// Stable arrangement of equal observations. This never contributes to a count.
function layoutSeed(day) {
  let x = day + 523;
  return () => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

function timeline(rows) {
  const links = new Set(), active = new Set();
  const trackCount = max(...rows.map(row => max(0, ...row[2].map(a => a[0]))));
  const byTrack = Array.from({ length: trackCount }, () => ({
    askDays: 0, days: 0, proposed: 0, judged: 0, peers: new Set()
  }));
  const counts = {
    prs: 0, work: 0, reviewed: 0, repeated: 0, versions: 0, votes: 0, extra: 0, large: 0,
    runs: 0, marked: 0, children: 0, quick: 0, arches: 0, chambers: 0, both: 0
  };
  const days = rows.map(([[votes, runs, marked, children, quick], bins, roles, pairs], day) => {
    const pearls = [], random = layoutSeed(day);
    for (const [size, rounds, count] of bins) {
      for (let k = 0; k < count; k++) pearls.push({ size, rounds });
    }
    for (let i = pearls.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [pearls[i], pearls[j]] = [pearls[j], pearls[i]];
    }
    const reviewed = pearls.filter(p => p.rounds > 0).length;
    const versions = sum(pearls, p => p.rounds);
    const work = pearls.filter(p => p.size > 0).length;
    const actors = roles.map(([number, level, asked, flags]) => {
      const id = number - 1, stats = byTrack[id];
      stats.days++;
      stats.askDays += asked;
      if (flags & 1) stats.proposed++;
      if (flags & 2) stats.judged++;
      active.add(id);
      return { id, level, asked, flags };
    });
    const edges = pairs.map(([a, b, count]) => {
      links.add(a * 100 + b);
      byTrack[a - 1].peers.add(b - 1);
      byTrack[b - 1].peers.add(a - 1);
      return [a - 1, b - 1, count];
    });
    const local = {
      prs: pearls.length, work, reviewed, versions, extra: versions - reviewed,
      repeated: pearls.filter(p => p.rounds > 1).length,
      large: pearls.filter(p => p.size === 4).length,
      both: pearls.filter(p => matches(BOTH, p)).length,
      votes, runs, marked, children, quick, chambers: Number(pearls.length > 0),
      arches: edges.length
    };
    for (const key of Object.keys(local)) counts[key] += local[key];
    return {
      day, local, pearls, actors, edges,
      size: work ? sum(pearls, p => p.size) / work : 0,
      total: { ...counts, links: links.size, tracks: active.size },
      tracks: byTrack.map(t => ({ ...t, peers: t.peers.size }))
    };
  });

  // One dense section per active date. Long late chambers leave room for the mouth.
  const occupied = days.filter(d => d.pearls.length);
  const weights = occupied.map(d => 0.63 + 0.205 * sqrt(d.local.prs));
  const angles = weights.map((w, i) => w * (0.75 + 0.4 * i / weights.length + 1.46 * (i / weights.length) ** 9));
  const length = sum(weights, w => w), angle = sum(angles, w => w);
  let t = 0, s = -18.45;
  for (const [i, d] of occupied.entries()) {
    d.from = t;
    d.to = t += weights[i] / length;
    d.start = s;
    d.end = s += 18.45 * angles[i] / angle;
  }
  return days;
}

// Interleaved position, unit normal, pigment, polish and two optional trace indices.
// The index ranges are chronological. Moving the slider never rebuilds geometry.
const STRIDE = 12;
const Z = [0, 0, 1], Y = [0, 1, 0];
class Mesh {
  constructor() {
    this.vertices = new Float32Array(STRIDE * 65536);
    this.indices = new Uint32Array(262144);
    this.vertex = this.index = 0;
    this.sparks = [];
    this.pearls = [];
    this.paths = [];
    this.frames = [];
    this.bounds = [];
    this.grids = [];
  }

  reserve(vertices, indices) {
    for (const [field, size] of [['vertices', vertices], ['indices', indices]]) {
      const old = this[field];
      if (size <= old.length) continue;
      this[field] = new old.constructor(max(size, old.length * 2));
      this[field].set(old);
    }
  }

  grid(n, m, surface, paint, id = -1, gloss = 0.8, partner = -1) {
    const first = this.vertex, width = n + 1;
    this.grids.push([first, n, m]);
    this.reserve((first + width * (m + 1)) * STRIDE, this.index + 6 * n * m);
    const p = this.vertices, f = this.indices;
    const pigment = typeof paint === 'function' ? paint : null;
    for (let j = 0; j <= m; j++) {
      for (let i = 0; i <= n; i++) {
        const k = this.vertex++, at = k * STRIDE;
        const u = i / n, v = j / m;
        const pos = surface(u, v, i, j), c = pigment ? pigment(u, v) : paint;
        p[at] = pos[0]; p[at + 1] = pos[1]; p[at + 2] = pos[2];
        p[at + 6] = c[0]; p[at + 7] = c[1]; p[at + 8] = c[2];
        p[at + 9] = gloss; p[at + 10] = id; p[at + 11] = partner;
        if (i && j) {
          f[this.index++] = k - width - 1; f[this.index++] = k - width; f[this.index++] = k;
          f[this.index++] = k - width - 1; f[this.index++] = k; f[this.index++] = k - 1;
        }
      }
    }
    for (let j = 0; j <= m; j++) {
      for (let i = 0; i <= n; i++) {
        const k = (first + j * width + i) * STRIDE;
        const left = k - (i ? STRIDE : 0), right = k + (i < n ? STRIDE : 0);
        const bottom = k - (j ? width * STRIDE : 0), top = k + (j < m ? width * STRIDE : 0);
        const ax = p[right] - p[left], ay = p[right + 1] - p[left + 1], az = p[right + 2] - p[left + 2];
        const bx = p[top] - p[bottom], by = p[top + 1] - p[bottom + 1], bz = p[top + 2] - p[bottom + 2];
        const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
        const length = sqrt(x * x + y * y + z * z) || 1;
        p[k + 3] = x / length; p[k + 4] = y / length; p[k + 5] = z / length;
      }
    }
  }

  // Parallel transport keeps a wire from flipping as it bends.
  wire(curve, radius, paint, id, n, sides = 5, partner = -1) {
    const points = Array.from({ length: n + 1 }, (_, i) => curve(i / n));
    let up;
    const frame = points.map((point, i) => {
      const dir = unit(minus(points[min(n, i + 1)], points[max(0, i - 1)]));
      const side = unit(cross(dir, up || (abs(dir[2]) < 0.91 ? Z : Y)));
      up = unit(cross(side, dir));
      const r = typeof radius === 'function' ? radius(i / n) : radius;
      return [point, mul(up, r), mul(side, r)];
    });
    this.grid(sides, n, (u, v, i, j) => {
      const [p, normal, side] = frame[j], a = TAU * u;
      return [0, 1, 2].map(k => p[k] + cos(a) * normal[k] + sin(a) * side[k]);
    }, paint, id, 0.86, partner);
    return points;
  }

  bead(p, radius, color, glow = 0, id = -1) {
    this.sparks.push(...p, radius, ...color, glow, id);
  }

  // One pearl per merged PR. Further explicitly marked heads add fine orbits.
  pr(center, radius, pearl, angle) {
    this.pearls.push({ center, radius, ...pearl });
    this.bead(center, radius, pearl.size ? ivory : silver, pearl.rounds ? 0.144 : 0.045);
    for (let j = 1; j < pearl.rounds; j++) {
      const tilt = angle + 1.37 * j, r = radius * (1.22 + 0.18 * j);
      const path = t => {
        const x = r * cos(TAU * t), y = r * sin(TAU * t);
        return plus(center, [x * cos(tilt) - 0.52 * y * sin(tilt), x * sin(tilt) + 0.52 * y * cos(tilt), 0.85 * y]);
      };
      this.wire(path, r * 0.087, gold, REVISED, 13, 4, pearl.size === 4 ? BOTH : -1);
    }
  }

  close(day) {
    for (let v = this.frames.at(-1)?.vertices || 0; v < this.vertex; v += 39) {
      const k = v * STRIDE;
      this.bounds.push(this.vertices[k], this.vertices[k + 1], this.vertices[k + 2]);
    }
    this.frames[day] = {
      vertices: this.vertex, indices: this.index, points: this.sparks.length / 9,
      bounds: this.bounds.length, paths: this.paths.length, grids: this.grids.length, prs: this.pearls.length
    };
  }

  finish() {
    this.vertices = this.vertices.slice(0, this.vertex * STRIDE);
    this.indices = this.indices.slice(0, this.index);
    this.sparks = new Float32Array(this.sparks);
    return this;
  }
}

// The trefoil is a scaffold. All its enamel ribbons, bridges, pearls and points
// are cut from actual daily bins, with no interpolation of missing activity.
function trefoil(t) {
  const a = TAU * t;
  const center = [1.18 * (sin(a) + 2 * sin(2 * a)), 2 * cos(2 * a) - cos(a), 1.04 * sin(3 * a + 0.06)];
  const dir = unit([1.18 * (cos(a) + 4 * cos(2 * a)), -4 * sin(2 * a) + sin(a), 3.12 * cos(3 * a + 0.06)]);
  const side = unit(cross(dir, Z)), up = cross(dir, side);
  return (turn, radius) => {
    const theta = 4 * a + 0.53 * sin(3 * a) + TAU * turn;
    const c = radius * cos(theta), s = radius * sin(theta);
    return [0, 1, 2].map(k => center[k] + side[k] * c + up[k] * s);
  };
}

function knot(days) {
  const mesh = new Mesh();
  const active = days.filter(d => d.local.prs);
  const spans = active.map(({ actors, size, local, tracks }) => {
    const weights = tracks.map((_, i) => {
      const role = actors.find(a => a.id === i);
      return role ? 0.35 + role.level ** 1.42 : 0;
    });
    return { r: 0.275 + 0.028 * size + 0.05 * sqrt(local.prs / 40), weights };
  });
  // Adjacent sections share the same seam. Only traces present on both sides
  // cross it. Endpoints of individual threads taper back into the enamel.
  function fractions(weights) {
    const total = sum(weights, w => w);
    let end = 0;
    return weights.map(w => {
      const first = end;
      end += w / total;
      return [first, end];
    });
  }
  const seams = spans.map((span, k) => {
    const prev = spans[(k + spans.length - 1) % spans.length];
    const weights = span.weights.map((w, j) => sqrt(w * prev.weights[j]));
    return { r: (span.r + prev.r) / 2, sectors: weights.some(Boolean) ? fractions(weights) : null };
  });

  let segment = 0;
  for (const { day, from, to, actors, edges, local, pearls } of days) {
    if (!local.prs) { mesh.close(day); continue; }
    const rnd = layoutSeed(day), span = spans[segment];
    const prev = seams[segment], next = seams[(segment + 1) % spans.length];
    const current = fractions(span.weights);
    segment++;
    const along = v => lerp(from, to, v);
    const smooth = (a, b, c, v) => lerp(lerp(a, c, ramp(v)), b, 0.68 * sin(PI * v) ** 2);
    const radius = v => smooth(prev.r, span.r, next.r, v);
    const outside = (turn, v, lift) => {
      const t = along(v), a = TAU * t;
      const ripple = 0.054 * sin(8 * a + 2 * TAU * turn) + 0.026 * cos(17 * a - 3 * TAU * turn);
      return trefoil(t)(turn, radius(v) + ripple + lift);
    };
    const position = (id, fraction, v) => {
      const sector = s => lerp(s[id][0], s[id][1], fraction);
      return smooth(sector(prev.sectors || current), sector(current), sector(next.sectors || current), v);
    };
    const strand = (id, u, v, raise = 0) => {
      const t = along(v);
      return outside(position(id, 0.052 + 0.896 * u, v), v,
        raise + 0.038 * sin(PI * u) + 0.019 * cos(32 * PI * t + 2 * id));
    };
    const n = max(6, Math.ceil(490 * (to - from)));
    mesh.grid(28, n, (u, v) => trefoil(along(v))(u, radius(v) * 0.813), ink, -1, 0.63);
    // Fine chased ridges on the scaffold are ornamental, not extra traces.
    for (let j = 0; j < 8; j++) {
      const orbit = v => {
        const a = TAU * along(v);
        const lane = j / 8 + 0.065 * cos(7 * a + j);
        return outside(lane, v, 0.05 + 0.135 * cos(5 * a + j * 2.5) + 0.033 * sin(13 * a + j));
      };
      mesh.wire(orbit, j % 3 ? 0.007 : 0.011, j % 2 ? bronze : gold, -1, n, 4);
    }
    for (const { id, asked, level, flags } of actors) {
      const hue = colors[id];
      mesh.grid(level >= 3 ? 7 : 4, n, (u, v) => strand(id, u, v),
        (u, v) => mul(hue, 0.78 + 0.19 * cos(23 * u + 50 * along(v)) + 0.2 * sin(PI * u)), id, 0.9);
      const points = mesh.wire(v => strand(id, 0.02, v), 0.0085, gold, id, n, 5);
      mesh.paths.push({ id, day, points, flags });
      mesh.wire(v => strand(id, 0.93, v, 0.003), 0.006, hue, id, n, 4);
      if (level >= 3) {
        mesh.wire(v => strand(id, 0.48 + 0.33 * cos(128 * along(v)), v, 0.037 + 0.04 * sin(95 * along(v) + id)),
          0.012, hue, id, n, 5);
      }
      if (asked) mesh.bead(strand(id, 0.47, 0.5, 0.102), 0.039, aqua, 0.43, id);
    }

    // One arch per visible pair and date. Its weight is a band, never a count.
    for (const [a, b, weight] of edges) {
      const v0 = 0.06 + rnd() * 0.65, v1 = v0 + 0.23;
      const u0 = position(a, 0.5, v0), u1 = position(b, 0.5, v1);
      const delta = u1 - u0 - Math.round(u1 - u0);
      const lift = 0.052 + 0.034 * weight + rnd() * 0.09;
      const arch = t => outside(u0 + delta * t, lerp(v0, v1, t), 0.022 + lift * sin(PI * t));
      mesh.wire(arch, 0.0026 + weight * 0.0014, weight >= 3 ? gold : bronze, a, 5 + Math.ceil(abs(delta) * 16), 3, b);
    }
    for (const [i, pearl] of pearls.entries()) {
      const v = (i + 0.5) / pearls.length, angle = i * 0.618034 + day * 0.237;
      const r = pearl.size ? 0.014 + 0.0097 * pearl.size : 0.019;
      mesh.pr(outside(angle, v, 0.09 + 0.065 * rnd()), r, pearl, angle * TAU);
    }
    for (let i = 0; i < local.votes; i++) {
      mesh.bead(outside(rnd(), rnd(), rnd() * 0.136), 0.005 + rnd() * 0.012, gold, 0.21);
    }
    for (let i = 0; i < local.children; i++) {
      const t = (i + 0.5) / local.children, u = 0.17 + t * 0.21;
      const branch = v => outside(u + 0.085 * sin(v * PI), v, 0.36 * v);
      mesh.wire(branch, 0.024, gold, -1, 15, 6);
      mesh.bead(branch(1), 0.079, ivory, 0.57);
    }
    mesh.close(day);
  }
  return mesh.finish();
}

// Partition a chamber into curved cells, one per merge. The initial seeds
// are stratified, then relaxed once, to avoid clumps in crowded chambers.
function partition(count, aspect, rng) {
  const columns = max(1, Math.round(sqrt(count * aspect)));
  let seeds = Array.from({ length: count }, (_, i) => {
    const row = Math.floor(i / columns);
    const n = min(count - row * columns, columns);
    return [(i % columns + 0.23 + rng() * 0.54) / n, (row + 0.23 + rng() * 0.54) / Math.ceil(count / columns)];
  });
  const voronoi = p => {
    let poly = [[0, 0], [1, 0], [1, 1], [0, 1]];
    for (const q of seeds) {
      if (q === p) continue;
      const dx = (q[0] - p[0]) * aspect ** 2, dy = q[1] - p[1];
      const d = ((q[0] + p[0]) * dx + (q[1] + p[1]) * dy) / 2;
      const clip = [], dist = x => x[0] * dx + x[1] * dy - d;
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length], r = dist(a), s = dist(b);
        if (r <= 0) clip.push(a);
        if ((r < 0) !== (s < 0)) clip.push(mix(a, b, r / (r - s)));
      }
      poly = clip;
    }
    return poly;
  };
  seeds = seeds.map(p => {
    const poly = voronoi(p);
    return [sum(poly, u => u[0]) / poly.length, sum(poly, u => u[1]) / poly.length];
  });
  return seeds.map(p => ({ center: p, poly: voronoi(p) }));
}

function nautilus(days) {
  const mesh = new Mesh();
  const g = 0.158, ratio = Math.exp(-TAU * g), radius = s => 4.9 * Math.exp(g * s);
  // One log spiral. Inner and outer lips follow the same growth factor.
  const inside = (s, u, v, raise = 0) => {
    const bend = 0.63 * (1 - u) - 0.52 * sin(PI * u) + 0.082 * sin(TAU * u);
    const a = s + bend + 0.049 * (1 - v) * sin(PI * u);
    const angle = -0.46 + a, r = radius(a), dist = r * lerp(ratio, 1, u);
    const depth = 0.353 * sqrt(max(0, 4 * u * (1 - u))) * (1 - v);
    const h = r * (0.021 + 0.012 * cos(4 * a) + 0.045 * sin(PI * u) - depth + raise);
    return [dist * cos(angle), dist * sin(angle), h];
  };
  for (const { day, start, end, actors, pearls, local, size } of days) {
    if (!local.prs) { mesh.close(day); continue; }
    if (!mesh.vertex) {
      // The central light represents the initial question.
      mesh.bead([0, 0, 0], 0.125, fire, 1.03);
      mesh.wire(t => {
        const a = 3.9 * TAU * t, q = 0.035 + 0.15 * t;
        return [q * cos(a), q * sin(a), 0.118 - 0.12 * t];
      }, 0.0095, ivory, -1, 98, 5);
    }
    const rnd = layoutSeed(day + 91), delta = end - start, r = radius(start + delta / 2);
    const at = (u, t, v = 0, z = 0) => inside(start + delta * t, u, v, z);
    const n = r > 1.5 ? 30 : 17, rows = max(6, Math.ceil(31 * delta));
    const radial = u => (1 - cos(u * PI)) / 2;
    const warm = [247, 148, 51], clay = [95, 29, 5];
    mesh.grid(n, rows, (u, t) => at(radial(u), t), (u, t) => {
      const grain = 0.42 + 0.22 * cos(PI * t) + 0.11 * cos(57 * u - 8 * t) + 0.14 * cos(17 * u + 4 * t);
      return mix(clay, warm, clamp(grain + 0.12 * (size - 2)));
    }, -1, 0.36);
    mesh.grid(n, rows, (u, t) => at(radial(u), t, 0, -0.011),
      (u, t) => mix([182, 136, 98], [255, 247, 227], 0.72 + 0.12 * sin(u * 57 + 3 * t)), -1, 0.84);
    mesh.grid(n, 5, (u, v) => at(u, 0, v), (u, v) => mix(clay, ivory, 0.28 + 0.62 * v + 0.09 * cos(27 * u)));
    mesh.wire(t => at(1, t, 1), r * 0.014, ivory, -1, rows, 8);
    mesh.wire(t => at(1, t, 1, 0.014), r * 0.0044, gold, -1, rows, 5);
    mesh.wire(u => at(u, 0, 1), u => r * (0.01 + 0.014 * abs(2 * u - 1) ** 3), ivory, -1, n, 7);
    mesh.wire(u => at(u, 0, 1, 0.011), r * 0.0035, gold, -1, n, 5);
    mesh.wire(u => at(u, 0, 0, -0.011), r * 0.004, bronze, -1, n, 4);
    // A continuous polished opal at the heart of the rib for each linked day.
    const center = at(0.323, 0.52, day === days.length - 1 ? 0.47 : 0.75);
    const opal = min(0.079, 0.147 * delta) * r;
    if (local.work) {
      mesh.bead(center, opal * (0.55 + 0.154 * size), ivory, 0.14);
      mesh.wire(t => at(0.324 + 0.1 * cos(TAU * t), 0.5 + 0.346 * sin(TAU * t), 0.68),
        r * 0.0042, gold, -1, 33, 5);
    }
    // Each observed trace has its own strip along the wall of its active days.
    for (const [j, { id, level, asked, flags }] of actors.entries()) {
      const v = (0.5 + j) / actors.length;
      const line = t => at(0.072 + 0.388 * t, 0.04 + 0.88 * v + 0.04 * sin(TAU * t), 0.54 + 0.13 * cos(t * PI + v));
      const points = mesh.wire(line, r * (0.0018 + level * 0.00064), colors[id], id, 14, 4);
      mesh.paths.push({ id, day, points, flags });
      if (asked) mesh.bead(line(0.5), 0.009 * r, aqua, 0.43, id);
    }
    // Porcelain filigree. Cell contents retain the joint size / revision histogram.
    const lattice = (u, v) => {
      const rad = 0.477 + 0.515 * u - 0.048 * cos(TAU * v) * sin(PI * u);
      const z = 0.43 + 0.26 * u + 0.084 * cos(5 * v + 3 * u) + 0.13 * abs(2 * v - 1) ** 3;
      return at(rad, v, day === days.length - 1 ? z * (1 - v ** 3) : z);
    };
    const cells = partition(local.prs, 0.44 / delta, rnd);
    for (const [i, { poly, center: seed }] of cells.entries()) {
      const curve = t => {
        const s = t % 1 * poly.length, j = Math.floor(s), k = s - j;
        const a = poly[(j + poly.length - 1) % poly.length], b = poly[j], c = poly[(j + 1) % poly.length];
        const p = mix(mix(mix(b, a, 0.5), b, k), mix(b, mix(b, c, 0.5), k), k);
        return lattice(p[0], p[1]);
      };
      const cellRadius = r * min(0.041, 0.127 * sqrt(delta / local.prs));
      const pearl = pearls[i];
      mesh.wire(curve, min(0.0043 * r, 0.165 * cellRadius), pearl.rounds > 1 ? gold : ivory, -1,
        poly.length * (r > 1.2 ? 3 : 2), 4);
      mesh.pr(lattice(...seed), cellRadius * (pearl.size ? 0.35 + pearl.size * 0.15 : 0.42), pearl, i * 1.64);
    }
    mesh.wire(t => lattice(0, t), r * 0.006, ivory, -1, rows, 6);
    for (let j = 0; j < local.votes; j++) {
      mesh.bead(at(0.46 + 0.48 * rnd(), rnd(), 0.52 + rnd() * 0.23),
        r * (0.0015 + 0.0035 * rnd()), gold, 0.22);
    }

    // The upper lip wraps back across the open cut to expose the porcelain skin.
    if (start >= -6.86) {
      const cap = (u, v) => {
        const x = start + v * delta;
        const span = 0.016 + 0.52 * Math.exp(-(((x + 5.26) / 1.01) ** 2));
        const rad = 1 - span * u * u;
        return inside(x, rad, 1, 0.325 * sqrt(4 * rad * (1 - rad)));
      };
      mesh.grid(15, rows, cap, (u, v) => mix([183, 142, 106], [255, 248, 229],
        0.73 + 0.09 * sin(18 * v + 0.56 * cos(12 * u)) + 0.054 * cos(101 * v - 8 * u)));
      mesh.wire(t => cap(1, t), r * 0.0095, gold, -1, rows, 6);
      mesh.wire(t => cap(t, 0.016 * sin(19 * t) + 0.035 * sin(11 * t)), r * 0.0046, gold, -1, 28, 5);
    }
    if (day === days.length - 1) {
      mesh.wire(u => at(u, 1, 0), 0.042, ivory, -1, 60, 8);
      mesh.wire(u => at(u, 1, 0, 0.009), 0.012, gold, -1, 61, 6);
    }
    mesh.close(day);
  }
  return mesh.finish();
}

// Camera shared by both renderers. Fit the changing silhouette, including the
// small inner turns of the nautilus. Scale is in physical pixels per unit.
function camera(mesh, day, view, width, height, spiral) {
  const { yaw, tilt, zoom } = view;
  const ax = cos(yaw), bx = sin(yaw), ay = cos(tilt), by = sin(tilt);
  const rotate = (x, y, z) => [ax * x + bx * z, ay * y - by * (ax * z - bx * x), by * y + ay * (ax * z - bx * x)];
  const range = mesh.frames[day], points = mesh.bounds;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  for (let i = 0; i < range.bounds; i += 3) {
    const [x, y, z] = rotate(points[i], points[i + 1], points[i + 2]);
    const d = 1 - 0.042 * z;
    left = min(left, x / d); right = max(right, x / d);
    top = min(top, -y / d); bottom = max(bottom, -y / d);
  }
  if (!range.bounds) { left = top = -1; right = bottom = 1; }
  const growth = 0.24 + 0.76 * sqrt(range.paths / mesh.paths.length);
  const scale = 0.902 * min(width / (right - left), height / (bottom - top)) * growth * zoom;
  const ox = width * (0.5 + view.panX) - scale * (left + right) / 2;
  const oy = height * (0.5 + view.panY) - scale * (top + bottom) / 2;
  function project(p) {
    const [x, y, z] = rotate(...p), s = scale / (1 - 0.042 * z);
    return [ox + s * x, oy - s * y, z, s];
  }
  return { width, height, range, day, scale, ox, oy, project, ax, bx, ay, by, spiral };
}

// Two-sided enamel and metallic highlights. Single draw calls for the surface,
// the small spherical marks and their light. All mesh buffers stay on the GPU.
const projection = [
  'uniform mat3 turn;',
  'uniform vec2 size,offset;',
  'uniform float scale,mark;',
  'vec4 project(vec3 p) {',
  '  float w=1.0-0.042*p.z;',
  '  return vec4(p.xy*(2.0*scale/size)+offset*w,-0.10*p.z,w);',
  '}'
].join(' ');
const vertexSource = [
  'layout(location=0) in vec3 location3d;',
  'layout(location=1) in vec3 normal3d;',
  'layout(location=2) in vec3 pigment;',
  'layout(location=3) in vec3 attributes3d;',
  'out vec3 pos,N,colour;',
  'out float polish,power;',
  'void main(){',
  '  pos=turn*location3d; N=turn*normal3d; colour=pigment/255.0;',
  '  polish=attributes3d.x;',
  '  power=mark<0. ? 1. : (attributes3d.y==mark||attributes3d.z==mark ? 1.24 : 0.21);',
  '  gl_Position=project(pos);',
  '}'
].join(' ');
const lightSource = [
  'in vec3 pos,N,colour;',
  'in float polish,power;',
  'out vec4 outColor;',
  'float shine(float x){x=clamp(x,0.,1.);x*=x;x*=x;x*=x;return x*x;}',
  'void main(){',
  '  vec3 eye=normalize(vec3(0.,0.,23.81)-pos);',
  '  vec3 n=normalize(N);if(dot(n,eye)<0.)n=-n;',
  '  vec3 r=reflect(-eye,n);',
  '  float edge=pow(1.-clamp(dot(n,eye),0.,1.),3.);',
  '  float high=shine(dot(r,vec3(-.72,.51,.47)));',
  '  float sky=shine(dot(r,vec3(.22,.9,.37)));',
  '  float rim=shine(dot(r,vec3(.75,.57,-.32)));',
  '  float strip=shine(1.-1.6*abs(r.x*.9+r.y*.37-.65))*(.45+.55*clamp(r.z+.5,0.,1.));',
  '  float spec=(.36*sky+1.25*high+.63*rim+.54*strip+.36*edge)*polish;',
  '  float diffuse=.233+.71*max(0.,dot(n,vec3(-.52,.74,.43)))+.12*max(0.,dot(n,vec3(.65,.4,.28)))+.141*sin(r.y*4.3+.38)*polish;',
  '  vec3 c=colour*diffuse+spec*vec3(1.09,1.,.92)+rim*vec3(.06,.14,.2);',
  '  c*=clamp(.97+.101*pos.z,.64,1.08);',
  '  outColor=vec4(c*power,1.);',
  '}'
].join(' ');
const pearlVertex = [
  'layout(location=0) in vec3 location3d;',
  'layout(location=1) in float radius;',
  'layout(location=2) in vec3 pigment;',
  'layout(location=3) in vec2 attributes3d;',
  'uniform float halo;',
  'out vec3 colour;',
  'out float glow,depth,r,activeLight;',
  'void main(){',
  '  vec3 p=turn*location3d;',
  '  gl_Position=project(p);depth=p.z;r=radius;',
  '  float diameter=max(1.4,2.*radius*scale/gl_Position.w);',
  '  activeLight=mark<0. ? 1. : (attributes3d.y==mark ? 1.28 : .23);',
  '  colour=pigment/255.;glow=attributes3d.x;',
  '  gl_PointSize=halo==0. ? diameter : diameter*4.87;',
  '  if(halo>0. && (diameter<2.1||activeLight<.4))gl_Position=vec4(3.,3.,3.,1.);',
  '}'
].join(' ');
const pearlLight = [
  'in vec3 colour;',
  'in float glow,depth,r,activeLight;',
  'uniform float halo;',
  'out vec4 outColor;',
  'void main(){',
  '  vec2 q=gl_PointCoord*2.-1.;',
  '  float m=dot(q,q);if(m>1.) discard;',
  '  float t=sqrt(1.-m),z=depth+t*r;',
  '  gl_FragDepth=.5-.05*z/(1.-.042*z);',
  '  if(halo>0.){',
  '    float l=exp(-6.4*m)*glow*activeLight;',
  '    outColor=vec4(colour*l,0.);return;',
  '  }',
  '  vec3 n=vec3(q,t);float edge=pow(1.-t,3.);',
  '  float strength=.23+.91*max(0.,dot(n,vec3(-.52,-.64,.57)))+.29*edge;',
  '  float spec=pow(max(0.,dot(n,vec3(-.33,-.42,.845))),31.)+.53*edge+pow(max(0.,dot(n,vec3(.82,.44,.36))),8.)*.53;',
  '  outColor=vec4((colour*strength+spec)*activeLight,1.);',
  '}'
].join(' ');

function gpu(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;
  const header = '#version 300 es' + String.fromCharCode(10) + 'precision highp float; ';
  function program(vertex, fragment) {
    const result = gl.createProgram();
    function attach(type, code) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, header + code);
      gl.compileShader(shader);
      gl.attachShader(result, shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, projection + vertex);
    attach(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(result);
    if (!gl.getProgramParameter(result, gl.LINK_STATUS)) throw Error('Shader: ' + gl.getProgramInfoLog(result));
    const loc = name => gl.getUniformLocation(result, name);
    return { result, turn: loc('turn'), size: loc('size'), offset: loc('offset'),
      mark: loc('mark'), scale: loc('scale'), halo: loc('halo') };
  }
  const body = program(vertexSource, lightSource), jewels = program(pearlVertex, pearlLight);
  const vertexArray = gl.createVertexArray(), sparkArray = gl.createVertexArray();
  const surface = gl.createBuffer(), elements = gl.createBuffer(), pearls = gl.createBuffer();
  let active;
  function stream(buffer, data, widths) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const stride = 4 * sum(widths, x => x);
    let at = 0;
    widths.forEach((width, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, width, gl.FLOAT, false, stride, at);
      at += 4 * width;
    });
  }
  return (mesh, camera, selected) => {
    if (gl.isContextLost()) return;
    if (active !== mesh) {
      gl.bindVertexArray(vertexArray);
      stream(surface, mesh.vertices, [3, 3, 3, 3]);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
      gl.bindVertexArray(sparkArray);
      stream(pearls, mesh.sparks, [3, 1, 3, 2]);
      active = mesh;
    }
    const { width, height, scale, ox, oy, range, ax, bx, ay, by } = camera;
    const turn = [ax, by * bx, -ay * bx, 0, ay, by, bx, -by * ax, ay * ax];
    function use(p, array) {
      gl.bindVertexArray(array);
      gl.useProgram(p.result);
      gl.uniformMatrix3fv(p.turn, false, turn);
      gl.uniform1f(p.scale, scale);
      gl.uniform1f(p.mark, selected);
      gl.uniform2f(p.size, width, height);
      gl.uniform2f(p.offset, 2 * ox / width - 1, 1 - 2 * oy / height);
    }
    gl.viewport(0, 0, width, height);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    use(body, vertexArray);
    gl.drawElements(gl.TRIANGLES, range.indices, gl.UNSIGNED_INT, 0);
    use(jewels, sparkArray);
    gl.uniform1f(jewels.halo, 0);
    gl.drawArrays(gl.POINTS, 0, range.points);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1f(jewels.halo, 1);
    gl.drawArrays(gl.POINTS, 0, range.points);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.bindVertexArray(null);
  };
}

// Fallback for WebGL-disabled browsers. A smaller index set is used only while
// moving. The same geometry, depth and chronological cut are kept at rest.
function reduceMesh(mesh) {
  const vertices = [], indices = [], frames = [];
  let grid = 0;
  for (const range of mesh.frames) {
    for (; grid < range.grids; grid++) {
      const [first, n, m] = mesh.grids[grid];
      const width = n <= 5 ? (n === 3 ? 3 : 2) : max(3, Math.ceil(n / 3));
      const height = max(2, Math.ceil(m / 3));
      for (let j = 0; j <= height; j++) {
        const row = first + Math.round(j * m / height) * (n + 1);
        for (let i = 0; i <= width; i++) {
          const base = (row + Math.round(i * n / width)) * STRIDE;
          const k = vertices.length / STRIDE;
          for (let t = 0; t < STRIDE; t++) vertices.push(mesh.vertices[base + t]);
          if (i && j) indices.push(k - width - 2, k - width - 1, k, k - width - 2, k, k - 1);
        }
      }
    }
    frames.push({ vertices: vertices.length / STRIDE, indices: indices.length });
  }
  return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices), frames };
}
function projectSurface(screen, src, count, camera, selected) {
  const { ax, bx, ay, by, ox, oy, scale } = camera;
  function shine(x) {
    x = max(0, x); x *= x; x *= x; x *= x;
    return x * x;
  }
  for (let k = 0, i = 0; k < count * 6; k += 6, i += STRIDE) {
    const z = src[i + 2] * ax - src[i] * bx;
    const depth = z * ay + src[i + 1] * by, q = 1 / (1 - 0.042 * depth);
    const x = (src[i] * ax + src[i + 2] * bx) * q, y = (z * by - src[i + 1] * ay) * q;
    screen[k] = x * scale + ox; screen[k + 1] = y * scale + oy; screen[k + 2] = depth * q;
    const a = src[i + 3], b = src[i + 4], c = src[i + 5], t = c * ax - a * bx;
    let nx = a * ax + c * bx, ny = b * ay - t * by, nz = b * by + t * ay;
    if (nz - nx * x * 0.042 + ny * y * 0.042 < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const rx = 2 * nx * nz, ry = 2 * ny * nz, rz = 2 * nz * nz - 1;
    const edge = (1 - max(nz, 0)) ** 3;
    const sky = shine(0.22 * rx + 0.9 * ry + 0.37 * rz);
    const key = shine(-0.72 * rx + 0.51 * ry + 0.47 * rz);
    const rim = shine(0.75 * rx + 0.57 * ry - 0.32 * rz);
    const strip = shine(1 - 1.6 * abs(rx * 0.9 + ry * 0.37 - 0.65)) * (0.45 + 0.55 * clamp(rz + 0.5));
    const spec = (0.36 * sky + 1.25 * key + 0.63 * rim + 0.54 * strip + 0.36 * edge) * src[i + 9];
    const illum = max(0, -0.52 * nx + 0.74 * ny + 0.43 * nz);
    const diffuse = 0.233 + 0.71 * illum + 0.12 * max(0, 0.65 * nx + 0.4 * ny + 0.28 * nz)
      + 0.141 * sin(ry * 4.3 + 0.38) * src[i + 9];
    const hot = src[i + 10] === selected || src[i + 11] === selected;
    const light = (selected < 0 ? 1 : hot ? 1.24 : 0.21) * clamp(0.97 + 0.101 * depth, 0.64, 1.08);
    screen[k + 3] = light * (src[i + 6] * diffuse + 276 * spec + 16 * rim);
    screen[k + 4] = light * (src[i + 7] * diffuse + 255 * spec + 36 * rim);
    screen[k + 5] = light * (src[i + 8] * diffuse + 234 * spec + 51 * rim);
  }
}
function triangles(img, depth, points, indices, count) {
  const { width: w, height: h, data } = img;
  for (let i = 0; i < count; i += 3) {
    const a = indices[i] * 6, b = indices[i + 1] * 6, c = indices[i + 2] * 6;
    const x = points[a], y = points[a + 1];
    const bx = points[b] - x, by = points[b + 1] - y, cx = points[c] - x, cy = points[c + 1] - y;
    const area = bx * cy - cx * by;
    if (abs(area) < 0.001) continue;
    const x0 = max(0, Math.ceil(x + min(0, bx, cx))), x1 = min(w - 1, Math.floor(x + max(0, bx, cx)));
    const y0 = max(0, Math.ceil(y + min(0, by, cy))), y1 = min(h - 1, Math.floor(y + max(0, by, cy)));
    const db = cy / area, dc = -by / area;
    for (let row = y0; row <= y1; row++) {
      let wb = ((x0 - x) * cy - (row - y) * cx) / area;
      let wc = ((row - y) * bx - (x0 - x) * by) / area;
      for (let col = x0; col <= x1; col++, wb += db, wc += dc) {
        const wa = 1 - wb - wc;
        if (wa < -0.00001 || wb < -0.00001 || wc < -0.00001) continue;
        const index = row * w + col, d = wa * points[a + 2] + wb * points[b + 2] + wc * points[c + 2];
        if (d < depth[index]) continue;
        depth[index] = d;
        const at = index * 4;
        data[at] = wa * points[a + 3] + wb * points[b + 3] + wc * points[c + 3];
        data[at + 1] = wa * points[a + 4] + wb * points[b + 4] + wc * points[c + 4];
        data[at + 2] = wa * points[a + 5] + wb * points[b + 5] + wc * points[c + 5];
        data[at + 3] = 255;
      }
    }
  }
}

function spheres(img, depth, points, camera, selected) {
  const { width: w, height: h, data } = img, lights = [];
  for (let i = 0; i < camera.range.points * 9; i += 9) {
    const [x, y, z, s] = camera.project([points[i], points[i + 1], points[i + 2]]);
    const r = max(0.72, s * points[i + 3]);
    if (x < -r || y < -r || x > w + r || y > h + r) continue;
    const light = selected < 0 ? 1 : points[i + 8] === selected ? 1.28 : 0.23;
    const x0 = max(0, Math.ceil(x - r)), x1 = min(w - 1, Math.floor(x + r));
    const y0 = max(0, Math.ceil(y - r)), y1 = min(h - 1, Math.floor(y + r));
    let visible = false;
    for (let j = y0; j <= y1; j++) {
      for (let k = x0; k <= x1; k++) {
        const u = (k - x) / r, v = (j - y) / r, square = 1 - u * u - v * v;
        if (square < 0) continue;
        const t = sqrt(square), dist = z + t * points[i + 3], d = dist / (1 - 0.042 * dist);
        const index = j * w + k;
        if (d <= depth[index]) continue;
        if (square > 0.75) visible = true;
        depth[index] = d;
        const k1 = 0.23 + 0.91 * max(0, -0.52 * u - 0.64 * v + 0.57 * t) + 0.29 * (1 - t) ** 3;
        const k2 = max(0, -0.33 * u - 0.42 * v + 0.845 * t) ** 31 * 255 + (1 - t) ** 3 * 135
          + max(0, 0.82 * u + 0.44 * v + 0.36 * t) ** 8 * 135;
        for (let c = 0; c < 3; c++) data[index * 4 + c] = (points[i + 4 + c] * k1 + k2) * light;
        data[index * 4 + 3] = 255;
      }
    }
    if (visible && light > 0.4 && r > 1.3) lights.push([x, y, r * 4.5, points[i + 7], points.slice(i + 4, i + 7)]);
  }
  return lights;
}

function software(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw Error('Canvas 2D');
  let screen = new Float32Array(0), img, depth;
  return (mesh, camera, selected, moving) => {
    const { width, height, day } = camera;
    if (moving && !mesh.simple) mesh.simple = reduceMesh(mesh);
    const model = moving ? mesh.simple : mesh;
    const { vertices, indices } = model.frames[day];
    if (!img || width !== img.width || height !== img.height) {
      img = ctx.createImageData(width, height);
      depth = new Float32Array(width * height);
    }
    img.data.fill(0);
    depth.fill(-1e8);
    if (screen.length < 6 * vertices) screen = new Float32Array(6 * mesh.vertex);
    projectSurface(screen, model.vertices, vertices, camera, selected);
    triangles(img, depth, screen, model.indices, indices);
    const lights = spheres(img, depth, mesh.sparks, camera, selected);
    ctx.putImageData(img, 0, 0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [x, y, radius, alpha, color] of lights) {
      const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
      const rgb = color.join(',');
      grad.addColorStop(0, 'rgba(' + rgb + ',' + alpha + ')');
      grad.addColorStop(0.4, 'rgba(' + rgb + ',' + alpha * 0.32 + ')');
      grad.addColorStop(1, 'rgba(' + rgb + ',0)');
      ctx.fillStyle = grad;
      ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
    }
    ctx.restore();
  };
}

// Highlight the actual pearl centres, including the ones behind a surface.
// The small satellites indicate extra versions, even in a dense early chamber.
function loupe(ctx, mesh, camera, selected, ratio) {
  const { range, project, width, height } = camera;
  const color = 'rgb(' + shade(selected).join(',') + ')';
  ctx.save();
  ctx.fillStyle = ctx.shadowColor = color;
  ctx.shadowBlur = ratio * 5;
  ctx.lineWidth = ratio;
  ctx.strokeStyle = '#fff6db';
  for (let i = 0; i < range.prs; i++) {
    const p = mesh.pearls[i];
    if (!matches(selected, p)) continue;
    const [x, y, z, s] = project(p.center);
    const r = max(1.45 * ratio, min(p.radius * s, ratio * 10));
    if (x < -3 * r || y < -3 * r || x > width + 3 * r || y > height + 3 * r) continue;
    ctx.globalAlpha = clamp(0.78 + z * 0.12, 0.41, 1);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
    if (p.rounds < 2) continue;
    ctx.beginPath();
    const orbit = r + ratio * 1.65;
    ctx.arc(x, y, orbit, 0, TAU);
    ctx.stroke();
    for (let k = 1; k < p.rounds; k++) {
      const a = TAU * k / (p.rounds - 1);
      ctx.beginPath();
      ctx.arc(x + orbit * cos(a), y + orbit * sin(a), 1.28 * ratio, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

// The projected path overlay lets a selected strand remain legible when it
// passes behind a curve. Its segments stop wherever the trace was inactive.
function traceLayer(ctx, mesh, camera, selected, ratio) {
  const { width, height, range, project } = camera;
  ctx.clearRect(0, 0, width, height);
  if (selected < 0) return;
  if (selected >= LARGE) return loupe(ctx, mesh, camera, selected, ratio);
  const pigment = colors[selected], color = mix(pigment, [255, 255, 255], 0.42).map(Math.round);
  ctx.save();
  ctx.lineWidth = ratio * 1.65;
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.shadowColor = 'rgb(' + pigment.join(',') + ')';
  ctx.shadowBlur = ratio * 5;
  ctx.strokeStyle = ctx.fillStyle = 'rgb(' + color.join(',') + ')';
  ctx.beginPath();
  const tips = [];
  for (let i = 0; i < range.paths; i++) {
    const { points, id, flags } = mesh.paths[i];
    if (id !== selected) continue;
    const [x, y] = project(points[0]);
    ctx.moveTo(x, y);
    for (let j = 1; j < points.length; j++) {
      const [x1, y1] = project(points[j]);
      ctx.lineTo(x1, y1);
    }
    const [tx, ty] = project(points[Math.floor(points.length / 2)]);
    tips.push([tx, ty, flags]);
  }
  ctx.stroke();
  // Only observations made on this date. A square and a ring can coincide.
  ctx.shadowBlur = 0;
  ctx.lineWidth = ratio * 1.2;
  for (const [x, y, flags] of tips) {
    const a = ratio * 2.45;
    ctx.fillStyle = '#061418';
    ctx.beginPath(); ctx.arc(x, y, a * 1.3, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgb(' + color.join(',') + ')';
    if (flags & 1) ctx.fillRect(x - a, y - a, a * 2, a * 2);
    else { ctx.beginPath(); ctx.arc(x, y, ratio * 1.6, 0, TAU); ctx.fill(); }
    if (flags & 2) {
      ctx.strokeStyle = '#ffda8c';
      ctx.beginPath(); ctx.arc(x, y, ratio * 4.65, 0, TAU); ctx.stroke();
    }
  }
  ctx.restore();
}

function pickTrace(mesh, camera, x, y, ratio) {
  let score = Infinity, result = -1;
  for (let i = 0; i < camera.range.paths; i++) {
    const { points, id } = mesh.paths[i];
    for (const p of points) {
      const [px, py, z] = camera.project(p);
      const distance = Math.hypot(x - px, y - py) / ratio;
      if (distance > 12 || distance - z * 2.8 >= score) continue;
      score = distance - z * 2.8;
      result = id;
    }
  }
  return result;
}

const initialView = shell => ({ shell, yaw: shell ? 0.26 : 0.12, tilt: shell ? 0.135 : 0.14, zoom: 1, panX: 0, panY: 0 });

function studio(host, records, onFallback) {
  const models = [];
  const layer = host.querySelector('[data-ink]');
  const painter = layer.getContext('2d');
  let canvas = host.querySelector('[data-mesh]');
  let renderer, hardware, current, mesh, ratio;
  // A canvas with a lost GPU context cannot acquire a 2D context. Replace just
  // the drawing surface, keeping pointer capture and focus on its parent.
  function fallback() {
    const other = canvas.cloneNode(false);
    canvas.replaceWith(other);
    canvas = other;
    renderer = software(canvas);
    hardware = false;
  }
  try {
    renderer = gpu(canvas);
    hardware = Boolean(renderer);
    if (!renderer) renderer = software(canvas);
    else canvas.addEventListener('webglcontextlost', () => { fallback(); onFallback(); }, { once: true });
  } catch {
    fallback();
  }
  function draw(shell, day, view, selected, moving = false) {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    if (!models[+shell]) models[+shell] = shell ? nautilus(records) : knot(records);
    mesh = models[+shell];
    const limit = moving ? (hardware ? 1120 : 535) : 1640;
    ratio = min(moving ? 1.48 : 2.65, limit / max(w, h));
    const width = Math.round(w * ratio), height = Math.round(h * ratio);
    for (const surface of [canvas, layer]) {
      if (surface.width !== width || surface.height !== height) {
        surface.width = width; surface.height = height;
      }
    }
    current = camera(mesh, day, view, width, height, shell);
    renderer(mesh, current, selected, moving);
    traceLayer(painter, mesh, current, selected, ratio);
  }
  function pick(clientX, clientY) {
    if (!mesh || !current) return -1;
    const rect = host.getBoundingClientRect();
    return pickTrace(mesh, current, (clientX - rect.left) * ratio, (clientY - rect.top) * ratio, ratio);
  }
  return { draw, pick };
}

// Exhibition controls
// Orbit on drag. Two fingers both pan and zoom. At high magnification one
// can also pan with shift + drag. The browser retains its own page zoom.
function gestures(host, getView, draw, onPick) {
  const pointers = new Map();
  let tap = null;
  function orbit(dx, dy) {
    const view = getView();
    view.yaw += dx;
    view.tilt += dy;
  }
  function magnify(factor, x = 0, y = 0, dx = 0, dy = 0) {
    const v = getView(), z = clamp(v.zoom * factor, 0.53, 7), k = z / v.zoom;
    const edge = max(0, (z - 1) * 0.48);
    v.panX = clamp(x + (v.panX - x) * k + dx, -edge, edge);
    v.panY = clamp(y + (v.panY - y) * k + dy, -edge, edge);
    v.zoom = z;
  }
  function pinch() {
    const [a, b] = [...pointers.values()];
    return [(a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2,
      max(2, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY))];
  }
  host.addEventListener('pointerdown', e => {
    if (e.button !== 0 || pointers.size >= 2) return;
    host.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    tap = pointers.size === 1 ? e : null;
  });
  host.addEventListener('pointermove', e => {
    const old = pointers.get(e.pointerId);
    if (!old) return;
    if (tap && Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) < 5) return;
    tap = null;
    const b = host.getBoundingClientRect();
    const before = pointers.size === 2 ? pinch() : null;
    pointers.set(e.pointerId, e);
    if (before) {
      const [x, y, d] = pinch();
      magnify(d / before[2], (before[0] - b.left) / b.width - 0.5,
        (before[1] - b.top) / b.height - 0.5, (x - before[0]) / b.width, (y - before[1]) / b.height);
    } else {
      const dx = e.clientX - old.clientX, dy = e.clientY - old.clientY;
      if (e.shiftKey) magnify(1, 0, 0, dx / b.width, dy / b.height);
      else {
        const speed = 4.5 / max(245, min(b.width, b.height));
        orbit(dx * speed, dy * speed);
      }
    }
    draw(true);
  });
  function finish(e) {
    if (!pointers.delete(e.pointerId)) return;
    if (e.type === 'pointerup' && tap) onPick(e.clientX, e.clientY);
    tap = null;
    if (!pointers.size) draw(false);
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) host.addEventListener(type, finish);
  host.addEventListener('wheel', e => {
    if (e.ctrlKey || e.metaKey || !e.deltaY) return;
    const b = host.getBoundingClientRect();
    const factor = Math.exp(clamp(-e.deltaY * (e.deltaMode ? 0.044 : 0.0016), -0.3, 0.3));
    magnify(factor, (e.clientX - b.left) / b.width - 0.5, (e.clientY - b.top) / b.height - 0.5);
    e.preventDefault();
    draw(true);
  }, { passive: false });
  function action(key) {
    switch (key) {
      case 'ArrowLeft': orbit(-0.15, 0); break;
      case 'ArrowRight': orbit(0.15, 0); break;
      case 'ArrowUp': orbit(0, -0.15); break;
      case 'ArrowDown': orbit(0, 0.15); break;
      case 'turn': orbit(PI / 6, 0); break;
      case '=': case '+': magnify(1.25); break;
      case '-': case '_': magnify(0.8); break;
      case 'Home': Object.assign(getView(), initialView(getView().shell)); break;
      default: return false;
    }
    draw(false);
    return true;
  }
  host.addEventListener('keydown', e => {
    if (!e.metaKey && !e.ctrlKey && !e.altKey && action(e.key)) e.preventDefault();
  });
  return action;
}

// Settle once at full resolution after a run of touch or slider events.
function schedule(paint, failed) {
  let frame = 0, settle = 0, quick = false, stopped = false;
  function draw(moving = false) {
    if (stopped) return;
    quick = moving;
    clearTimeout(settle);
    if (moving) settle = setTimeout(() => draw(false), 154);
    if (!frame) frame = requestAnimationFrame(() => {
      frame = 0;
      try { paint(quick); }
      catch (err) { stopped = true; failed(err); }
    });
  }
  return draw;
}

// Site controls
function exhibit() {
  const id = name => document.getElementById(name);
  const el = id('werk'), host = id('model'), focus = id('trace');
  const days = timeline(JSON.parse(el.dataset.records)), last = days.length - 1;
  const models = [id('to-knot'), id('to-shell')], views = [initialView(false), initialView(true)];
  const range = id('history'), play = id('play'), expand = id('expand');
  const locale = document.documentElement.lang;
  const num = new Intl.NumberFormat(locale);
  const calendar = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : locale,
    { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const start = Date.parse(el.dataset.start + 'T00:00:00Z');
  const dates = days.map(d => new Date(start + d.day * 86400000));
  const visible = id('trace-note'), prompt = id('origin');
  document.querySelector('.moment').append(id('today'));
  const playText = play.title, enlargeText = expand.title;
  let shell = location.hash === '#nautilus', day = last, selected = -1;
  let timer = 0, returnY = 0;
  const view = () => views[+shell];
  const art = studio(host, days, () => draw());
  const draw = schedule(quick => {
    art.draw(shell, day, view(), selected, quick || Boolean(timer));
    id('still').hidden = true;
    id('closer').disabled = view().zoom >= 7;
    id('further').disabled = view().zoom <= 0.53;
  }, () => { pause(); unavailable(); });
  const command = gestures(host, view, draw, (x, y) => {
    const found = art.pick(x, y);
    choose(found === selected ? -1 : found);
  });
  const bars = days.map((d, i) => {
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    rect.setAttribute('x', i + 0.11);
    rect.setAttribute('width', 0.78);
    id('activity').appendChild(rect);
    return rect;
  });
  const format = (pattern, values) => pattern.replace(/\{(\w+)\}/g, (_, key) => num.format(values[key]));
  const limits = el.dataset.levels.split(' ').map(Number);
  const bands = ['0', ...limits.map((lo, i) => {
    const hi = limits[i + 1];
    return hi ? num.format(lo) + '–' + num.format(hi - 1) : '≥ ' + num.format(lo);
  })];
  function label(control, value) {
    control.title = value;
    control.setAttribute('aria-label', value);
  }
  function status() {
    const d = days[day], totals = d.total, t = d.tracks[selected], names = visible.dataset;
    const date = calendar.format(dates[day]);
    id('day').textContent = day;
    id('date').dateTime = dates[day].toISOString().slice(0, 10);
    id('date').textContent = date;
    id('prev').disabled = !day;
    id('next').disabled = day === last;
    range.value = day;
    range.style.setProperty('--progress', day / last * 100 + '%');
    const value = activity(d, selected);
    const caption = t ? names.posts.replace('{band}', bands[value])
      : format(selected < 0 ? names.merges : names.matches, { n: value });
    range.setAttribute('aria-valuetext', date + ' · ' + caption);
    id('today').textContent = caption;
    for (let i = 0; i <= last; i++) {
      bars[i].classList.toggle('elapsed', i <= day);
      bars[i].classList.toggle('current', i === day);
    }
    for (const tag of el.querySelectorAll('[data-count]')) {
      tag.textContent = num.format(totals[tag.dataset.count]);
    }
    prompt.hidden = Boolean(totals.prs);
    const item = models[+shell];
    id('shape').textContent = num.format(shell ? totals.chambers : totals.arches);
    id('shape-label').textContent = item.dataset.quantity;
    const info = t ? format(names.trace, t) : selected < 0 ? format(item.dataset.all, totals)
      : format(focus.selectedOptions[0].dataset.note, totals);
    id('summary').textContent = info;
    id('functions').hidden = !t;
    if (t) {
      id('active-days').textContent = num.format(t.days);
      id('proposed').textContent = num.format(t.proposed);
      id('judged').textContent = num.format(t.judged);
    }
    host.setAttribute('aria-label', [item.dataset.alt, date, format(names.merges, { n: totals.prs }),
      focus.selectedOptions[0].textContent, info].join(' · '));
  }
  function choose(index) {
    selected = index;
    focus.value = String(selected);
    const series = days.map(d => activity(d, selected));
    const peak = max(1, ...series);
    const color = 'rgb(' + shade(selected).join(',') + ')';
    id('tint').setAttribute('fill', color);
    id('functions').style.setProperty('--trace', color);
    id('activity').style.setProperty('--signal', selected < 0 ? '#d5ab70' : color);
    bars.forEach((rect, i) => {
      const height = 30 * sqrt(series[i] / peak);
      rect.setAttribute('y', 30 - height);
      rect.setAttribute('height', height);
    });
    id('clear').disabled = index < 0;
    status();
    draw();
  }
  function changeModel(next) {
    shell = next;
    const item = models[+shell];
    for (const button of models) button.setAttribute('aria-pressed', String(button === item));
    id('name').textContent = item.textContent;
    id('lead').textContent = item.dataset.lead;
    // Keep the sculpture when changing languages. No project data in the URL.
    for (const link of document.querySelectorAll('#locales a')) link.hash = shell ? 'nautilus' : '';
    status();
    draw();
  }
  function seek(target, quick = false) {
    day = clamp(target, 0, last);
    status();
    draw(quick);
  }
  function pause() {
    clearTimeout(timer);
    timer = 0;
    label(play, playText);
    play.classList.remove('playing');
    draw();
  }
  function tick() {
    if (day === last) { pause(); return; }
    timer = setTimeout(tick, 365);
    seek(day + 1);
    if (day === last) pause();
  }
  play.addEventListener('click', () => {
    if (timer) { pause(); return; }
    if (day === last) seek(0);
    label(play, play.dataset.pause);
    play.classList.add('playing');
    timer = setTimeout(tick, 365);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && timer) pause(); });
  range.addEventListener('input', () => { pause(); seek(Number(range.value), true); });
  range.addEventListener('change', () => draw());
  id('prev').addEventListener('click', () => { pause(); seek(day - 1); });
  id('next').addEventListener('click', () => { pause(); seek(day + 1); });
  models.forEach((item, index) => item.addEventListener('click', () => {
    changeModel(Boolean(index));
    history.replaceState(null, '', location.pathname + location.search + (shell ? '#nautilus' : ''));
  }));
  window.addEventListener('hashchange', () => {
    if (['', '#nautilus'].includes(location.hash)) changeModel(location.hash === '#nautilus');
  });
  for (const [name, key] of Object.entries({ closer: '+', further: '-', turn: 'turn', reset: 'Home' })) {
    id(name).addEventListener('click', () => command(key));
  }
  const trackCount = days[last].tracks.length;
  for (let i = 0; i < trackCount; i++) {
    const group = i === trackCount - 1 && Number(focus.dataset.grouped) > 0;
    const label = group ? focus.dataset.group : focus.dataset.prefix + ' ' + String(i + 1).padStart(2, '0');
    id('strands').appendChild(new Option(label, i));
  }
  focus.addEventListener('change', () => choose(Number(focus.value)));
  id('clear').addEventListener('click', () => { choose(-1); focus.focus({ preventScroll: true }); });
  id('intersect').addEventListener('click', () => {
    pause();
    seek(last);
    Object.assign(view(), initialView(shell));
    choose(BOTH);
    host.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'start' });
  });
  function enlarge(open) {
    if (open) returnY = window.scrollY;
    document.body.classList.toggle('expanded', open);
    expand.setAttribute('aria-pressed', String(open));
    label(expand, open ? expand.dataset.close : enlargeText);
    window.scrollTo(0, open ? 0 : returnY);
    draw();
  }
  expand.addEventListener('click', () => enlarge(!document.body.classList.contains('expanded')));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.body.classList.contains('expanded')) {
      enlarge(false);
      expand.focus({ preventScroll: true });
    }
  });
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => draw()).observe(host);
  else window.addEventListener('resize', () => draw());
  document.body.classList.add('ready');
  choose(-1);
  changeModel(shell);
}

function unavailable() {
  document.body.classList.remove('ready', 'expanded');
  document.getElementById('still').hidden = false;
  document.getElementById('unavailable').hidden = false;
}
// The same pure geometry can be checked offline with Node, without a DOM.
if (typeof document === 'undefined') {
  module.exports = { activity, camera, initialView, knot, nautilus, reduceMesh, timeline, LARGE, REVISED, BOTH };
} else {
  try { exhibit(); }
  catch { unavailable(); }
}
})();
