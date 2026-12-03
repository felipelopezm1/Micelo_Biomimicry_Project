/**
 * v3 · Bosque: the scene. A renderer on the page's fixed canvas, a camera
 * that follows the scroll (main.js hands over the path position u), and the
 * loop. The loop runs only while there is something to see: it stops when
 * the tab is hidden, when the canvas is off screen, when a panel covers it
 * and in reading mode. With reduced motion (or ?quieto) nothing moves by
 * itself: a frame is drawn only when the reader scrolls.
 */
import * as THREE from 'three';
import { cappedDPR } from '../../shared/motion.js';
import { clamp, smooth } from '../util.js';
import { hourAt, blankHour, UNDER } from './hours.js';
import { poseAt, groundH } from './track.js';
import { buildWorld } from './world.js';

/** Pixel ratio cap and antialiasing for each quality. */
const TIERS = {
  high: { dpr: 1.75, aa: true },
  medium: { dpr: 1.5, aa: false },
  low: { dpr: 1, aa: false },
};
const ORDER = ['high', 'medium', 'low'];

function guessTier() {
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches;
  const memory = navigator.deviceMemory || 8;
  const cores = navigator.hardwareConcurrency || 8;
  if (memory <= 2 || cores <= 2) return 'low';
  if (small || coarse || memory <= 4 || cores <= 4) return 'medium';
  return 'high';
}

/**
 * @param {object} o
 * @param {HTMLCanvasElement} o.canvas
 * @param {object} o.data counts and ids from the content (see main.js sceneData)
 * @param {() => number} o.getU the path position, 0..9
 * @param {string|null} [o.quality] 'high' | 'medium' | 'low' to fix it; otherwise it adapts
 * @param {boolean} [o.still] never animate by itself
 * @param {boolean} [o.reducedMotion]
 * @param {(stats: object) => void} [o.onStats]
 * @param {(tier: string, auto: boolean) => void} [o.onQuality]
 * @param {() => void} [o.onSlow] still slow at the lowest quality
 * @param {() => void} [o.onLost] the WebGL context was lost and did not come back
 */
export async function createScene({ canvas, data, getU, quality = null, still = false, reducedMotion = false, onStats, onQuality, onSlow, onLost }) {
  const fixed = TIERS[quality] ? quality : null;
  let tier = fixed || guessTier();

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: TIERS[tier].aa,
    alpha: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x0d1512, 1);
  const shaderErrors = [];
  renderer.debug.onShaderError = (gl, program, vs, fs) => {
    shaderErrors.push([gl.getProgramInfoLog(program), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs)].filter(Boolean).join(' | '));
  };

  const camera = new THREE.PerspectiveCamera(50, 1, 0.15, 460);
  const world = buildWorld(data, { antialias: TIERS[tier].aa });
  world.setQuality(tier);

  /* ------------------------------------------------------------- the size */

  let width = 0;
  let height = 0;
  let resizeDue = true;
  function resize() {
    resizeDue = false;
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    if (!w || !h) return;
    const ratio = cappedDPR(TIERS[tier].dpr);
    if (w === width && h === height && ratio === renderer.getPixelRatio()) return;
    width = w;
    height = h;
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // a tall screen sees less to the sides: open the lens
    camera.fov = camera.aspect < 0.8 ? 66 : camera.aspect < 1.25 ? 58 : 50;
    camera.updateProjectionMatrix();
    world.uPx.value = (h * ratio) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    dirty = true;
  }
  const askResize = () => {
    resizeDue = true;
    dirty = true;
    wake();
  };
  window.addEventListener('resize', askResize);
  window.addEventListener('orientationchange', askResize);
  const sizeWatch = 'ResizeObserver' in window ? new ResizeObserver(askResize) : null;
  sizeWatch?.observe(canvas);

  /* ------------------------------------------------------------ the camera */

  const P = [0, 0, 0];
  const L = [0, 0, 0];
  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const goalLook = new THREE.Vector3();
  const right = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0);
  const hour = blankHour();
  let first = true;
  let lastU = -1;
  let time = 20;
  let frozen = Boolean(still || reducedMotion);
  let dirty = true;
  let under = 0;

  function draw(dt) {
    if (resizeDue) resize();
    const u = clamp(getU(), 0, 9);
    const walking = poseAt(u, P, L);
    goal.set(P[0], P[1], P[2]);
    goalLook.set(L[0], L[1], L[2]);
    // on a wide screen the text sits to one side: frame the clearing on the other
    const wide = smooth(1.0, 1.6, camera.aspect);
    if (wide > 0) {
      right.subVectors(goalLook, goal);
      const dist = Math.min(30, right.length());
      right.cross(UP).normalize();
      goalLook.addScaledVector(right, -Math.cos(Math.PI * u) * wide * dist * 0.17);
    }
    // on a tall screen the text takes the lower half: look a little lower, so the clearing sits in the upper one
    const tall = smooth(1.0, 0.62, camera.aspect);
    if (tall > 0) {
      right.subVectors(goalLook, goal);
      const dist = Math.min(30, right.length());
      // and at the lookout, turn towards the seed head
      const atDawn = clamp(1 - u * 2.5);
      goalLook.y -= tall * dist * (0.17 + atDawn * 0.06) * (1 - walking * 0.6);
      if (atDawn > 0) goalLook.addScaledVector(right.cross(UP).normalize(), atDawn * tall * dist * 0.16);
    }
    const jump = Math.abs(u - lastU) > 1.2;
    if (first || frozen || jump) {
      camPos.copy(goal);
      camLook.copy(goalLook);
    } else {
      const k = 1 - Math.exp(-dt * 3.4);
      camPos.lerp(goal, k);
      camLook.lerp(goalLook, k);
    }
    first = false;
    lastU = u;
    camera.position.copy(camPos);
    if (!frozen) {
      camera.position.x += Math.sin(time * 0.37) * 0.05;
      camera.position.y += Math.sin(time * 0.5) * 0.035;
    }
    const depth = camera.position.y - groundH(camera.position.x, camera.position.z);
    if (depth > 0.6) camera.position.y += Math.sin(u * 60) * 0.03 * walking;
    camera.lookAt(camLook);

    // the light of the hour; below the soil, the dark
    under = smooth(0.7, -0.7, depth);
    hourAt(u, hour);
    if (under > 0) {
      for (const k of ['sun', 'sky', 'gnd', 'fog']) for (let j = 0; j < 3; j += 1) hour[k][j] += (UNDER[k][j] - hour[k][j]) * under;
      hour.fogDen += (UNDER.fogDen - hour.fogDen) * under;
      hour.scatter *= 1 - under;
    }
    // going through the ground: the soil closes over the view for a moment
    const crossing = 1 - clamp(Math.abs(depth) / 1.4);
    if (crossing > 0) {
      const k = Math.sqrt(crossing);
      for (let j = 0; j < 3; j += 1) hour.fog[j] += (UNDER.soil[j] - hour.fog[j]) * k;
      hour.scatter *= 1 - k;
      hour.fogDen += crossing * crossing * 1.6;
    }

    world.update(hour, u, time, under, camera);
    renderer.render(world.scene, camera);
    placeHotspots(u);
  }

  /* ---------------------------------------------------------- DOM twins */

  let hotspots = [];
  const proj = new THREE.Vector3();
  const taken = [];
  function placeHotspots(u) {
    taken.length = 0;
    for (const h of hotspots) {
      let show = Math.abs(u - h.ch) < 0.36 && (h.ch === 3 ? under > 0.6 : under < 0.4);
      if (show) {
        proj.copy(h.p).project(camera);
        show = proj.z < 1 && Math.abs(proj.x) < 0.93 && proj.y > -0.82 && proj.y < 0.78;
      }
      if (!show) {
        if (h.shown) {
          h.el.hidden = true;
          h.shown = false;
        }
        continue;
      }
      const x = Math.round((proj.x * 0.5 + 0.5) * width * 2) / 2;
      const y = Math.round((-proj.y * 0.5 + 0.5) * height * 2) / 2;
      if (!h.shown) {
        h.el.hidden = false;
        h.shown = true;
        // the label's width, read once: it opens to the side that has room for it
        if (!h.lw && h.label) h.lw = h.label.offsetWidth + 26;
      }
      const flip = x + h.lw > width - 6 && x > width - x;
      if (x !== h.x || y !== h.y) {
        h.el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        h.x = x;
        h.y = y;
      }
      if (flip !== h.flip) {
        h.flip = flip;
        h.el.classList.toggle('is-flipped', flip);
      }
      // labels that are always shown give way to one another: first come, first read
      if (h.named) {
        const x0 = flip ? x - h.lw : x;
        let crowded = false;
        for (let i = 0; i < taken.length; i += 3) {
          if (Math.abs(taken[i + 2] - y) < 36 && x0 < taken[i + 1] && x0 + h.lw > taken[i]) crowded = true;
        }
        if (!crowded) taken.push(x0, x0 + h.lw, y);
        if (crowded !== h.crowded) {
          h.crowded = crowded;
          h.el.classList.toggle('is-crowded', crowded);
        }
      }
    }
  }

  /* ----------------------------------------------------------- the loop */

  let alive = true;
  let paused = false;
  let hidden = document.hidden;
  let offscreen = false;
  let raf = 0;
  let last = 0;
  let frames = 0;
  let acc = 0;
  let slowRuns = 0;
  let warm = 0;
  let toldSlow = false;

  function setTier(next, auto) {
    if (next === tier) return;
    tier = next;
    world.setQuality(tier);
    resizeDue = true;
    onQuality?.(tier, auto);
  }

  function measure(ms) {
    frames += 1;
    acc += ms;
    // a window is forty frames or a second and a half, whichever comes first
    if (frames < 40 && acc < 1500) return;
    const avg = acc / frames;
    onStats?.({
      fps: Math.round(1000 / avg),
      frameMs: Math.round(avg * 10) / 10,
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      quality: tier,
    });
    frames = 0;
    acc = 0;
    warm += 1;
    if (fixed || frozen || warm < 2) return; // the first window includes compiling shaders
    slowRuns = avg > 40 ? slowRuns + 1 : 0;
    if (slowRuns < 2) return;
    slowRuns = 0;
    const i = ORDER.indexOf(tier);
    if (i < ORDER.length - 1) setTier(ORDER[i + 1], true);
    else if (!toldSlow && avg > 55) {
      toldSlow = true;
      onSlow?.();
    }
  }

  function frame(now) {
    raf = 0;
    if (!running()) return;
    const ms = last ? now - last : 16.7;
    last = now;
    const dt = Math.min(0.1, ms / 1000);
    if (!frozen) time += dt;
    if (!frozen || dirty || getU() !== lastU) {
      dirty = false;
      draw(dt);
      measure(Math.min(ms, 1000));
    }
    raf = requestAnimationFrame(frame);
  }
  const running = () => alive && !paused && !hidden && !offscreen;
  function wake() {
    if (raf || !running()) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }
  function sleep() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }
  const sync = () => (running() ? wake() : sleep());

  const seen =
    'IntersectionObserver' in window
      ? new IntersectionObserver((entries) => {
          offscreen = !entries[entries.length - 1].isIntersecting;
          sync();
        })
      : null;
  seen?.observe(canvas);

  /* ----------------------------------------------- a lost WebGL context */

  let lostTimer = 0;
  const onContextLost = (event) => {
    event.preventDefault();
    alive = false;
    sleep();
    window.clearTimeout(lostTimer);
    // give the browser a moment to hand the context back before giving up on the scene
    lostTimer = window.setTimeout(() => {
      if (!alive) onLost?.();
    }, 2500);
  };
  const onContextRestored = () => {
    window.clearTimeout(lostTimer);
    alive = true;
    first = true;
    dirty = true;
    resizeDue = true;
    width = 0;
    sync();
  };
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  /* ---------------------------------------------- the pointer, for the spores */

  const ray = new THREE.Vector3();
  const pointer = new THREE.Vector3(0, -99, 0);
  const onPointer = (event) => {
    if (under < 0.5 || !width) return;
    ray.set((event.clientX / width) * 2 - 1, -(event.clientY / height) * 2 + 1, 0.5).unproject(camera).sub(camera.position);
    const t = (-3.6 - camera.position.y) / (ray.y || 1e-6);
    if (t > 0 && t < 60) pointer.copy(camera.position).addScaledVector(ray, t);
    else pointer.set(0, -99, 0);
    world.setPointer(pointer);
  };
  window.addEventListener('pointermove', onPointer, { passive: true });

  /* ----------------------------------------------------- the first frame */

  resize();
  draw(0);
  if (shaderErrors.length) {
    const message = `shader: ${shaderErrors[0].slice(0, 600)}`;
    dispose();
    throw new Error(message);
  }
  if (renderer.getContext().isContextLost()) {
    dispose();
    throw new Error('the WebGL context was lost while the scene was being made');
  }
  onQuality?.(tier, false);
  onStats?.({ drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles, quality: tier });
  sync();

  function dispose() {
    alive = false;
    sleep();
    window.clearTimeout(lostTimer);
    window.removeEventListener('resize', askResize);
    window.removeEventListener('orientationchange', askResize);
    window.removeEventListener('pointermove', onPointer);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    canvas.removeEventListener('webglcontextrestored', onContextRestored);
    sizeWatch?.disconnect();
    seen?.disconnect();
    for (const h of hotspots) h.el.hidden = true;
    hotspots = [];
    world.dispose();
    renderer.dispose();
  }

  return {
    /** The links and labels that follow things in the scene: elements with data-key. */
    setHotspots(elements) {
      hotspots = [];
      for (const el of elements) {
        const a = world.anchors.get(el.dataset.key);
        el.hidden = true;
        if (a) {
          el.classList.remove('is-flipped', 'is-crowded');
          hotspots.push({ el, p: a.p, ch: a.ch, shown: false, x: -1, y: -1, named: el.classList.contains('hotspot--named'), label: el.querySelector('.hotspot__label'), lw: 0, flip: false, crowded: false });
        }
      }
      dirty = true;
    },
    highlight(key, on) {
      world.highlight(key, on);
      dirty = true;
    },
    setPaused(value) {
      paused = Boolean(value);
      if (!paused) dirty = true;
      sync();
    },
    setHidden(value) {
      hidden = Boolean(value);
      sync();
    },
    setReducedMotion(value) {
      frozen = Boolean(still || value);
      dirty = true;
    },
    /** false after a lost context that has not come back */
    alive: () => alive,
    running,
    tier: () => tier,
    /** for tests: lose and restore the WebGL context */
    debug: {
      lose: () => renderer.forceContextLoss(),
      restore: () => renderer.forceContextRestore(),
      info: () => ({
        ...renderer.info.render,
        programs: renderer.info.programs?.length,
        pixelRatio: renderer.getPixelRatio(),
        size: [width, height],
        buffer: [renderer.domElement.width, renderer.domElement.height],
        fov: camera.fov,
        aspect: camera.aspect,
        camera: camera.position.toArray().map((v) => Math.round(v * 100) / 100),
      }),
      state: () => ({ running: running(), looping: Boolean(raf), alive, paused, hidden, offscreen, frozen, tier, under: Math.round(under * 100) / 100, time }),
    },
    dispose,
  };
}
