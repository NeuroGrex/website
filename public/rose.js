/* NeuroGrex · Rose der Zeit
 * Static data, local rendering. No external resources, networking or storage.
 * Run python3 i18n/render.py after editing to renew the script integrity hash.
 */
(() => {
'use strict';

// ── Geometry and time ──

/* The crown, calyx, porcelain strata and plinth share one indexed surface.
   Every row contains position, unit normal, local surface coordinates, two
   material parameters, the part index and a highlight strength. */
const STRIDE = 12;
const PETALS = 42;
const TAU = 2 * Math.PI;
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const { sin, cos, abs, pow, PI } = Math;

function ease(x) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}

// Construction takes place once. Time and camera changes reuse the same mesh.
class Surface {
  constructor() {
    this.vertices = [];
    this.faces = [];
    this.parts = [];
  }

  grid(part, columns, rows, point) {
    const { vertices, faces } = this;
    const id = this.parts.length;
    const start = vertices.length / STRIDE;
    const width = columns + 1;
    part.first = faces.length;
    part.offset = start;
    this.parts.push(part);
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const u = i / columns, v = j / rows;
        const [x, y, z, a, b] = point(u, v, j);
        vertices.push(x, y, z, 0, 0, 0, u, v, a, b, id, part.gloss || 0);
        if (j && i) {
          const k = start + j * width + i;
          faces.push(k - width - 1, k - width, k, k - width - 1, k, k - 1);
        }
      }
    }
    part.end = faces.length;
    part.size = vertices.length / STRIDE - start;
    // Central differences give continuous highlights across a curved blade.
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const k = STRIDE * (start + j * width + i);
        const left = k - (i ? STRIDE : 0), right = k + (i < columns ? STRIDE : 0);
        const below = k - (j ? width * STRIDE : 0), above = k + (j < rows ? width * STRIDE : 0);
        const ax = vertices[right] - vertices[left];
        const ay = vertices[right + 1] - vertices[left + 1];
        const az = vertices[right + 2] - vertices[left + 2];
        const bx = vertices[above] - vertices[below];
        const by = vertices[above + 1] - vertices[below + 1];
        const bz = vertices[above + 2] - vertices[below + 2];
        const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        const length = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        vertices[k + 3] = nx / length;
        vertices[k + 4] = ny / length;
        vertices[k + 5] = nz / length;
      }
    }
  }

  finish() {
    this.vertices = new Float32Array(this.vertices);
    this.faces = new Uint32Array(this.faces);
    return this;
  }
}

// A long, rolled lip, high at the centre, with one side tucked behind its
// neighbour. The golden angle avoids concentric, evenly spaced tiers.
function petal(i, u, v, width) {
  const t = pow((i + 0.6) / PETALS, 0.84);
  const a = i * 2.39996323 + 0.057 * sin(i * 2.2);
  const s = 2 * u - 1, side = s * s;
  const span = width * (1.01 + 1.49 * pow(1 - t, 2.45) + 0.095 * sin(i * 0.8));
  const wave = sin(4.5 * s + 0.7 * i) + 0.58 * sin(8 * s - 2 * i) + 0.13 * sin(20 * s + i);
  const edge = ease((v - 0.69) / 0.31);
  const bend = 0.62 * (1 - v) + 0.14 * sin(v * PI) * sin(i);
  const theta = a + s * span * (0.63 + 0.34 * sin(v * 1.85)) - bend + 0.038 * edge * wave;
  const radius = (0.038 + 1.29 * t) * (1 + (0.16 - t * 0.091) * s - 0.11 * side + 0.014 * sin(4 * i));
  const fold = (1 - 0.94 * side) * (1 + 0.29 * sin(s * 4 + i));
  const rolled = edge * (0.012 + 0.34 * t * t) * fold;
  const r = radius * (0.105 + 0.895 * sin(pow(v, 1.18) * 1.92) - 0.028 * v * v)
    + rolled + t * (0.023 * wave + 0.019 * sin(s * 3 - 8 * v)) * v;
  const crest = 1.83 + 0.115 * sin(t * PI) - 0.244 * t * t + 0.04 * sin(i * 2.1)
    - (0.105 + 0.33 * t) * side * (0.65 + 0.35 * side) +
    (0.02 + 0.067 * t) * wave + 0.064 * s * sin(i * 4);
  const y = 0.235 + (crest - 0.235) * sin(v * 1.66)
    - pow(v, 10) * (0.023 + 0.165 * t * t) * fold;
  return [r * sin(theta), y, r * cos(theta), t, i];
}

function sepal(i, u, v) {
  const lobe = 0.5 - 0.5 * cos(u * TAU);
  const phase = (i + u - 0.5) * TAU / 9;
  const z = v * (1 - 0.105 * (1 - lobe) * v);
  const a = phase + 1.18 * z - 0.05 * sin(TAU * u) * v;
  const r = 0.29 + 0.023 * cos(v * 8) + 1.017 * pow(z, 1.63)
    + 0.041 * lobe + 0.011 * sin(TAU * u * 3 + v*3);
  const y = (1.055 + 0.073 * sin(phase * 3) + 0.033 * cos(phase * 5)) * z
    + 0.073 * lobe * v - 0.018;
  return [r * sin(a), y, r * cos(a), i, 0];
}

// Every day adds one rim. Adjacent rims meet at the same contour, even
// when the golden ravine shifts sideways. Only the upper plate needs a cap.
function contour(day, days, angle, activity) {
  const h = day / days;
  const roll = 0.108 * sin(7 * h + 1.3) + 0.055 * cos(13 * h) + 0.022 * sin(31 * h);
  const split = (0.15 * sin(6.4 * h + 2.5) - 0.070 * sin(13 * h + 1.2)) * ease(5 * h);
  const reach = 0.54 + 0.50 * h + roll + 0.087 * Math.sqrt(activity);
  const groove = abs(angle) / (0.14 + 0.049 * cos(h * 8) + 0.014 * sin(35 * h));
  const cut = 0.82 * ease(3.2 * h) / (1 + pow(groove, 2.48));
  const r = reach + 0.085 * cos(3 * angle + 5 * h)
    + 0.043 * sin(6 * angle - 7 * h) + 0.017 * sin(12 * angle - h * 13);
  const x = r * sin(angle) + split * Math.exp(-1.5 * angle * angle);
  const z = r * cos(angle) * 0.92 * (1 - cut);
  const relief = (0.06 * sin(angle * 3 + 5 * h) + 0.021 * cos(6 * angle - h * 8)
    + 0.011 * cos(11 * angle + 2 * h) + 0.087 * sin(2 * angle - h * 6)) * ease(4 * h);
  return [x, h + relief, z, cut, split];
}

function porcelain(mesh, data, columns) {
  const days = data.merges.length - 1;
  const maxPR = Math.max(1, ...data.merges), peak = Math.max(1, ...data.decisions);
  const contours = data.merges.map((merges, day) =>
    Array.from({ length: columns + 1 }, (_, i) => {
      const s = 2 * i / columns - 1;
      return contour(day, days, PI * s * pow(abs(s), 0.42), merges / maxPR);
    }));
  const profile = [[0, 0.99], [0.20, 1], [0.54, 1], [0.81, 0.998], [1, 0.99]];
  for (let day = days; day > 0; day--) {
    const gold = Math.sqrt(data.decisions[day] / peak);
    mesh.grid({ type: 'rock', day }, columns, 4, (u, v, j) => {
      const i = Math.round(u * columns);
      const a = contours[day - 1][i], b = contours[day][i];
      const [fraction, size] = profile[j];
      const at = k => a[k] + fraction * (b[k] - a[k]);
      return [size * at(0), at(1), size * at(2), at(3), gold];
    });
  }
  for (let day = days; day > 0; day--) {
    mesh.grid({ type: 'cap', day }, columns, 1, (u, v) => {
      const [x, y, z, cut, split] = contours[day][Math.round(u * columns)];
      const size = v ? 0.99 : 0.0001;
      return [size * x + (v ? 0 : split), v ? y : day / days, size * z, cut, 0];
    });
  }
}

function turn(mesh, type, sides, profile) {
  mesh.grid({ type }, sides, profile.length - 1, (u, v, j) => {
    const [radius, y] = profile[j];
    return [radius * sin(TAU * u), y, radius * cos(TAU * u), 0, 0];
  });
}

function sculpt(data, coarse = false) {
  const mesh = new Surface();
  const sides = coarse ? 54 : 160;
  turn(mesh, 'plinth', sides, [[0.001, -0.129], [0.97, -0.129], [1, -0.114],
    [1, -0.094], [1, -0.025], [0.993, -0.012], [0.967, 0], [0.001, 0]]);
  porcelain(mesh, data, coarse ? 44 : 128);
  turn(mesh, 'stem', sides, [[0.001, -0.025], [0.32, -0.025], [0.29, 0.13],
    [0.37, 0.27], [0.27, 0.42], [0.001, 0.55]]);
  for (let i = 0; i < 9; i++) mesh.grid({ type: 'sepal' }, coarse ? 9 : 32, coarse ? 9 : 24,
    (u, v) => sepal(i, u, v));
  // Chronological groups. Width reflects the mean file-count class.
  // Shine reflects the proportion of merges that touched a test file.
  let start = 0;
  data.petals.forEach(([veins, extent, tests], i) => {
    const width = 0.89 + 0.005 * extent;
    mesh.grid({ type: 'petal', start, veins, gloss: tests / 10 },
      coarse ? 18 : 56, coarse ? 11 : 28, (u, v) => petal(i, u, v, width));
    start += veins;
  });
  return mesh.finish();
}

// Each vec4 is a part's radius, height, vertical offset and a material detail.
// Both renderers use exactly this timeline, including the seven pre-merge days.
function pose(mesh, state) {
  const { mode, day, days, count, total } = state;
  const rock = mode !== 'rose', bloom = mode !== 'strata';
  const baseHeight = mode === 'strata' ? 2.08 : 1.03;
  const root = rock ? baseHeight * day / days : 0;
  const opening = Math.sqrt(count / total);
  const height = (0.38 + 0.59 * opening + 0.03 * ease(day / 7)) * (rock ? 1.04 : 1.27);
  const spread = 0.155 + 0.845 * pow(opening, 1.93);
  const sizes = new Float32Array(mesh.parts.length * 4);
  mesh.parts.forEach((p, i) => {
    let x = 0, y = 0, offset = root, detail = 0;
    if (p.type === 'plinth') {
      x = mode === 'strata' ? 1.19 : rock ? 0.91 : 0.83;
      y = 0.78;
      offset = 0;
    } else if (rock && (p.type === 'rock' || (p.type === 'cap' && p.day === Math.ceil(day)))) {
      const slice = clamp(day - p.day + 1);
      if (slice > 0) {
        x = bloom ? 0.96 : 1.34;
        y = baseHeight;
        offset = (slice - 1) * baseHeight / days;
        detail = p.day;
      }
    } else if (bloom && p.type === 'petal' && count > p.start) {
      const amount = clamp((count - p.start) / p.veins);
      x = (0.39 + 0.61 * opening) * (0.53 + 0.47 * Math.sqrt(amount));
      y = height * (p.start === 0 ? pow(amount, 0.2) : 0.47 + 0.53 * ease(amount));
      detail = count >= p.start + p.veins ? p.veins : count - p.start;
    } else if (bloom && p.type === 'sepal') {
      x = spread;
      y = (0.45 + 0.55 * opening) * (rock ? 1.05 : 1.24);
    } else if (bloom && p.type === 'stem') {
      x = spread;
      y = 0.9 + 0.1 * opening;
    }
    sizes.set([x, y, offset, detail], i * 4);
  });
  const high = root + (bloom ? Math.max(0.64, 1.95 * height) : 0);
  return { sizes, focus: high * 0.47 };
}

// Right, up and forward axes of the turntable. The projection preserves
// the entire silhouette in narrow portrait and wide landscape viewports.
function camera(state, width, pixelHeight, focus) {
  const { yaw, pitch, zoom, mode } = state;
  const c = cos(yaw), s = sin(yaw), e = cos(pitch), f = sin(pitch);
  const cols = [c, -f * s, e * s, 0, e, f, -s, -f * c, e * c];
  const aspect = width / pixelHeight;
  const top = mode === 'rose' ? 1.77 : mode === 'strata' ? 1.78 : 1.97;
  const half = Math.max(top, 1.91 / aspect, f * 2.04) / zoom;
  return { cols, focus, scale: [1 / (half * aspect), 1 / half] };
}

// ── WebGL 2 studio lighting ──

// A single, fixed studio light casts shadows between the overlapping sheets.
// One depth pass is sufficient until the shape changes.
const vertex = count => `#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 design;
layout(location=3) in vec2 part;
layout(std140) uniform Parts { vec4 pieces[${count}]; };
uniform mat3 camera;
uniform vec2 scale;
uniform float focus;
uniform bool depthPass;
out vec3 localPos, eyePos, eyeNormal, shadow;
out vec4 surface;
flat out float detail, gloss;
void main() {
  vec4 shape = pieces[int(part.x)];
  gloss = part.y;
  vec3 size = shape.xyx;
  localPos = position * size + vec3(0., shape.z, 0.);
  vec3 p = localPos - vec3(0., focus, 0.);
  vec3 light = normalize(vec3(-0.49, 1., 0.33));
  vec3 right = normalize(cross(vec3(0., 0., 1.), light));
  vec3 lp = vec3(dot(right,p), dot(cross(light,right),p), -dot(light,p)) * 0.375;
  shadow = lp * 0.5 + 0.5;
  eyePos = camera * p;
  eyeNormal = camera * (normal / max(size, vec3(0.001)));
  surface = design;
  detail = shape.w;
  gl_Position = depthPass ? vec4(lp,1.) :
    vec4(eyePos.xy * scale, -0.22 * eyePos.z, 1. - 0.075 * eyePos.z);
}`;

const fragment = `#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 localPos, eyePos, eyeNormal, shadow;
in vec4 surface;
flat in float detail, gloss;
uniform int material;
uniform mat3 camera;
uniform sampler2DShadow lightMap;
uniform bool depthPass;
out vec4 color;

float sat(float x) { return clamp(x,0.,1.); }
float sq(float x) {return x*x;}
float lightBox(vec3 d, vec3 dir, float sharpness) {
  return pow(sat(dot(d,normalize(dir))),sharpness);
}
float occlusion(vec3 N, vec3 L) {
  vec3 s = shadow;
  s.z -= 0.00055 + 0.0013 * (1.-abs(dot(N,L)));
  vec2 stepUV = vec2(0.00063,0.00036);
  return 0.25 * (texture(lightMap,s+vec3(stepUV,0.))+texture(lightMap,s-vec3(stepUV,0.))
      +texture(lightMap,s+vec3(-stepUV.y,stepUV.x,0.))+texture(lightMap,s+vec3(stepUV.y,-stepUV.x,0.)));
}

vec3 bronze(vec3 r) {
  float core = 0.34 + 0.24 * sin(7.5*r.y+1.) + 0.17 * r.y;
  float shine = lightBox(r,vec3(-0.9,0.45,0.5),12.)
      + lightBox(r,vec3(0.6,0.5,-0.75),24.) + 0.6 * pow(sat(1.-abs(r.y-0.21)),32.);
  return vec3(1.,0.535,0.152) * (core+0.9*shine) + vec3(1.,0.87,0.64)*shine;
}

void main() {
  if(depthPass) { color = vec4(1.); return; }
  vec3 N = normalize(eyeNormal);
  vec3 V = normalize(vec3(0.,0.,13.33333)-eyePos);
  if(dot(N,V)<0.) N=-N;
  vec3 L = camera*normalize(vec3(-0.49,1.,0.33));
  float u=surface.x, v=surface.y, p=surface.z, id=surface.w;
  vec3 R=reflect(-V,N);
  float exposed = occlusion(N,L);
  float front = sat(dot(N,L));
  float fresnel = pow(1.-sat(dot(V,N)),3.);
  vec3 fill=normalize(vec3(0.78,0.49,0.41));
  float side = max(0.,dot(fill,N));
  float key = lightBox(R,vec3(-0.83,0.71,0.46),10.);
  float rim = lightBox(R,vec3(0.44,0.83,-0.5),18.);
  float strip = pow(sat(1.-abs(R.x+0.27*R.y-0.61)),18.);
  float spec = key*0.57+rim*0.8+strip*0.31;
  vec3 rgb;
  if (material == 0) {
    // Gunmetal, a narrow lathed brass line and a contact shadow near the foot.
    float turn = sin(720.*v);
    rgb = vec3(0.066,0.084,0.095)*(1.+front*0.8+0.08*turn)
      + vec3(0.38,0.43,0.43)*(spec+fresnel*0.62);
    float inlay = smoothstep(0.321,0.332,v) - smoothstep(0.356,0.372,v);
    rgb = mix(rgb,bronze(R)*0.94,inlay);
    rgb *= (0.68+0.32*exposed)*(1.-smoothstep(0.83,1.,v)*0.62);
  } else if (material == 1 || material == 5) {
    // Porcelain, amber light inside the fissure and a gold seam whose
    // thickness is governed by the day's documented decisions.
    float y = abs(v - 0.48);
    float crease = material == 5 ? 0. : smoothstep(0.15,0.50,y);
    float warm = sat(p*1.25) * (material == 5 ? 0.47 * v : 1.);
    float tone = 0.65 + 0.305*front + 0.13*side + 0.04*sin(detail*1.31);
    tone *= 0.575+0.425*exposed;
    tone *= 1.-0.24*crease;
    rgb = vec3(1.0,0.894,0.777)*tone
      + vec3(0.91,0.985,1.)*(0.27*spec + 0.08*fresnel);
    rgb += vec3(0.15,0.09,0.045)*exp(-sq((v-0.66)*21.));
    float seam = abs(v-0.64);
    float band = (1.-smoothstep(0.012+id*0.162,0.073+id*0.162,seam))*step(0.01,id);
    rgb = mix(rgb,bronze(R)*0.77+vec3(0.32,0.13,0.025),band*min(1.,id*2.7));
    rgb = mix(rgb, vec3(0.585,0.205,0.041) + vec3(0.48,0.56,0.285)*v + 0.17*bronze(R),warm*0.85);
    rgb += vec3(0.32,0.21,0.083)*pow(warm,3.);
    float contour = v*16.+0.26*sin(u*73.);
    float ripple = sin(contour*6.28318)*(1.-smoothstep(0.18,0.5,fwidth(contour)));
    if (material == 5) {
      rgb = rgb*(0.66+0.32*v) + 0.012*ripple;
      rgb += vec3(0.19,0.115,0.05)*smoothstep(0.97,1.,v);
    }
    rgb *= 0.85 + 0.18*smoothstep(0.0,0.70, localPos.y);
  } else {
    bool isRose = material == 4;
    float t = isRose ? p : 1.;
    float origin = isRose ? id : p;
    // Irregular flutes distort the studio reflection. Filtering by footprint
    // keeps the fine veins from flickering as the viewer steps away.
    float lanes = isRose ? detail : 21.;
    float lane = u * lanes;
    lane += (sin(v*8.+u*12.+origin)+0.4*sin(v*19.+u*24.))*0.49*sin(u*3.14159);
    float density = fwidth(lane);
    float atten = 1.-smoothstep(0.26,0.96,density);
    float flute = lane*6.28318;
    float flutePhase = flute+0.7*cos(lane*0.78+origin+v*5.);
    float streak = 0.5+0.5*cos(0.64*flute+origin);
    float grain = cos(flutePhase)*atten*(0.14+streak*0.86);
    float silk = sin(flute*3.0+1.6*sin(v*12.+origin))*(1.-smoothstep(0.1,0.38,density));
    vec3 veinDir = normalize(camera*vec3(localPos.z,0.,-localPos.x)+vec3(0.,0.0001,0.));
    vec3 relief = normalize(N+veinDir*(0.145*grain+0.037*silk+0.069*sin(lane*1.35+v*4.)));
    vec3 glintDir = reflect(-V,relief);
    float band = abs(glintDir.x + 0.39*glintDir.y - 0.6);
    float glaze = 0.72*pow(sat(1.-band),17.) + 0.27*pow(sat(1.-abs(band-0.18)),49.);
    glaze += lightBox(glintDir,vec3(-0.74,0.56,0.75),22.);
    glaze += lightBox(glintDir,vec3(-0.66,0.37,-0.65),15.)*1.34;
    glaze += 0.82*lightBox(glintDir,vec3(0.6,0.81,-0.8),18.);
    float edgeLight = smoothstep(0.79,1.,v);
    float light = 0.17+0.45*sat(dot(relief,L))+0.225*side+0.185*N.y;
    float shade = (0.53+0.47*exposed);
    float glint = 0.48*fresnel+glaze*(0.43+0.55*edgeLight+0.16*grain);
    float hair = (1.-smoothstep(0.01,0.03+0.38*density,abs(fract(lane)-0.5)))*atten;
    float brightVein = pow(0.5+0.5*sin(floor(lane)*10.21+origin*12.+v*2.7),6.);
    vec3 ivory = vec3(1.,0.865,0.665);
    vec3 sea = mix(vec3(0.012,0.039,0.051),vec3(0.003,0.431,0.499),
      sat((light*0.72+0.32*glint + 0.078*grain)*sqrt(v)));
    sea *= (0.83+0.093*grain+0.058*silk)*shade;
    sea += vec3(0.48,0.83,0.96)*glint*shade + vec3(0.007,0.084,0.092)*(0.47+0.34*grain)*(0.85+v);
    if (isRose) {
      float heart = pow(1.-t,2.);
      float intensity = (0.40+0.69*light+0.32*edgeLight+0.058*sin(id*3.)) *
        (0.96+0.026*grain+0.016*silk);
      vec3 enamel = mix(vec3(0.29,0.005,0.061),vec3(0.942,0.026,0.25),smoothstep(0.18,0.94,v));
      enamel = mix(enamel,vec3(1.13,0.262,0.053),sat(heart*1.30));
      enamel += vec3(0.159,0.035,0.038)*sin(2.7*id)*v;
      rgb=enamel * intensity * mix(shade,1.,heart*0.63);
      rgb += vec3(1.,0.358,0.128) * (heart*(0.275+0.29*edgeLight) + 0.058*edgeLight);
      rgb += mix(vec3(1.,0.58,0.78),ivory,heart)*glint*0.88*shade;
      rgb = mix(sea,rgb,smoothstep(0.028,0.57,v-0.205*t));
    } else {
      rgb = sea;
    }
    float border = min(min(u,1.-u),1.-v);
    float width = clamp(fwidth(border),0.0009,0.023);
    float piping=1.-smoothstep(0.002,0.005+width*1.63,border);
    if(material!=2){
      vec3 gilt = ivory * (0.61+0.31*front) + 0.41*bronze(glintDir);
      float glimmer = isRose ? 0.04+gloss*(0.14+0.39*brightVein) : 0.025+0.27*brightVein;
      vec3 line = mix(rgb,ivory*1.13,hair*glimmer*shade);
      rgb = mix(line,gilt,piping*mix(0.24,0.98,v)*shade);
    }
  }
  color=vec4(clamp(rgb,0.,1.),1.);
}`;

function program(gl, vsSource, fsSource) {
  const handle = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vsSource], [gl.FRAGMENT_SHADER, fsSource]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(handle, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(handle);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
    const logs = gl.getAttachedShaders(handle).map(s => gl.getShaderInfoLog(s));
    throw new Error(logs.join(' ') || gl.getProgramInfoLog(handle));
  }
  const uniforms = {};
  gl.uniformBlockBinding(handle, gl.getUniformBlockIndex(handle, 'Parts'), 0);
  for (const key of ['camera', 'scale', 'focus', 'depthPass', 'material', 'lightMap']) {
    uniforms[key] = gl.getUniformLocation(handle, key);
  }
  return { handle, uniforms };
}

function shadowTarget(gl, resolution) {
  const depth = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, depth);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, resolution, resolution);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const target = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
    throw new Error('Depth buffer unavailable');
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return { target, depth, resolution };
}

// Draw the visible, adjacent index ranges of each material in one call.
function batches(mesh, sizes) {
  const types = ['plinth', 'rock', 'stem', 'sepal', 'petal'];
  const list = [];
  mesh.parts.forEach((part, i) => {
    if (!sizes[4 * i]) return;
    const material = part.type === 'cap' ? 5 : types.indexOf(part.type);
    const last = list[list.length - 1];
    if (last && last.material === material && last.end === part.first) last.end = part.end;
    else list.push({ material, first: part.first, end: part.end });
  });
  return list;
}

function upload(gl, mesh, resolution) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.faces, gl.STATIC_DRAW);
  let offset = 0;
  [3, 3, 4, 2].forEach((size, location) => {
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 4 * STRIDE, 4 * offset);
    offset += size;
  });
  return { vao, mesh, ...shadowTarget(gl, resolution) };
}

function renderer(gl, mesh, quick = mesh) {
  // One vec4 per part, shared between both passes and both levels of detail.
  const bytes = mesh.parts.length * 4 * Float32Array.BYTES_PER_ELEMENT;
  if (bytes > gl.getParameter(gl.MAX_UNIFORM_BLOCK_SIZE)) throw new Error('Use Canvas for a long timeline');
  const source = vertex(mesh.parts.length);
  const paint = program(gl, source, fragment);
  const depth = program(gl, source, '#version 300 es\nvoid main(){}');
  const parts = gl.createBuffer();
  gl.bindBuffer(gl.UNIFORM_BUFFER, parts);
  gl.bufferData(gl.UNIFORM_BUFFER, bytes, gl.DYNAMIC_DRAW);
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, parts);
  const full = upload(gl, mesh, 1536);
  const light = upload(gl, quick, 512);
  gl.enable(gl.DEPTH_TEST);
  let lastPose, lastModel, ranges;
  return (pose, view, moving) => {
    const model = moving ? light : full;
    const { vao, target, resolution } = model;
    gl.bindVertexArray(vao);
    gl.bindTexture(gl.TEXTURE_2D, model.depth);
    const pass = (prog, shadows) => {
      const u = prog.uniforms;
      gl.bindFramebuffer(gl.FRAMEBUFFER, shadows ? target : null);
      gl.viewport(0, 0, shadows ? resolution : gl.drawingBufferWidth, shadows ? resolution : gl.drawingBufferHeight);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(prog.handle);
      gl.uniform1f(u.focus, view.focus);
      gl.uniformMatrix3fv(u.camera, false, view.cols);
      gl.uniform2fv(u.scale, view.scale);
      gl.uniform1i(u.depthPass, shadows ? 1 : 0);
      gl.uniform1i(u.lightMap, 0);
      for (const { material, first, end } of ranges) {
        gl.uniform1i(u.material, material);
        gl.drawElements(gl.TRIANGLES, end - first, gl.UNSIGNED_INT, 4 * first);
      }
    };
    if (pose !== lastPose) {
      gl.bindBuffer(gl.UNIFORM_BUFFER, parts);
      gl.bufferSubData(gl.UNIFORM_BUFFER, 0, pose.sizes);
    }
    if (pose !== lastPose || model !== lastModel) {
      ranges = batches(model.mesh, pose.sizes);
      pass(depth, true);
      lastPose = pose;
      lastModel = model;
    }
    pass(paint, false);
  };
}

// ── Canvas 2D fallback ──

// Reduced-detail 3D for browsers without WebGL. A small depth buffer keeps
// overlapping petals correct even when looking straight down into the bud.
function software(context, mesh) {
  const { vertices, faces, parts } = mesh;
  const screen = new Float32Array(vertices.length / STRIDE * 8);
  let frame, depth;
  function paintVertex(i, type, sx, sy, dy, view, width, height) {
    const k = i * STRIDE;
    const c = view.cols;
    const x = vertices[k] * sx;
    const y = vertices[k + 1] * sy + dy - view.focus;
    const z = vertices[k + 2] * sx;
    const dist = c[2] * x + c[5] * y + c[8] * z;
    const w = 1 - 0.075 * dist;
    const o = 8 * i;
    screen[o] = width * 0.5 * (1 + view.scale[0] * (c[0] * x + c[6] * z) / w);
    screen[o + 1] = height * 0.5 * (1 - view.scale[1] * (c[1] * x + c[4] * y + c[7] * z) / w);
    screen[o + 2] = dist / w;
    const nx = vertices[k + 3], ny = vertices[k + 4] * sx / sy, nz = vertices[k + 5];
    const length = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    const facing = (nx * c[2] + ny * c[5] + nz * c[8]) / length;
    const lit = clamp(Math.sign(facing) * (-0.53 * nx + 0.71 * ny + 0.45 * nz) / length);
    const gleam = Math.pow(1 - Math.abs(facing), 4) + 0.55 * Math.pow(lit, 15);
    const v = vertices[k + 7], t = vertices[k + 8], id = vertices[k + 9];
    const light = 0.44 + 0.52 * lit;
    let r, g, b;
    if (type === 'petal') {
      const heart = (1 - t) ** 2;
      const glaze = (0.25 + 0.86 * v) * (light + 0.09 * Math.sin(id) + 0.32 * heart);
      r = 261 * glaze + 58 * heart + 100 * gleam;
      g = 8 * glaze + 100 * gleam + 106 * heart;
      b = 21 + 49 * glaze + 112 * gleam - 39 * heart;
    } else if (type === 'rock' || type === 'cap') {
      const seam = type === 'rock' ? (v === 0.5 ? id : 0) : 0;
      const gold = clamp(t + seam);
      const tone = 0.5 + 0.46 * light - (type === 'rock' && v === 0 ? 0.28 : 0);
      r = 245 * tone + 104 * gold;
      g = 220 * tone - 45 * gold;
      b = 187 * tone - 130 * gold;
    } else if (type === 'plinth') {
      r = 25 * light + 37 * gleam;
      g = 33 * light + 39 * gleam;
      b = 40 * light + 40 * gleam;
    } else {
      r = 8 + 58 * gleam;
      g = 105 * light + 104 * gleam;
      b = 121 * light + 123 * gleam;
    }
    screen[o + 3] = r;
    screen[o + 4] = g;
    screen[o + 5] = b;
    screen[o + 6] = vertices[k + 6];
    screen[o + 7] = v;
  }

  function triangle(a, b, c, veins, gloss) {
    const { width, height, data } = frame;
    const x = screen[a], y = screen[a + 1];
    const bx = screen[b] - x, by = screen[b + 1] - y;
    const cx = screen[c] - x, cy = screen[c + 1] - y;
    const det = bx * cy - by * cx;
    if (Math.abs(det) < 0.001) return;
    const x0 = Math.max(0, Math.ceil(x + Math.min(0, bx, cx)));
    const x1 = Math.min(width - 1, Math.floor(x + Math.max(0, bx, cx)));
    const y0 = Math.max(0, Math.ceil(y + Math.min(0, by, cy)));
    const y1 = Math.min(height - 1, Math.floor(y + Math.max(0, by, cy)));
    for (let j = y0; j <= y1; j++) {
      let wb = ((x0 - x) * cy - (j - y) * cx) / det;
      let wc = ((j - y) * bx - (x0 - x) * by) / det;
      for (let i = x0; i <= x1; i++, wb += cy / det, wc -= by / det) {
        const wa = 1 - wb - wc;
        if (wa < 0 || wb < 0 || wc < 0) continue;
        const pixel = j * width + i;
        const z = screen[a + 2] * wa + screen[b + 2] * wb + screen[c + 2] * wc;
        if (z <= depth[pixel]) continue;
        depth[pixel] = z;
        const o = 4 * pixel;
        let edge = 0;
        if (veins) {
          const u = screen[a+6]*wa + screen[b+6]*wb + screen[c+6]*wc;
          const v = screen[a+7]*wa + screen[b+7]*wb + screen[c+7]*wc;
          edge = v > 0.991 ? 134 : (7 + 24 * gloss) * Math.max(0, 1 - 9 * Math.abs((u*veins)%1 - 0.5));
        }
        data[o] = screen[a+3]*wa + screen[b+3]*wb + screen[c+3]*wc + edge;
        data[o+1] = screen[a+4]*wa + screen[b+4]*wb + screen[c+4]*wc + edge;
        data[o+2] = screen[a+5]*wa + screen[b+5]*wb + screen[c+5]*wc + 0.52*edge;
        data[o+3] = 255;
      }
    }
  }

  return (pose, view) => {
    const { width, height } = context.canvas;
    if (!frame || frame.width !== width || frame.height !== height) {
      frame = context.createImageData(width, height);
      depth = new Float32Array(width * height);
    }
    frame.data.fill(0);
    depth.fill(-Infinity);
    parts.forEach((part, index) => {
      const s = 4 * index;
      const x = pose.sizes[s];
      if (!x) return;
      for (let i = part.offset; i < part.offset + part.size; i++) {
        paintVertex(i, part.type, x, pose.sizes[s + 1], pose.sizes[s + 2], view, width, height);
      }
      for (let k = part.first; k < part.end; k += 3) {
        triangle(faces[k]*8, faces[k+1]*8, faces[k+2]*8, part.type === 'petal' ? pose.sizes[s+3] : 0, part.gloss);
      }
    });
    context.putImageData(frame, 0, 0);
  };
}

// ── Exhibition controls ──

function exhibit() {
  const byId = id => document.getElementById(id);
  const el = byId('werk');
  if (!el || !el.dataset.merges) return;
  const data = {
    merges: el.dataset.merges.split(' ').map(Number),
    decisions: el.dataset.decisions.split(' ').map(Number),
    petals: el.dataset.petals.split(' ').map(group => group.split(',').map(Number))
  };
  const sum = numbers => numbers.reduce((a, b) => a + b, 0);
  const state = {
    days: data.merges.length - 1, total: sum(data.merges), mode: 'both',
    day: 0, count: 0, yaw: 0, pitch: 0, zoom: 1
  };
  const locale = { de: 'de-DE', en: 'en-GB', fr: 'fr-FR', nl: 'nl-NL' }[document.documentElement.lang];
  const numbers = new Intl.NumberFormat(locale);
  const dates = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const first = Date.parse(el.dataset.start + 'T00:00:00Z');
  const range = byId('history'), play = byId('play'), expand = byId('expand');
  const playLabel = play.title, fullLabel = expand.title;
  const modes = Array.from(el.querySelectorAll('[data-mode]'));
  const labels = Object.fromEntries(modes.map(button => [button.dataset.mode, button.textContent]));

  let canvas = byId('model'), mesh, paint, geometry, gl;
  let frame = 0, playing = false, previousTime = 0, settle, motion = false;
  const points = new Map();
  const maxDay = Math.max(...data.merges);
  const bars = data.merges.map((value, i) => {
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    const height = 25 * value / maxDay;
    rect.setAttribute('x', i + 0.13);
    rect.setAttribute('width', '0.74');
    rect.setAttribute('y', 25 - height);
    rect.setAttribute('height', height);
    byId('activity').appendChild(rect);
    return rect;
  });

  function selectTime(day) {
    state.day = clamp(day, 0, state.days);
    const d = Math.ceil(state.day);
    // Daily bins only. Between two stops, changes are spread evenly across
    // the interval. An integer stop always means the full total for that day.
    const accumulated = values => sum(values.slice(0, d)) + values[d] * (1 + state.day - d);
    state.count = Math.round(accumulated(data.merges));
    const choices = Math.round(accumulated(data.decisions));
    if (range.dataset.day === String(d) && state.lastCount === state.count && state.lastChoices === choices) {
      geometry = null;
      return;
    }
    state.lastCount = state.count;
    state.lastChoices = choices;
    byId('total').textContent = numbers.format(state.count);
    byId('choices').textContent = numbers.format(choices);
    if (range.dataset.day !== String(d)) {
      const date = new Date(first + d * 86400000);
      range.dataset.day = String(d);
      range.value = String(d);
      byId('day').textContent = d;
      byId('date').dateTime = date.toISOString().slice(0, 10);
      byId('date').textContent = dates.format(date);
      byId('prev').disabled = d === 0;
      byId('next').disabled = d === state.days;
      range.style.setProperty('--progress', (d / state.days * 100) + '%');
      bars.forEach((rect, i) => rect.classList.toggle('elapsed', i <= d));
    }
    const describe = id => byId(id).previousElementSibling.textContent + ' ' + byId(id).textContent;
    range.setAttribute('aria-valuetext', [byId('date').textContent, describe('total'), describe('choices')].join(', '));
    geometry = null;
  }

  function render(now) {
    frame = 0;
    if (playing) {
      const elapsed = previousTime ? now - previousTime : 0;
      previousTime = now;
      selectTime(state.day + elapsed / 375);
      if (state.day >= state.days) setPlaying(false);
    }
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const live = playing || motion;
    const limit = gl ? (live ? 780 : 1600) : (live ? 450 : 960);
    const ratio = Math.min(window.devicePixelRatio || 1, limit / Math.max(width, height));
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (!geometry) geometry = pose(mesh, state);
    const view = camera(state, w, h, geometry.focus);
    paint(geometry, view, live);
    // Project the centre and footprint of the plinth onto the studio floor.
    // The shadow follows the rising centre of the model, even in portrait.
    const drop = geometry.focus + 0.10;
    const angle = Math.sin(state.pitch);
    const projection = 1 + 0.075 * drop * angle;
    const radius = geometry.sizes[0] / projection;
    const floor = canvas.parentElement.style;
    floor.setProperty('--level', (50 + 50 * view.scale[1] * Math.cos(state.pitch) * drop / projection) + '%');
    floor.setProperty('--foot', Math.min(115, 214 * view.scale[0] * radius) + '%');
    floor.setProperty('--depth', Math.min(95, 140 * view.scale[1] * radius * (angle + 0.11)) + '%');
    if (playing) requestDraw();
  }

  function requestDraw(moving = false) {
    if (moving) {
      motion = true;
      clearTimeout(settle);
      settle = setTimeout(() => { motion = false; requestDraw(); }, 160);
    }
    if (!frame) frame = requestAnimationFrame(render);
  }

  function setPlaying(active) {
    playing = active;
    previousTime = 0;
    play.title = active ? play.dataset.pause : playLabel;
    play.setAttribute('aria-label', play.title);
    play.classList.toggle('playing', active);
    if (playing) {
      if (state.day >= state.days) selectTime(0);
    } else {
      selectTime(Math.ceil(state.day));
    }
    requestDraw();
  }

  function seek(day, dragging = false) {
    if (playing) setPlaying(false);
    selectTime(day);
    requestDraw(dragging);
  }

  function reset() {
    state.yaw = state.mode === 'strata' ? 0.05 : -0.10;
    state.pitch = state.mode === 'strata' ? 0.235 : state.mode === 'rose' ? 0.51 : 0.43;
    state.zoom = 1;
    updateZoom(1);
  }
  function updateZoom(factor, moving = false) {
    state.zoom = clamp(state.zoom * factor, 0.62, 3.5);
    byId('closer').disabled = state.zoom >= 3.5;
    byId('further').disabled = state.zoom <= 0.62;
    requestDraw(moving);
  }
  function orbit(dx, dy, moving = false) {
    state.yaw -= dx;
    state.pitch = clamp(state.pitch + dy, 0.045, Math.PI / 2);
    requestDraw(moving);
  }
  function large(active) {
    document.body.classList.toggle('expanded', active);
    expand.setAttribute('aria-pressed', String(active));
    expand.title = active ? expand.dataset.close : fullLabel;
    expand.setAttribute('aria-label', expand.title);
    window.scrollTo(0, 0);
    requestDraw();
  }

  function bindCanvas() {
    canvas.addEventListener('pointerdown', e => {
      if (e.button !== 0 || points.size >= 2) return;
      canvas.setPointerCapture(e.pointerId);
      points.set(e.pointerId, [e.clientX, e.clientY]);
    });
    const forget = e => points.delete(e.pointerId);
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(event, forget);
    }
    canvas.addEventListener('pointermove', e => {
      const from = points.get(e.pointerId);
      if (!from) return;
      const x = e.clientX, y = e.clientY;
      if (points.size === 1) {
        const rate = 4.5 / Math.min(canvas.clientWidth, canvas.clientHeight);
        orbit((x - from[0]) * rate, (y - from[1]) * rate * 0.65, true);
      } else {
        const other = Array.from(points.values()).find(p => p !== from);
        const before = Math.hypot(from[0] - other[0], from[1] - other[1]);
        const after = Math.hypot(x - other[0], y - other[1]);
        if (before > 5 && after > 5) updateZoom(after / before, true);
      }
      points.set(e.pointerId, [x, y]);
    });
    canvas.addEventListener('wheel', e => {
      if (e.ctrlKey || e.metaKey) return;
      const delta = e.deltaY * (e.deltaMode === 1 ? 18 : 1);
      const old = state.zoom;
      updateZoom(Math.exp(clamp(-delta * 0.0017, -0.5, 0.5)), true);
      if (state.zoom !== old) e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('keydown', e => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      switch (e.key) {
        case 'ArrowLeft': orbit(-0.15, 0); break;
        case 'ArrowRight': orbit(0.15, 0); break;
        case 'ArrowUp': orbit(0, 0.12); break;
        case 'ArrowDown': orbit(0, -0.12); break;
        case '+': case '=': updateZoom(1.2); break;
        case '-': updateZoom(1/1.2); break;
        case 'Home': reset(); break;
        default: return;
      }
      e.preventDefault();
    });
  }

  function useSoftware() {
    const replacement = canvas.cloneNode(false);
    canvas.replaceWith(replacement);
    canvas = replacement;
    gl = null;
    mesh = sculpt(data, true);
    geometry = null;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas unavailable');
    paint = software(context, mesh);
  }

  function start() {
    try {
      gl = canvas.getContext('webgl2', { alpha: true, antialias: true, depth: true });
      if (gl) {
        mesh = sculpt(data);
        paint = renderer(gl, mesh, sculpt(data, true));
        canvas.addEventListener('webglcontextlost', e => {
          e.preventDefault();
          points.clear();
          useSoftware();
          bindCanvas();
          requestDraw();
        }, { once: true });
      }
    } catch (error) {
      gl = null;
    }
    if (!gl) useSoftware();
    bindCanvas();
    document.body.classList.add('ready');
    byId('still').hidden = true;
    canvas.hidden = false;
    selectTime(state.days);
    reset();
    if ('ResizeObserver' in window) {
      new ResizeObserver(() => requestDraw()).observe(canvas.parentElement);
    } else {
      window.addEventListener('resize', () => requestDraw());
    }
  }

  for (const button of modes) {
    button.addEventListener('click', () => {
      state.mode = button.dataset.mode;
      modes.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
      canvas.setAttribute('aria-label', byId('name').textContent + ' · ' + labels[state.mode]);
      geometry = null;
      reset();
    });
  }
  byId('closer').addEventListener('click', () => updateZoom(1.25));
  byId('further').addEventListener('click', () => updateZoom(0.8));
  byId('turn').addEventListener('click', () => orbit(Math.PI / 6, 0));
  byId('reset').addEventListener('click', reset);
  expand.addEventListener('click', () => large(!document.body.classList.contains('expanded')));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.body.classList.contains('expanded') && !e.defaultPrevented) large(false);
  });
  play.addEventListener('click', () => setPlaying(!playing));
  range.addEventListener('input', () => seek(Number(range.value), true));
  byId('prev').addEventListener('click', () => seek(Math.ceil(state.day) - 1));
  byId('next').addEventListener('click', () => seek(Math.ceil(state.day) + 1));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) setPlaying(false);
  });
  try {
    start();
  } catch (error) {
    document.body.classList.remove('ready');
    canvas.hidden = true;
    byId('still').hidden = false;
    byId('unavailable').hidden = false;
  }
}
exhibit();

})();
