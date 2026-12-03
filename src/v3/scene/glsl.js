/**
 * v3 · Bosque: the shaders. Everything in the forest is drawn by a handful
 * of small custom materials that share one block of uniforms (the hour's
 * light and fog), so the whole world changes colour together and no light
 * loop, shadow map or post-processing pass is ever paid for.
 *
 * Colours are worked in display space (the brand's hex values as they are).
 */

export const COMMON = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uSunCol;
uniform vec3 uSkyCol;
uniform vec3 uGndCol;
uniform vec3 uFogCol;
uniform float uFogDen;
uniform float uScatter;
uniform float uGlow;
uniform float uUnder;

vec3 ri3Light(vec3 albedo, vec3 n, float shadow) {
  float lit = clamp(dot(n, uSunDir) * 0.6 + 0.4, 0.0, 1.0);
  lit *= lit;
  vec3 amb = mix(uGndCol, uSkyCol, n.y * 0.5 + 0.5);
  return albedo * (amb + uSunCol * lit * shadow);
}
float ri3FogAmount(vec3 wpos) {
  float d = distance(wpos, cameraPosition) * uFogDen;
  return 1.0 - exp(-d * d);
}
vec3 ri3FogColor(vec3 wpos) {
  vec3 v = normalize(wpos - cameraPosition);
  float s = pow(max(dot(v, uSunDir), 0.0), 5.0);
  return uFogCol + uSunCol * s * uScatter;
}
vec3 ri3Fog(vec3 col, vec3 wpos) {
  return mix(col, ri3FogColor(wpos), ri3FogAmount(wpos));
}
`;

export const NOISE = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
}
`;

export const WIND = /* glsl */ `
vec3 ri3Wind(vec3 wp, float w) {
  float a = sin(uTime * 0.8 + wp.x * 0.21 + wp.z * 0.17) + sin(uTime * 1.7 + wp.z * 0.41) * 0.4;
  return vec3(a * 0.16, 0.0, a * 0.1 + cos(uTime * 0.6 + wp.x * 0.3) * 0.06) * w;
}
`;

/* ------------------------------------------------ solid, vertex-coloured things
 * trees, the ceiba, roots, stones, fungi, totems, logs...
 * attributes: position, color, aP (x sway, y leaf, z emissive), optional aId
 * instanced: instanceMatrix, optional aTint, aHi
 */
export const SOLID_VERT = /* glsl */ `
${COMMON}
${WIND}
attribute vec3 aP;
#ifdef USE_TINT
attribute vec3 aTint;
#endif
#ifdef USE_IHI
attribute float aHi;
#endif
#ifdef USE_ID
attribute float aId;
uniform float uHiId;
#endif
varying vec3 vWorld;
varying vec3 vColor;
varying vec3 vP;
varying float vHi;
void main() {
  vec4 wp = vec4(position, 1.0);
  #ifdef USE_INSTANCING
  wp = instanceMatrix * wp;
  #endif
  wp = modelMatrix * wp;
  wp.xyz += ri3Wind(wp.xyz, aP.x);
  vWorld = wp.xyz;
  vColor = color;
  #ifdef USE_TINT
  vColor *= aTint;
  #endif
  vP = aP;
  vHi = 0.0;
  #ifdef USE_IHI
  vHi = aHi;
  #endif
  #ifdef USE_ID
  vHi = 1.0 - step(0.5, abs(aId - uHiId));
  #endif
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const SOLID_FRAG = /* glsl */ `
${COMMON}
uniform vec3 uLeafTint;
uniform vec3 uHiCol;
uniform float uEmitDay;
varying vec3 vWorld;
varying vec3 vColor;
varying vec3 vP;
varying float vHi;
void main() {
  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  vec3 albedo = vColor * mix(vec3(1.0), uLeafTint, vP.y);
  vec3 col = ri3Light(albedo, n, 1.0);
  vec3 v = normalize(vWorld - cameraPosition);
  // light coming through leaves when looking towards the sun
  col += albedo * uSunCol * pow(max(dot(v, uSunDir), 0.0), 3.0) * vP.y * 0.55;
  // things that glow: at night, underground, or always (uEmitDay)
  float emit = vP.z * max(uEmitDay, max(uGlow, uUnder));
  col = mix(col, vColor * 1.25, clamp(emit, 0.0, 1.0));
  col += uHiCol * vHi * (0.4 + 0.2 * sin(uTime * 4.0));
  col = ri3Fog(col, vWorld);
  gl_FragColor = vec4(col, 1.0);
}
`;

/* ------------------------------------------------------------ painted cut-outs
 * a quad per instance, turned to the camera about the vertical axis.
 * the atlas keeps shade in R, a mask in G (leaf / flower), alpha in A.
 */
export const CARD_VERT = /* glsl */ `
${COMMON}
${WIND}
attribute vec4 aCard; // x atlas cell, y tint seed, z sway, w flip
uniform float uCells;
varying vec2 vUv;
varying vec3 vWorld;
varying float vSeed;
void main() {
  vec3 base = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float w = length(instanceMatrix[0].xyz);
  float h = length(instanceMatrix[1].xyz);
  vec2 toCam = normalize(cameraPosition.xz - base.xz + vec2(0.0001));
  vec3 right = vec3(toCam.y, 0.0, -toCam.x);
  vec3 wp = base + right * position.x * w + vec3(0.0, position.y * h, 0.0);
  wp += ri3Wind(wp, aCard.z * position.y * position.y);
  vWorld = wp;
  float u = uv.x;
  if (aCard.w > 0.5) u = 1.0 - u;
  vUv = vec2((aCard.x + u) / uCells, uv.y);
  vSeed = aCard.y;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;

export const CARD_FRAG = /* glsl */ `
${COMMON}
uniform sampler2D uMap;
uniform vec3 uTrunk;
uniform vec3 uLeafA;
uniform vec3 uLeafB;
uniform vec3 uLeafTint;
uniform vec3 uAccent[4];
uniform float uFlower;
varying vec2 vUv;
varying vec3 vWorld;
varying float vSeed;
void main() {
  vec4 t = texture2D(uMap, vUv);
  #ifdef A2C
  float a = (t.a - 0.5) / max(fwidth(t.a), 0.0001) + 0.5;
  if (a < 0.02) discard;
  #else
  if (t.a < 0.5) discard;
  float a = 1.0;
  #endif
  vec3 leaf = mix(uLeafA, uLeafB, fract(vSeed * 7.31)) * uLeafTint;
  vec3 base = mix(uTrunk, leaf, t.g);
  // B marks petals and caps: a brand accent per plant
  int k = int(floor(fract(vSeed * 3.17) * 4.0));
  vec3 accent = k == 0 ? uAccent[0] : k == 1 ? uAccent[1] : k == 2 ? uAccent[2] : uAccent[3];
  base = mix(base, accent, t.b * uFlower);
  vec3 lit = uGndCol * 0.5 + uSkyCol * (0.45 + 0.4 * t.r) + uSunCol * (0.1 + 0.62 * t.r * t.r);
  vec3 col = base * lit;
  vec3 v = normalize(vWorld - cameraPosition);
  col += base * uSunCol * pow(max(dot(v, uSunDir), 0.0), 3.0) * t.g * 0.5;
  col += accent * t.b * uFlower * uGlow * 0.9;
  col = ri3Fog(col, vWorld);
  gl_FragColor = vec4(col, a);
}
`;

/* --------------------------------------------------------------------- ground */
export const GROUND_VERT = /* glsl */ `
varying vec3 vWorld;
varying vec3 vColor;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vColor = color;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const GROUND_FRAG = /* glsl */ `
${COMMON}
${NOISE}
uniform float uDapple;
uniform vec3 uVeinCol;
uniform vec3 uVeinCol2;
uniform vec3 uSoil;
varying vec3 vWorld;
varying vec3 vColor;
void main() {
  vec2 p = vWorld.xz;
  float n1 = vnoise(p * 0.9);
  float n2 = vnoise(p * 3.7 + 13.0);
  // the glowing veins: only worked out where they show (at night, and from below)
  vec3 veins = vec3(0.0);
  if (uGlow > 0.004 || !gl_FrontFacing) {
    float v1 = abs(vnoise(p * 0.21 + 3.0) - 0.5);
    float v2 = abs(vnoise(p * 0.47 + 11.0) - 0.5);
    float vein = smoothstep(0.03, 0.0, v1) + smoothstep(0.018, 0.0, v2) * 0.7;
    float pulse = 0.55 + 0.45 * sin(vnoise(p * 0.07) * 28.0 - uTime * 1.1);
    veins = mix(uVeinCol, uVeinCol2, vnoise(p * 0.05 + 40.0)) * vein * pulse;
  }
  vec3 col;
  if (gl_FrontFacing) {
    vec3 albedo = vColor * (0.8 + 0.34 * n1) * (0.9 + 0.2 * n2);
    vec3 n = normalize(vec3((n1 - 0.5) * 0.7, 1.0, (n2 - 0.5) * 0.7));
    vec2 dp = p * 0.15 + uSunDir.xz * 4.0 + vec2(uTime * 0.012, uTime * 0.006);
    float dap = smoothstep(0.4, 0.64, vnoise(dp) * 0.62 + vnoise(dp * 2.6 + 7.0) * 0.38);
    col = ri3Light(albedo, n, mix(1.0, dap * 1.25, uDapple));
    col += veins * uGlow;
  } else {
    // the soil seen from below: the ceiling of the underground
    col = uSoil * (0.55 + 0.7 * n1) * (0.85 + 0.3 * n2);
    col += veins * 0.55;
  }
  col = ri3Fog(col, vWorld);
  gl_FragColor = vec4(col, 1.0);
}
`;

/* ------------------------------------------------------------------------ sky */
export const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
  gl_Position = p.xyww;
}
`;

export const SKY_FRAG = /* glsl */ `
${COMMON}
${NOISE}
uniform vec3 uSkyTop;
uniform vec3 uDisc;
uniform float uDiscOn;
uniform float uStars;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float s = max(dot(d, uSunDir), 0.0);
  vec3 col = mix(uFogCol, uSkyTop, smoothstep(-0.03, 0.62, d.y));
  col += uSunCol * (pow(s, 5.0) * uScatter + pow(s, 48.0) * 0.5 * uDiscOn);
  col = mix(col, uDisc, smoothstep(0.99905, 0.99935, s) * uDiscOn);
  // stars: one in a few cells of a grid laid over the dome
  vec2 g = d.xz / (abs(d.y) + 0.4) * 46.0;
  vec2 cell = floor(g);
  float h = hash21(cell);
  vec2 q = fract(g) - 0.5 - (vec2(hash21(cell + 3.1), hash21(cell + 7.7)) - 0.5) * 0.6;
  float star = smoothstep(0.09, 0.0, length(q)) * step(0.86, h);
  star *= 0.55 + 0.45 * sin(uTime * (1.0 + h * 2.0) + h * 40.0);
  col += vec3(0.95, 0.93, 0.85) * star * uStars * smoothstep(0.04, 0.3, d.y);
  col = mix(col, uFogCol, uUnder);
  gl_FragColor = vec4(col, 1.0);
}
`;

/* -------------------------------------------------- far rings of tree silhouettes */
export const RING_VERT = /* glsl */ `
uniform float uShift;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vUv = vec2(uv.x * 3.0 + uShift, uv.y);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const RING_FRAG = /* glsl */ `
${COMMON}
uniform sampler2D uMap;
uniform vec3 uSil;
uniform float uHaze;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vec4 t = texture2D(uMap, vUv);
  if (t.a < 0.5) discard;
  vec3 col = mix(uSil * (0.75 + 0.35 * t.r), ri3FogColor(vWorld), uHaze);
  gl_FragColor = vec4(col, 1.0);
}
`;

/* ----------------------------------------------------- light through the canopy */
export const SHAFT_VERT = /* glsl */ `
${COMMON}
attribute vec3 aTop;
attribute vec3 aShape; // x width, y length, z seed
varying vec2 vUv;
varying float vSeed;
varying float vFade;
void main() {
  vec3 axis = normalize(-uSunDir + vec3(0.0, -0.22, 0.0));
  float len = min(aShape.y, (aTop.y + 0.5) / max(-axis.y, 0.12));
  float along = -position.y;
  vec3 p = aTop + axis * along * len;
  vec3 side = normalize(cross(axis, normalize(cameraPosition - p)));
  p += side * position.x * aShape.x * (0.7 + along * 0.9);
  vUv = vec2(position.x + 0.5, along);
  vSeed = aShape.z;
  float d = distance(p, cameraPosition);
  vFade = smoothstep(3.0, 11.0, d) * (1.0 - ri3FogAmount(p) * 0.85);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

export const SHAFT_FRAG = /* glsl */ `
${COMMON}
uniform float uShafts;
varying vec2 vUv;
varying float vSeed;
varying float vFade;
void main() {
  float a = 1.0 - abs(vUv.x * 2.0 - 1.0);
  a = a * a * (3.0 - 2.0 * a);
  a *= smoothstep(0.0, 0.2, vUv.y) * smoothstep(1.0, 0.45, vUv.y);
  a *= 0.72 + 0.28 * sin(uTime * 0.45 + vSeed * 31.0 + vUv.y * 2.0);
  gl_FragColor = vec4(uSunCol * a * uShafts * vFade * 0.2, 1.0);
}
`;

/* ------------------------------------------- motes and fireflies around the camera */
export const DUST_VERT = /* glsl */ `
${COMMON}
attribute vec3 aSeed; // x seed, y kind (0 mote, 1 firefly), z size
uniform float uPx;
uniform float uMotes;
uniform float uFlies;
varying float vKind;
varying float vAlpha;
varying float vSeed;
void main() {
  vec3 box = vec3(46.0, 13.0, 46.0);
  float s = aSeed.x;
  vec3 p = position * box;
  p.x += sin(uTime * 0.11 + s * 17.0) * 1.6 + uTime * 0.22 * (0.4 + s);
  p.z += cos(uTime * 0.09 + s * 31.0) * 1.6 + uTime * 0.08 * (0.4 + s);
  p.y += sin(uTime * 0.27 + s * 40.0) * 0.7;
  vec3 c = cameraPosition;
  p = mod(p - c, box) - box * 0.5 + c;
  float pulse = 1.0;
  if (aSeed.y > 0.5) {
    p.y = 0.35 + fract(s * 7.3) * 3.2 + sin(uTime * 0.7 + s * 50.0) * 0.35;
    pulse = smoothstep(0.1, 0.9, 0.5 + 0.5 * sin(uTime * (0.5 + s) + s * 90.0));
  } else {
    p.y = max(p.y, 0.3);
  }
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float near = smoothstep(0.6, 2.5, -mv.z);
  vKind = aSeed.y;
  vSeed = s;
  vAlpha = near * pulse * (aSeed.y > 0.5 ? uFlies : uMotes) * (1.0 - uUnder) * (1.0 - ri3FogAmount(p) * 0.7);
  gl_PointSize = aSeed.z * uPx / max(-mv.z, 0.5);
  gl_Position = projectionMatrix * mv;
}
`;

export const DUST_FRAG = /* glsl */ `
${COMMON}
uniform vec3 uFlyA;
uniform vec3 uFlyB;
varying float vKind;
varying float vAlpha;
varying float vSeed;
void main() {
  vec2 q = gl_PointCoord - 0.5;
  float r = length(q) * 2.0;
  if (r > 1.0) discard;
  float a = (1.0 - r);
  a *= a;
  vec3 col = vKind > 0.5 ? mix(uFlyA, uFlyB, fract(vSeed * 5.0)) * (a * 1.2 + smoothstep(0.35, 0.0, r) * 0.9) : uSunCol * a * 0.6;
  gl_FragColor = vec4(col * vAlpha, 1.0);
}
`;

/* -------------------------------------------------------------- glowing sprites
 * nodes of the network, lanterns, the lights of the members, glowing caps.
 */
export const GLOW_VERT = /* glsl */ `
${COMMON}
attribute vec3 aG; // x size, y phase, z id
uniform float uPx;
uniform float uHiId;
uniform float uPower;
uniform float uBob;
varying vec3 vColor;
varying float vA;
void main() {
  vec3 p = position;
  p.y += sin(uTime * 0.6 + aG.y * 20.0) * uBob;
  p.x += cos(uTime * 0.4 + aG.y * 33.0) * uBob * 0.6;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vec4 mv = viewMatrix * wp;
  float hi = 1.0 - step(0.5, abs(aG.z - uHiId));
  vColor = color;
  vA = uPower * (0.7 + 0.3 * sin(uTime * 1.3 + aG.y * 50.0)) * (1.0 - ri3FogAmount(wp.xyz) * 0.8) * (1.0 + hi * 1.6);
  gl_PointSize = aG.x * (1.0 + hi * 0.9) * uPx / max(-mv.z, 0.5);
  gl_Position = projectionMatrix * mv;
}
`;

export const GLOW_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vA;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r > 1.0) discard;
  float halo = (1.0 - r);
  halo = halo * halo * halo;
  float core = smoothstep(0.32, 0.0, r);
  gl_FragColor = vec4((vColor * halo * 0.9 + mix(vColor, vec3(1.0), 0.6) * core) * vA, 1.0);
}
`;

/* -------------------------------------------------------------------- mycelium */
export const HYPHA_VERT = /* glsl */ `
${COMMON}
attribute vec4 aH; // x t along the hypha, y seed, z birth, w span of birth
attribute vec2 aNodes;
varying vec3 vColor;
varying vec4 vH;
varying vec2 vNodes;
varying float vFog;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vColor = color;
  vH = aH;
  vNodes = aNodes;
  // a strand that passes right by the eye would fill the view: let it fade
  vFog = (1.0 - ri3FogAmount(wp.xyz) * 0.9) * smoothstep(0.7, 3.2, distance(wp.xyz, cameraPosition));
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const HYPHA_FRAG = /* glsl */ `
${COMMON}
uniform float uGrow;
uniform float uHiNode;
uniform float uPower;
varying vec3 vColor;
varying vec4 vH;
varying vec2 vNodes;
varying float vFog;
void main() {
  float born = vH.z + vH.x * vH.w;
  if (born > uGrow) discard;
  float tip = smoothstep(0.0, 0.05, uGrow - born);
  float p = fract(vH.x * 0.9 - uTime * 0.16 + vH.y);
  float pulse = smoothstep(0.0, 0.05, p) * smoothstep(0.2, 0.05, p);
  float hi = (abs(vNodes.x - uHiNode) < 0.5 || abs(vNodes.y - uHiNode) < 0.5) ? 1.0 : 0.0;
  float base = 0.3 + 0.1 * sin(vH.x * 26.0 + uTime * 0.8 + vH.y * 9.0);
  vec3 col = vColor * (base + hi * 0.8) + mix(vColor, vec3(1.0), 0.55) * pulse * (1.3 + hi);
  col += vColor * (1.0 - tip) * 1.5;
  gl_FragColor = vec4(col * uPower * vFog, 1.0);
}
`;

/* ------------------------------------------ spores that settle into the network */
export const SPORE_VERT = /* glsl */ `
${COMMON}
attribute vec3 aTarget;
attribute float aSeed;
uniform float uSettle;
uniform float uPx;
uniform vec3 uPointer;
varying vec3 vColor;
varying float vA;
void main() {
  float s = aSeed;
  vec3 drift = position + vec3(sin(uTime * 0.21 + s * 30.0), sin(uTime * 0.17 + s * 12.0) * 0.7, cos(uTime * 0.23 + s * 21.0)) * 1.4;
  float k = clamp(uSettle * 1.7 - s * 0.7, 0.0, 1.0);
  k = k * k * (3.0 - 2.0 * k);
  vec3 home = aTarget + vec3(sin(uTime * 0.9 + s * 70.0), cos(uTime * 0.8 + s * 50.0), sin(uTime * 0.7 + s * 90.0)) * 0.1;
  vec3 p = mix(drift, home, k);
  // the pointer stirs the spores that are still adrift
  vec3 away = p - uPointer;
  float d = length(away);
  p += normalize(away + 0.0001) * smoothstep(5.0, 0.0, d) * 1.6 * (1.0 - k);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vColor = mix(vec3(0.85, 0.8, 0.95), color, 0.35 + 0.65 * k);
  vA = (0.45 + 0.55 * k) * (0.6 + 0.4 * sin(uTime * 1.1 + s * 44.0)) * (1.0 - ri3FogAmount(p) * 0.85) * uUnder;
  gl_PointSize = (0.07 + 0.09 * fract(s * 9.0)) * uPx / max(-mv.z, 0.5);
  gl_Position = projectionMatrix * mv;
}
`;

export const SPORE_FRAG = /* glsl */ `
varying vec3 vColor;
varying float vA;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r > 1.0) discard;
  float a = 1.0 - r;
  gl_FragColor = vec4(vColor * a * a * vA * 1.3, 1.0);
}
`;

/* ------------------------------------------------------- soft additive surfaces
 * the fire, the light of the threshold, a blob shadow (multiplied instead).
 */
export const SOFT_VERT = /* glsl */ `
${COMMON}
uniform float uWobble;
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  vec3 p = position;
  p.x += sin(uTime * 5.0 + position.y * 4.0) * uWobble * position.y;
  p.z += cos(uTime * 4.1 + position.y * 3.0) * uWobble * position.y;
  #ifdef USE_INSTANCING
  vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
  #else
  vec4 wp = modelMatrix * vec4(p, 1.0);
  #endif
  vUv = uv;
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

export const SOFT_FRAG = /* glsl */ `
${COMMON}
${NOISE}
uniform vec3 uColA;
uniform vec3 uColB;
uniform float uPower;
uniform float uMode; // 0 flame, 1 veil, 2 shadow disc
varying vec2 vUv;
varying vec3 vWorld;
void main() {
  float fog = 1.0 - ri3FogAmount(vWorld);
  if (uMode > 1.5) {
    float r = length(vUv - 0.5) * 2.0;
    float a = smoothstep(1.0, 0.25, r) * 0.42 * uPower * fog;
    gl_FragColor = vec4(vec3(0.0), a);
    return;
  }
  if (uMode > 0.5) {
    float n = vnoise(vec2(vUv.x * 5.0, vUv.y * 9.0 - uTime * 0.5));
    float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x) * smoothstep(1.0, 0.7, vUv.y);
    vec3 c = mix(uColA, uColB, vUv.y + n * 0.3) * (0.35 + 0.5 * n) * edge;
    gl_FragColor = vec4(c * uPower * fog, 1.0);
    return;
  }
  float n = vnoise(vec2(vUv.x * 6.0 + uTime * 0.6, vUv.y * 4.0 - uTime * 2.2));
  float a = smoothstep(1.0, 0.1, vUv.y) * (0.5 + 0.7 * n);
  gl_FragColor = vec4(mix(uColA, uColB, vUv.y) * a * uPower * fog, 1.0);
}
`;
