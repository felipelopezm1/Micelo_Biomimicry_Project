/**
 * v1 · the background: a slow mesh gradient of the brand's nature tones
 * (moss, water, pollen, spore on paper), drawn by our own fragment shader on
 * one full-screen triangle (raw WebGL, no library).
 *
 * - Five soft colour spots drift on slow paths over the paper colour; the
 *   plane they sit on is warped by two octaves of noise, so the edges look
 *   grown rather than drawn.
 * - The field leans toward the pointer and the nearest spot is dragged
 *   after it with heavy easing.
 * - Scrolling sways the spots and blends the palette from the page's first
 *   set of colours to its second; each page has its own two sets, and a page
 *   starts from the colours the previous page ended on.
 * - Rendered at half resolution (it is blurry by nature) and at about thirty
 *   frames a second; paused when the tab is hidden; one still frame under
 *   reduced motion, with Save-Data, or when the reader pauses it.
 * - Without WebGL the CSS gradient under the canvas (styles/base.css) stays.
 *
 * Every colour is read from the brand tokens at run time, so the shader has
 * no colour of its own and follows the light and dark themes.
 */
import { prefersReducedMotion, onReducedMotionChange, hasWebGL, whenVisible } from '../shared/motion.js';
import { onThemeChange, getTheme } from '../shared/theme.js';
import { PAGES } from './site.js';

const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uPointer;
uniform float uLean;
uniform vec3 uBase;
uniform vec3 uC[5];
uniform vec2 uP[5];
uniform float uR[5];

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){ return noise(p) * 0.65 + noise(p * 2.03 + 7.1) * 0.35; }

void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float asp = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * asp, uv.y);
  float t = uTime;

  // organic distortion: the plane itself is warped by slow noise
  vec2 w = vec2(fbm(p * 1.15 + vec2(0.0, t * 0.021)), fbm(p * 1.15 + vec2(4.7, -t * 0.017))) - 0.5;
  vec2 q = p + w * 0.46;

  // a slight swirl around the middle
  vec2 mid = vec2(asp * 0.5, 0.5);
  vec2 c = q - mid;
  float a = 0.14 * sin(t * 0.05) * exp(-dot(c, c) * 1.2);
  q = mid + mat2(cos(a), -sin(a), sin(a), cos(a)) * c;

  // lean toward the pointer
  vec2 m = vec2(uPointer.x * asp, uPointer.y);
  vec2 d = q - m;
  q -= d * 0.24 * uLean * exp(-dot(d, d) * 4.0);

  vec3 col = vec3(0.0);
  float sum = 0.0;
  for (int i = 0; i < 5; i++) {
    vec2 e = q - uP[i];
    float g = exp(-dot(e, e) / (uR[i] * uR[i]));
    col += uC[i] * g;
    sum += g;
  }
  vec3 tint = col / max(sum, 0.0001);
  float cover = 1.0 - exp(-sum * 1.5);
  vec3 outc = mix(uBase, tint, cover * 0.96);
  outc += (hash(gl_FragCoord.xy + 0.37) - 0.5) / 200.0; // dither: no banding in the soft ramps
  gl_FragColor = vec4(outc, 1.0);
}`;

/* the spots: where each lives (0..1, y up), how big, how it drifts and how it answers the scroll */
const SPOTS = [
  { x: 0.1, y: 0.86, r: 0.46, ox: 0.1, oy: 0.07, s: 0.061, ph: 0.3, sx: 0.5, sy: 0.9, sp: 1.1 },
  { x: 0.92, y: 0.72, r: 0.4, ox: 0.08, oy: 0.11, s: 0.047, ph: 2.1, sx: 0.7, sy: 0.6, sp: 2.4 },
  { x: 0.78, y: 0.14, r: 0.48, ox: 0.12, oy: 0.08, s: 0.053, ph: 4.0, sx: 0.4, sy: 0.8, sp: 0.2 },
  { x: 0.16, y: 0.18, r: 0.38, ox: 0.09, oy: 0.1, s: 0.07, ph: 5.2, sx: 0.6, sy: 0.7, sp: 3.6 },
  { x: 0.52, y: 0.52, r: 0.3, ox: 0.16, oy: 0.12, s: 0.039, ph: 1.4, sx: 0.9, sy: 0.5, sp: 5.0 },
];

const STORE = 'ri3:v1:bg';
const PAUSE = 'ri3:v1:bg-paused';

const hexToRgb = (hex) => {
  const m = String(hex).trim().replace('#', '');
  const full = m.length === 3 ? [...m].map((ch) => ch + ch).join('') : m;
  const n = parseInt(full, 16);
  return Number.isNaN(n) ? [1, 1, 1] : [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** The spot colours of the current theme, from the tokens. */
function readPalette() {
  const css = getComputedStyle(document.documentElement);
  const token = (name) => hexToRgb(css.getPropertyValue(name));
  const dark = getTheme() === 'dark';
  const k = dark ? 0.2 : 0.36; // how far each wash is pushed toward its accent
  const tone = (name) => mix(token(`--wash-${name}`), token(`--accent-${name}`), k);
  return {
    base: token('--bg'),
    moss: tone('moss'),
    teal: tone('teal'),
    pollen: tone('pollen'),
    spore: tone('spore'),
  };
}

export function isBackgroundPaused() {
  try {
    return window.localStorage.getItem(PAUSE) === '1';
  } catch {
    return false;
  }
}

/**
 * @param {string} page a key of PAGES
 * @returns {{ setPaused: (paused: boolean) => void, paused: () => boolean }}
 */
export function initBackground(page) {
  const holder = document.querySelector('.bg');
  const canvas = holder?.querySelector('canvas');
  const api = { setPaused() {}, paused: isBackgroundPaused };
  if (!holder || !canvas || !hasWebGL()) return api;

  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power', preserveDrawingBuffer: false });
  if (!gl) return api;

  const compile = (type, src) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'shader');
    return shader;
  };
  let program;
  try {
    program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('link');
  } catch (error) {
    console.warn('[v1] background shader not available, keeping the CSS gradient.', error);
    return api;
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  for (const name of ['uRes', 'uTime', 'uPointer', 'uLean', 'uBase', 'uC', 'uP', 'uR']) U[name] = gl.getUniformLocation(program, name);

  const conf = PAGES[page] || PAGES.home;
  let pal = readPalette();
  const target = () => {
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const k = Math.min(1, Math.max(0, window.scrollY / max));
    return conf.tint.map((name, i) => mix(pal[name], pal[conf.tintEnd[i]], k));
  };

  // start from where the previous page left off, so a page change is one continuous drift
  let time = 14;
  let shown = target();
  let base = pal.base;
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(STORE) || 'null');
    if (saved && Date.now() - saved.at < 6000 && saved.theme === getTheme()) {
      time = saved.time;
      shown = saved.colors;
    }
  } catch {
    /* a fresh start */
  }

  const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, lean: 0, tlean: 0 };
  const pulls = SPOTS.map(() => ({ x: 0, y: 0 }));
  const flatC = new Float32Array(15);
  const flatP = new Float32Array(10);
  const flatR = new Float32Array(5);
  let width = 0;
  let height = 0;

  function resize() {
    const scale = 0.5; // half the CSS pixels: the field is blurry by nature, and this caps the pixel ratio below 1
    const w = Math.max(2, Math.round(window.innerWidth * scale));
    const h = Math.max(2, Math.round(window.innerHeight * scale));
    if (w === width && h === height) return;
    width = w;
    height = h;
    canvas.width = w;
    canvas.height = h;
    gl.viewport(0, 0, w, h);
  }

  function draw(dt, still) {
    resize();
    const asp = width / height;
    const narrow = asp < 0.8;
    const goal = target();
    const ease = still ? 1 : 1 - Math.exp(-dt * 2.2);
    for (let i = 0; i < 5; i += 1) shown[i] = mix(shown[i], goal[i], ease);
    base = mix(base, pal.base, still ? 1 : 1 - Math.exp(-dt * 6));

    const pe = still ? 1 : 1 - Math.pow(0.96, dt * 60);
    pointer.x += (pointer.tx - pointer.x) * pe;
    pointer.y += (pointer.ty - pointer.y) * pe;
    pointer.lean += (pointer.tlean - pointer.lean) * pe;

    const s = window.scrollY / Math.max(1, window.innerHeight);
    let nearest = -1;
    let best = Infinity;
    const pos = SPOTS.map((spot, i) => {
      const x = spot.x + spot.ox * Math.cos(time * spot.s + spot.ph) + 0.1 * Math.sin(s * spot.sx + spot.sp);
      const y = spot.y + spot.oy * Math.sin(time * spot.s * 1.3 + spot.ph) + 0.2 * Math.sin(s * spot.sy + spot.sp * 1.7);
      const dx = (pointer.tx - x) * asp;
      const dy = pointer.ty - y;
      const dist = dx * dx + dy * dy;
      if (dist < best) {
        best = dist;
        nearest = i;
      }
      return [x, y];
    });
    const drag = still ? 0 : 1 - Math.pow(0.97, dt * 60);
    for (let i = 0; i < 5; i += 1) {
      const want = i === nearest && pointer.tlean > 0 ? [(pointer.tx - pos[i][0]) * 0.38, (pointer.ty - pos[i][1]) * 0.38] : [0, 0];
      pulls[i].x += (want[0] - pulls[i].x) * drag;
      pulls[i].y += (want[1] - pulls[i].y) * drag;
      flatP[i * 2] = (pos[i][0] + pulls[i].x) * asp;
      flatP[i * 2 + 1] = pos[i][1] + pulls[i].y;
      flatR[i] = SPOTS[i].r * (narrow ? 0.72 : Math.min(1.25, 0.7 + asp * 0.25));
      flatC.set(shown[i], i * 3);
    }
    gl.uniform2f(U.uRes, width, height);
    gl.uniform1f(U.uTime, time);
    gl.uniform2f(U.uPointer, pointer.x, pointer.y);
    gl.uniform1f(U.uLean, still ? 0 : pointer.lean);
    gl.uniform3fv(U.uBase, base);
    gl.uniform3fv(U.uC, flatC);
    gl.uniform2fv(U.uP, flatP);
    gl.uniform1fv(U.uR, flatR);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    holder.classList.add('is-live');
  }

  /* the loop: about thirty frames a second, only while the tab is in front */
  let raf = 0;
  let last = 0;
  let acc = 0;
  let running = false;
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.033;
    last = now;
    acc += dt;
    if (acc < 1 / 32) return;
    time += acc;
    draw(acc, false);
    acc = 0;
  };
  const start = () => {
    if (running || still()) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(tick);
  };
  const stop = () => {
    running = false;
    cancelAnimationFrame(raf);
  };
  const saveData = Boolean(navigator.connection && navigator.connection.saveData);
  let paused = isBackgroundPaused();
  const still = () => paused || saveData || prefersReducedMotion();
  const stillFrame = () => {
    shown = target();
    draw(0, true);
  };

  let visible = false;
  whenVisible(
    canvas,
    () => {
      visible = true;
      if (still()) stillFrame();
      else start();
    },
    () => {
      visible = false;
      stop();
    },
    { rootMargin: '0px' },
  );
  const refresh = () => {
    stop();
    if (still()) stillFrame();
    else if (visible) start();
  };
  onReducedMotionChange(refresh);
  onThemeChange(() => {
    pal = readPalette();
    if (still()) stillFrame();
  });
  window.addEventListener('resize', () => {
    if (still()) stillFrame();
  });

  window.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType === 'touch') return;
      pointer.tx = event.clientX / window.innerWidth;
      pointer.ty = 1 - event.clientY / window.innerHeight;
      pointer.tlean = 1;
    },
    { passive: true },
  );
  document.documentElement.addEventListener('pointerleave', () => {
    pointer.tlean = 0;
  });

  window.addEventListener('pagehide', () => {
    try {
      window.sessionStorage.setItem(STORE, JSON.stringify({ at: Date.now(), time, colors: shown, theme: getTheme() }));
    } catch {
      /* nothing to carry over */
    }
  });
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    stop();
    holder.classList.remove('is-live'); // the CSS gradient shows again
  });

  api.setPaused = (value) => {
    paused = Boolean(value);
    try {
      if (paused) window.localStorage.setItem(PAUSE, '1');
      else window.localStorage.removeItem(PAUSE);
    } catch {
      /* applies to this page only */
    }
    refresh();
  };
  api.paused = () => paused;
  return api;
}
