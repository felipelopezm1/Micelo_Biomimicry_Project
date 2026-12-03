/**
 * RI³ · media grade.
 *
 * Makes the site's soft pictures and illustrations hold up in the lightbox and
 * fit each version's look, without touching the originals in public/media/:
 *
 *   public/media/hd/<path>.webp      upscaled (Real-ESRGAN x4, then down to the cap), ungraded
 *   public/media/v1/<path>.webp      graded for v1 Claro   (paper)
 *   public/media/v2/<path>.webp      graded for v2 Micelio (night, mycelium)
 *   public/media/v3/<path>.webp      graded for v3 Bosque  (forest light)
 *   src/shared/content/media-variants.json   original path -> { hd, v1, v2, v3 } with sizes and treatment
 *
 * <path> is the original's path under /media/ with its extension swapped for .webp.
 *
 * Which pictures (from src/shared/content/media.json):
 *   - lowRes photo, poster, cover, diagram, map, figure:   upscale x4, then grade
 *       (photos with Real-ESRGAN x4plus; illustrations with the x4plus anime model, which keeps
 *        flat colour and lettering crisp)
 *   - illustrations that are not lowRes (posters, covers, the figure):   no upscale, grade only
 *   - portraits (all of them are lowRes):   upscale x4 (cap 1200 px), one grade per version for the set
 *   - logos: never (other institutions' marks keep their colours); good photos: left alone
 *
 * The grades are built from the raw palette in src/shared/brand/tokens.css, read at run time.
 *
 * Re-runnable: a picture whose four files exist and whose recipe has not changed is skipped. A change
 * to the grading code regrades from the hd file without upscaling again. Each finished picture is
 * written to media-variants.json at once, so an interrupted run keeps its progress.
 *
 *   node scripts/media-grade.mjs                     # do what is left
 *   node scripts/media-grade.mjs --dry-run           # say what would be done
 *   node scripts/media-grade.mjs --only portrait     # one role (or several: --only poster,cover)
 *   node scripts/media-grade.mjs --limit 5           # at most five pictures this run
 *   node scripts/media-grade.mjs --portrait-max 300  # only portraits whose long side is under 300 px
 *   node scripts/media-grade.mjs --regrade           # redo the grades (not the upscales)
 *   node scripts/media-grade.mjs --check             # every listed file exists; exits 1 if not
 *
 * The upscaler: Real-ESRGAN through spandrel in the forge's upscale arm's own environment
 * (.hephaestus/arms/upscale/.venv and its weights), run here in one process with a fixed tile size.
 * A fixed tile matters on ROCm: every new tensor shape costs a kernel compile of 40 s to 2 min, and the
 * arm's server tiles by the picture's own size, so it pays that on nearly every picture. Without that
 * environment, the script asks the running arm over HTTP (POST 127.0.0.1:7339/upscale) instead, and
 * grades with the system python3 (Pillow and numpy). Environment overrides: MEDIA_GRADE_PYTHON,
 * MEDIA_GRADE_MODELS, UPSCALE_PORT.
 */
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MANIFEST = join(root, 'src/shared/content/media.json');
const OUT_JSON = join(root, 'src/shared/content/media-variants.json');
const TOKENS_CSS = join(root, 'src/shared/brand/tokens.css');
const PUBLIC = join(root, 'public');

/* ---------------------------------------------------------------- arguments */
const argv = process.argv.slice(2);
const flag = (n) => argv.includes(n);
const opt = (n) => {
  const i = argv.indexOf(n);
  return i >= 0 ? argv[i + 1] : undefined;
};
const DRY = flag('--dry-run');
const CHECK = flag('--check');
const REGRADE = flag('--regrade');
const ONLY = opt('--only') ? new Set(opt('--only').split(',').map((s) => s.trim())) : null;
const LIMIT = opt('--limit') ? Number(opt('--limit')) : Infinity;
const PORTRAIT_MAX = opt('--portrait-max') ? Number(opt('--portrait-max')) : Infinity;

/* ---------------------------------------------------------------- the rules */
const CAP = 2000; // longest side of anything that opens large
const CAP_PORTRAIT = 1200; // a face in a circle: x4 of the median 210 px is 840; 1200 holds in the lightbox
const QUALITY = 82; // webp
const UPSCALE_ROLES = new Set(['photo', 'poster', 'cover', 'diagram', 'map', 'figure']);
const MODEL_FILES = {
  realesrgan: 'RealESRGAN_x4plus.pth',
  'realesrgan-anime': 'RealESRGAN_x4plus_anime_6B.pth',
};

/** What to do with one manifest item, or null to leave it alone. */
function plan(path, it) {
  if (it.kind !== 'image') return null;
  if (it.role === 'logo') return null; // brand marks of other institutions: their colours stay theirs
  const long = Math.max(it.width, it.height);
  if (it.role === 'portrait') {
    if (!it.lowRes) return null;
    return { kind: 'portrait', model: 'realesrgan', cap: CAP_PORTRAIT, treatment: 'upscale-x4-realesrgan', long };
  }
  if (!UPSCALE_ROLES.has(it.role)) return null;
  const flat = Boolean(it.illustration);
  if (it.lowRes) {
    const model = flat ? 'realesrgan-anime' : 'realesrgan';
    return { kind: flat ? 'flat' : 'photo', model, cap: CAP, treatment: `upscale-x4-${model}`, long };
  }
  if (flat) return { kind: 'flat', model: null, cap: CAP, treatment: 'grade-only', long };
  return null; // a good photograph: left alone
}

const variantPath = (orig, set) => `/media/${set}/${orig.replace(/^\/media\//, '').replace(/\.[^./]+$/, '')}.webp`;
const diskPath = (url) => join(PUBLIC, url);

/* ------------------------------------------------------------------ tokens */
function readTokens() {
  const css = readFileSync(TOKENS_CSS, 'utf8');
  const out = {};
  for (const m of css.matchAll(/--([a-z][a-z0-9-]*):\s*(#[0-9a-fA-F]{6})\b/g)) if (!(m[1] in out)) out[m[1]] = m[2].toLowerCase();
  const need = ['soil', 'paper', 'paper-bright', 'forest', 'forest-deep', 'night', 'night-sunk', 'moon', 'moss', 'moss-glow', 'teal-glow', 'pollen-glow', 'pollen-wash'];
  const missing = need.filter((k) => !out[k]);
  if (missing.length) throw new Error(`tokens.css lacks ${missing.join(', ')}`);
  return Object.fromEntries(need.map((k) => [k, out[k]]));
}

/* ------------------------------------------------------------- the worker */
// Python run in one process for the whole job list: upscale (fixed tiles), cap, grade three ways, encode.
const WORKER = String.raw`
import sys, json, os, time, hashlib
import numpy as np
from PIL import Image, ImageOps

cfg = json.load(open(sys.argv[1], encoding="utf-8"))
TOK = {k: np.array([int(v[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255.0 for k, v in cfg["tokens"].items()}
TILE, PAD = int(cfg.get("tile", 256)), 16
QUALITY = int(cfg.get("quality", 82))


def say(obj):
    sys.stdout.write(json.dumps(obj) + "\n")
    sys.stdout.flush()


# ------------------------------------------------------------------ upscale
_models = {}


def load(model):
    if model in _models:
        return _models[model]
    import torch
    from spandrel import ModelLoader

    d = ModelLoader().load_from_file(os.path.join(cfg["modelsDir"], cfg["modelFiles"][model]))
    dev = "cuda" if torch.cuda.is_available() else "cpu"
    d.to(dev).eval()
    half = dev == "cuda" and d.supports_half
    if half:
        d.half()
    _models[model] = (torch, d, dev, torch.float16 if half else torch.float32)
    return _models[model]


def upscale(rgb, model):
    """rgb HxWx3 float32 0..1 -> 4H x 4W, tile by tile, every tile the same shape (one kernel compile)."""
    torch, d, dev, dt = load(model)
    s = d.scale
    h, w, _ = rgb.shape
    core = TILE - 2 * PAD
    ny, nx = -(-h // core), -(-w // core)
    padded = np.pad(rgb, ((PAD, ny * core - h + PAD), (PAD, nx * core - w + PAD), (0, 0)), mode="reflect")
    out = np.zeros((ny * core * s, nx * core * s, 3), np.float32)
    with torch.inference_mode():
        for ty in range(ny):
            for tx in range(nx):
                tile = padded[ty * core: ty * core + TILE, tx * core: tx * core + TILE]
                x = torch.from_numpy(np.ascontiguousarray(tile.transpose(2, 0, 1)))[None].to(dev, dt)
                y = d(x).float().clamp(0, 1)[0].cpu().numpy().transpose(1, 2, 0)
                out[ty * core * s:(ty + 1) * core * s, tx * core * s:(tx + 1) * core * s] = y[PAD * s:(PAD + core) * s, PAD * s:(PAD + core) * s]
    return out[: h * s, : w * s], s


def boxblur(a, r):
    def one(x, axis):
        x = np.swapaxes(x, 0, axis)
        p = np.pad(x, [(r + 1, r)] + [(0, 0)] * (x.ndim - 1), mode="edge")
        c = np.cumsum(p, axis=0, dtype=np.float64)
        return np.swapaxes(((c[2 * r + 1:] - c[: -2 * r - 1]) / (2 * r + 1)).astype(np.float32), 0, axis)

    return one(one(a, 0), 1)


def bleed(rgb, alpha):
    """Carry the colour of the visible pixels out under the transparent ones, so the upscaler draws no dark fringe."""
    known = alpha > 0.5
    if known.all():
        return rgb
    filled = np.where(known[..., None], rgb, 0).astype(np.float32)
    have = known.astype(np.float32)
    res, done = rgb.copy(), known.copy()
    for r in (1, 2, 4, 8, 16, 32, 64, 128, 256):
        num, den = boxblur(filled, r), boxblur(have, r)
        ok = (den > 1e-4) & ~done
        res[ok] = num[ok] / den[ok][:, None]
        done |= ok
        if done.all():
            break
    return res


# ------------------------------------------------------------------- grades
def T(n):
    return TOK[n]


def mix(a, b, t):
    return a + (b - a) * t


def lum(x):
    return x[..., 0] * 0.2126 + x[..., 1] * 0.7152 + x[..., 2] * 0.0722


def sat(x, k):
    L = lum(x)[..., None]
    return L + (x - L) * k


def scurve(x, k):
    return x - k * np.sin(2 * np.pi * x) / (2 * np.pi)


def levels(x, lo, hi):
    return lo + (hi - lo) * x


def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def ramp(L, stops):
    out = np.empty(L.shape + (3,), np.float32)
    for c in range(3):
        out[..., c] = np.interp(L, [p for p, _ in stops], [col[c] for _, col in stops])
    return out


def vignette(h, w, strength, inner):
    yy = (np.arange(h, dtype=np.float32)[:, None] + 0.5) / h * 2 - 1
    xx = (np.arange(w, dtype=np.float32)[None, :] + 0.5) / w * 2 - 1
    r = np.sqrt((xx * xx + yy * yy) / 2)
    return (smooth(inner, 1.0, r) * strength)[..., None]


def grain(shape, sigma, L, seed):
    rng = np.random.default_rng(seed)
    n = rng.normal(0, sigma, shape[:2]).astype(np.float32)
    n = boxblur(n[..., None], 1)[..., 0] * 1.8  # a soft, film-like grain rather than pixel noise
    return (n * (0.35 + 2.6 * L * (1 - L)))[..., None]


BLACK, WHITE = np.zeros(3, np.float32), np.ones(3, np.float32)


def grade_v1(x, kind, seed):
    """Claro: paper. Ink lifted to soil, whites settled to paper, a little warmth and grain."""
    if kind == "flat":
        return levels(x, mix(BLACK, T("soil"), 0.35), mix(WHITE, T("paper"), 0.7))
    warm = T("paper") / lum(T("paper"))
    x = sat(x, 0.88)
    x = scurve(x, 0.12)
    x = levels(x, mix(BLACK, T("soil"), 0.6), mix(WHITE, T("paper"), 0.8))
    x = x * mix(np.ones(3, np.float32), warm, 0.6)
    L = lum(x)
    x = mix(x, T("paper"), (0.12 * smooth(0.55, 1.0, L))[..., None])
    return x + grain(x.shape, 0.010 if kind == "portrait" else 0.012, L, seed)


def skin(x):
    """0..1, how much a pixel looks like skin (a box in YCbCr, soft-edged and blurred), so the tint can spare faces."""
    r, g, b = x[..., 0], x[..., 1], x[..., 2]
    cb = 0.5 - 0.1687 * r - 0.3313 * g + 0.5 * b
    cr = 0.5 + 0.5 * r - 0.4187 * g - 0.0813 * b
    m = smooth(0.27, 0.32, cb) * (1 - smooth(0.49, 0.53, cb)) * smooth(0.51, 0.545, cr) * (1 - smooth(0.72, 0.77, cr))  # wide enough for lips
    m = m * smooth(0.12, 0.25, lum(x))
    return boxblur(m[..., None].astype(np.float32), 2)


def v2_stops():
    return [
        (0.0, T("night-sunk")),
        (0.30, T("forest")),
        (0.60, T("moss")),
        (0.84, mix(mix(T("moss-glow"), T("teal-glow"), 0.3), T("moon"), 0.4)),
        (1.0, T("moon")),
    ]


def grade_v2(x, kind, seed):
    """Micelio: night. A tritone from night through moss to the bioluminescent glow, half-mixed so faces stay faces."""
    if kind == "flat":
        x = levels(x, mix(BLACK, T("night"), 0.8), T("moon") * 0.94)
        L = lum(x)
        w = 0.16 * 4 * L * (1 - L) * (1 - smooth(0.55, 0.8, L))  # a hint of moss in the mid-tones; paper and white text untouched
        return mix(x, ramp(L, v2_stops()), w[..., None])
    sk = skin(x)
    x = sat(x, mix(0.75, 0.95, sk))
    x = np.clip(x, 0, 1) ** 1.15
    tri = ramp(lum(x), v2_stops())
    x = mix(x, tri, (0.5 if kind == "portrait" else 0.55) * (1 - 0.7 * sk))  # faces keep their own colour
    x = levels(x, T("night-sunk") * 0.5, T("moon") * 0.9)
    return x + grain(x.shape, 0.005, lum(x), seed)  # a breath of grain, so flat skies do not band on the dark page


def grade_v3(x, kind, seed):
    """Bosque: forest light. Shadows into the forest's green, highlights into pollen amber, a soft vignette."""
    L = lum(x)[..., None]
    if kind == "flat":
        x = mix(x, T("forest-deep"), 0.25 * (1 - L) ** 2)
        return mix(x, T("pollen-wash"), 0.35 * L ** 2)
    x = sat(x, 0.92)
    x = mix(x, T("forest"), 0.42 * (1 - L) ** 2)
    x = mix(x, T("pollen-glow"), 0.26 * L ** 2)
    x = scurve(np.clip(x, 0, 1), 0.08)
    h, w, _ = x.shape
    v = vignette(h, w, 0.16 if kind == "portrait" else 0.22, 0.5 if kind == "portrait" else 0.55)
    return mix(x, T("forest-deep"), v)


GRADES = {"v1": grade_v1, "v2": grade_v2, "v3": grade_v3}


# ------------------------------------------------------------------- output
def to_img(x, alpha):
    arr = (np.clip(x, 0, 1) * 255 + 0.5).astype(np.uint8)
    im = Image.fromarray(arr, "RGB")
    if alpha is not None:
        im.putalpha(alpha)
    return im


def save(im, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    tmp = path + ".part"
    im.save(tmp, "WEBP", quality=QUALITY, method=5)  # no exif or icc passed: the metadata is stripped
    os.replace(tmp, path)
    return {"width": im.size[0], "height": im.size[1], "bytes": os.path.getsize(path)}


def open_rgb_alpha(path):
    im = Image.open(path)
    im = ImageOps.exif_transpose(im)
    alpha = None
    if im.mode in ("RGBA", "LA", "PA") or (im.mode == "P" and "transparency" in im.info):
        im = im.convert("RGBA")
        a = im.getchannel("A")
        if a.getextrema()[0] < 255:
            alpha = a
    return np.asarray(im.convert("RGB"), np.float32) / 255.0, alpha


def run(job):
    t0 = time.time()
    res = {"path": job["path"], "ok": True}
    ms_up = 0
    if job.get("fromHd"):
        rgb, alpha = open_rgb_alpha(job["hdDisk"])
        with Image.open(job["hdDisk"]) as im:
            hd_info = {"width": im.size[0], "height": im.size[1], "bytes": os.path.getsize(job["hdDisk"])}
    else:
        rgb, alpha = open_rgb_alpha(job["src"])
        h, w, _ = rgb.shape
        if job.get("upscaled"):  # done by the arm over HTTP
            up, s = open_rgb_alpha(job["upscaled"])[0], 4
        elif job.get("model"):
            t1 = time.time()
            work = bleed(rgb, np.asarray(alpha, np.float32) / 255.0) if alpha is not None else rgb
            up, s = upscale(work, job["model"])
            ms_up = round((time.time() - t1) * 1000)
            if job["kind"] != "flat":
                # a quarter of a plain Lanczos enlargement keeps the skin and grain the GAN would iron flat
                lz = Image.fromarray((np.clip(work, 0, 1) * 255 + 0.5).astype(np.uint8)).resize((w * s, h * s), Image.LANCZOS)
                up = mix(up, np.asarray(lz, np.float32) / 255.0, 0.25)
        else:
            up, s = rgb, 1
        f = min(float(s), job["cap"] / max(w, h))
        size = (max(1, round(w * f)), max(1, round(h * f)))
        im = to_img(up, None)
        if im.size != size:
            im = im.resize(size, Image.LANCZOS)
        if alpha is not None:
            alpha = alpha.resize(size, Image.LANCZOS)
            im.putalpha(alpha)
        hd_info = save(im, job["hdDisk"])
        rgb = np.asarray(im.convert("RGB"), np.float32) / 255.0
    seed = int(hashlib.sha1(job["path"].encode()).hexdigest()[:8], 16)
    out = {}
    for v, fn in GRADES.items():
        out[v] = save(to_img(fn(rgb.copy(), job["kind"], seed), alpha), job["disk"][v])
    if hd_info:
        out["hd"] = hd_info
    res.update({"out": out, "msUpscale": ms_up, "ms": round((time.time() - t0) * 1000), "fromHd": bool(job.get("fromHd"))})
    return res


jobs = cfg["jobs"]
for job in jobs:
    try:
        say(run(job))
    except Exception as e:  # one bad picture does not stop the run
        say({"path": job["path"], "ok": False, "error": type(e).__name__ + ": " + str(e)[:300]})
`;

/* ------------------------------------------------------------- environment */
function forgeRoot() {
  // the project that holds .hephaestus (this checkout may be a worktree inside it)
  let d = root;
  for (;;) {
    if (existsSync(join(d, '.hephaestus', 'arms'))) return d;
    const up = dirname(d);
    if (up === d) return root;
    d = up;
  }
}

function pickEngine() {
  const froot = forgeRoot();
  const venvPy = process.env.MEDIA_GRADE_PYTHON || join(froot, '.hephaestus/arms/upscale/.venv/bin/python');
  const models = process.env.MEDIA_GRADE_MODELS || join(froot, '.hephaestus/arms/upscale/models');
  if (existsSync(venvPy)) {
    const probe = spawnSync(venvPy, ['-c', 'import torch, spandrel, numpy, PIL; print(torch.cuda.is_available())'], {
      encoding: 'utf8',
      env: gpuEnv(),
    });
    if (probe.status === 0) return { mode: 'local', python: venvPy, models, froot, gpu: probe.stdout.trim() === 'True' };
  }
  return { mode: 'arm', python: 'python3', models, froot, gpu: null };
}

function gpuEnv() {
  const env = { ...process.env };
  // an AMD integrated GPU (Cezanne and kin) runs ROCm only as gfx1030, as the arm's run.sh sets it
  if (!env.HSA_OVERRIDE_GFX_VERSION && existsSync('/sys/class/kfd')) env.HSA_OVERRIDE_GFX_VERSION = '10.3.0';
  return env;
}

async function armUpscale(engine, srcRel, model) {
  const port = process.env.UPSCALE_PORT || '7339';
  const res = await fetch(`http://127.0.0.1:${port}/upscale`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-hephaestus-root': engine.froot },
    body: JSON.stringify({ image: srcRel, model }),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || `arm answered ${res.status}`);
  return join(engine.froot, body.path);
}

/* --------------------------------------------------------------- the record */
function loadVariants() {
  if (!existsSync(OUT_JSON)) return {};
  try {
    return JSON.parse(readFileSync(OUT_JSON, 'utf8')).items || {};
  } catch {
    return {};
  }
}

function writeVariants(items, meta) {
  const sorted = Object.fromEntries(Object.keys(items).sort().map((k) => [k, items[k]]));
  const vals = Object.values(sorted);
  const byRole = {};
  for (const v of vals) {
    const r = (byRole[v.role] ??= { total: 0, done: 0, pending: 0, upscaled: 0 });
    r.total++;
    r[v.status === 'done' ? 'done' : 'pending']++;
    if (v.status === 'done' && v.treatment.startsWith('upscale')) r.upscaled++;
  }
  const bytes = vals.reduce((s, v) => s + ['hd', 'v1', 'v2', 'v3'].reduce((t, k) => t + (v[k]?.bytes || 0), 0), 0);
  const doc = {
    about:
      'Upscaled and per-version graded copies of the soft pictures and illustrations in media.json, keyed by the ' +
      "original's /media/ path. hd: upscaled, ungraded. v1, v2, v3: graded for Claro, Micelio and Bosque. Written by " +
      'scripts/media-grade.mjs; a picture not listed here (logos, good photographs) is used as it is.',
    rules: {
      upscale: `lowRes photo, poster, cover, diagram, map, figure and portrait: Real-ESRGAN x4 (x4plus for photographs and portraits, x4plus anime 6B for illustrations), then Lanczos down to ${CAP} px on the long side (${CAP_PORTRAIT} px for portraits)`,
      gradeOnly: 'illustrations (posters, covers, figure) that are not lowRes: re-encoded as they are (hd), then graded',
      skipped: 'logos (other institutions’ marks keep their own colours) and photographs that are not lowRes',
      encode: `webp quality ${QUALITY}, no metadata`,
      grades: meta.grades,
    },
    tokens: meta.tokens,
    stats: { total: vals.length, done: vals.filter((v) => v.status === 'done').length, pending: vals.filter((v) => v.status !== 'done').length, byRole, bytes },
    items: sorted,
  };
  if (!DRY) writeFileSync(OUT_JSON, JSON.stringify(doc, null, 2) + '\n');
  return doc;
}

const GRADE_NOTES = {
  v1: 'Claro, paper: photographs and portraits desaturated to 0.88, a gentle S-curve, ink lifted 60% toward --soil and whites settled 80% toward --paper, warmed by --paper’s own tint, highlights drawn 12% further to --paper, a soft grain; illustrations only have black 35% toward --soil and white 70% toward --paper',
  v2: 'Micelio, night: photographs and portraits desaturated to 0.75 (skin to 0.95) and darkened (gamma 1.15), then mixed 55% (portraits 50%), and 70% less on skin tones so faces keep their colour, with a tritone --night-sunk / --forest / --moss / (--moss-glow, --teal-glow, --moon) / --moon, black to half --night-sunk and white to 90% --moon, a faint grain against banding; illustrations keep their colours, black 80% to --night, white to 94% --moon, the tritone mixed into the mid-tones only (up to 16%, none in the light paper and white lettering)',
  v3: 'Bosque, forest light: shadows split-toned toward --forest (0.42 × (1−L)²), highlights toward --pollen-glow (0.26 × L²), a light S-curve and a soft vignette into --forest-deep (22% at the corners, portraits 16%); illustrations only 25% of shadow toward --forest-deep and 35% of highlight toward --pollen-wash, no vignette',
};

/* -------------------------------------------------------------------- main */
async function main() {
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8')).items;
  const tokens = readTokens();
  const gradeKey = createHash('sha1').update(WORKER).update(JSON.stringify(tokens)).update(String(QUALITY)).digest('hex').slice(0, 12);
  const record = loadVariants();
  const meta = { tokens, grades: GRADE_NOTES };

  // every target, with its planned paths
  const targets = [];
  for (const [path, it] of Object.entries(manifest)) {
    const p = plan(path, it);
    if (!p) continue;
    const hdKey = `${p.treatment}@${p.cap}`;
    const paths = Object.fromEntries(['hd', 'v1', 'v2', 'v3'].map((s) => [s, variantPath(path, s)]));
    targets.push({ path, it, ...p, hdKey, paths });
  }
  const order = (t) => (t.kind === 'portrait' ? 2 : t.model ? 0 : 1); // upscales, then grade-only, then portraits last
  targets.sort((a, b) => order(a) - order(b) || a.path.localeCompare(b.path));

  // what each one still needs
  const items = {};
  const todo = [];
  for (const t of targets) {
    const prev = record[t.path];
    const exists = (s) => existsSync(diskPath(t.paths[s]));
    const hdOk = exists('hd') && (!prev || prev.hdKey === t.hdKey);
    const gradesOk = !REGRADE && ['v1', 'v2', 'v3'].every(exists) && prev?.gradeKey === gradeKey && hdOk;
    const entry = {
      role: t.it.role,
      kind: t.kind,
      treatment: t.treatment,
      model: t.model,
      original: { width: t.it.width, height: t.it.height },
      status: hdOk && gradesOk ? 'done' : 'pending',
      hdKey: t.hdKey,
      gradeKey: gradesOk ? gradeKey : prev?.gradeKey ?? null,
    };
    for (const s of ['hd', 'v1', 'v2', 'v3']) {
      const keep = prev?.[s] && exists(s) ? prev[s] : null;
      entry[s] = { path: t.paths[s], width: keep?.width ?? null, height: keep?.height ?? null, bytes: keep?.bytes ?? null };
    }
    if (prev?.ms) entry.ms = prev.ms;
    if (prev?.msUpscale !== undefined) entry.msUpscale = prev.msUpscale;
    items[t.path] = entry;
    if (entry.status === 'done') continue;
    if (ONLY && !ONLY.has(t.it.role)) continue;
    if (t.kind === 'portrait' && t.long >= PORTRAIT_MAX) continue;
    todo.push({ t, fromHd: hdOk });
  }
  const batch = todo.slice(0, LIMIT);

  if (CHECK) {
    let bad = 0;
    for (const [k, v] of Object.entries(record))
      for (const s of ['hd', 'v1', 'v2', 'v3'])
        if (v.status === 'done' && !existsSync(diskPath(v[s].path))) {
          bad++;
          console.log(`missing ${s} of ${k}: ${v[s].path}`);
        }
    const done = Object.values(record).filter((v) => v.status === 'done').length;
    console.log(`${done} done, ${Object.keys(record).length - done} pending, ${bad} files missing`);
    process.exit(bad ? 1 : 0);
  }

  const byRole = {};
  for (const { t, fromHd } of batch) {
    const k = `${t.it.role} (${fromHd ? 'regrade' : t.treatment})`;
    byRole[k] = (byRole[k] || 0) + 1;
  }
  console.log(`media-grade: ${targets.length} targets, ${targets.length - todo.length} done, ${batch.length} to do now${todo.length > batch.length ? ` (${todo.length - batch.length} more after --limit)` : ''}`);
  for (const [k, n] of Object.entries(byRole)) console.log(`  ${n} × ${k}`);
  if (DRY || !batch.length) {
    writeVariants(items, meta);
    return;
  }

  const engine = pickEngine();
  console.log(`engine: ${engine.mode === 'local' ? `local Real-ESRGAN in ${engine.python} (${engine.gpu ? 'GPU' : 'CPU'})` : 'the upscale arm over HTTP, grades with python3'}`);

  const jobs = [];
  for (const { t, fromHd } of batch) {
    const job = {
      path: t.path,
      kind: t.kind,
      cap: t.cap,
      src: join(PUBLIC, t.path),
      hdDisk: diskPath(t.paths.hd),
      disk: { v1: diskPath(t.paths.v1), v2: diskPath(t.paths.v2), v3: diskPath(t.paths.v3) },
      fromHd,
    };
    if (!fromHd && t.model) {
      if (engine.mode === 'local') job.model = t.model;
      else job.upscaled = await armUpscale(engine, join(PUBLIC, t.path).replace(engine.froot + '/', ''), t.model);
    }
    jobs.push(job);
  }

  const jobFile = join(tmpdir(), `media-grade-${process.pid}.json`);
  const workerFile = join(tmpdir(), `media-grade-worker-${gradeKey}.py`);
  writeFileSync(workerFile, WORKER);
  writeFileSync(
    jobFile,
    JSON.stringify({ tokens, jobs, quality: QUALITY, tile: 256, modelsDir: engine.models, modelFiles: MODEL_FILES }),
  );
  for (const d of new Set(jobs.flatMap((j) => [j.hdDisk, ...Object.values(j.disk)]).map((f) => dirname(f)))) mkdirSync(d, { recursive: true });

  const started = Date.now();
  let n = 0;
  let failed = 0;
  await new Promise((resolveRun, reject) => {
    const child = spawn(engine.python, ['-I', workerFile, jobFile], { env: gpuEnv(), stdio: ['ignore', 'pipe', 'pipe'] });
    let buf = '';
    child.stdout.on('data', (chunk) => {
      buf += chunk;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 1);
        if (!line.trim()) continue;
        const r = JSON.parse(line);
        n++;
        const e = items[r.path];
        if (!r.ok) {
          failed++;
          console.log(`  [${n}/${jobs.length}] FAILED ${r.path}: ${r.error}`);
          continue;
        }
        for (const [s, info] of Object.entries(r.out)) Object.assign(e[s], info);
        e.status = 'done';
        e.gradeKey = gradeKey;
        if (!r.fromHd) {
          e.ms = r.ms;
          e.msUpscale = r.msUpscale;
        }
        writeVariants(items, meta);
        console.log(`  [${n}/${jobs.length}] ${r.path}  ${e.original.width}x${e.original.height} -> ${e.hd.width}x${e.hd.height}  upscale ${(r.msUpscale / 1000).toFixed(1)} s, all ${(r.ms / 1000).toFixed(1)} s`);
      }
    });
    child.stderr.on('data', (chunk) => {
      const s = String(chunk).replace(/^\(null\): No such file or directory\n?/gm, '');
      if (s.trim()) process.stderr.write(s);
    });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolveRun() : reject(new Error(`worker exited ${code}`))));
  });
  const doc = writeVariants(items, meta);
  console.log(`done ${n - failed}, failed ${failed}, in ${((Date.now() - started) / 1000).toFixed(0)} s; ${doc.stats.done}/${doc.stats.total} targets done, ${(doc.stats.bytes / 1e6).toFixed(1)} MB of variants`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
