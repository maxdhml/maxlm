/**
 * Draws the World as a grid of ASCII cells:
 *   1. a pure black cell grid
 *   2. a wake field that diffuses where things swim, lighting the dots cyan
 *   3. fish as minimal ASCII dashes, one per cell, glinting on hard turns
 *   4. sharks rasterised cell-by-cell with supersampled edges: grey blocks
 *      shaded by the light, dense glyphs, and shimmering accent colours
 */
import { clamp, hash3, smoothstep } from "./math";
import { SHARK_NODES, type Shark, type SharkKind, type World } from "./world";

const ALPHA_LEVELS = 6;
const FISH_ALPHAS = [0.28, 0.42, 0.58, 0.74, 0.9];

// Dot colour classes: blue, green, red, pale; the last entry is the cyan wake.
const DOT_RGB: [number, number, number][] = [
  [48, 52, 235],
  [52, 205, 60],
  [228, 50, 44],
  [190, 212, 255],
  [56, 189, 248],
];
const DOT_BASE_ALPHA = [1, 1, 1, 1, 1];
const WAKE = DOT_RGB.length - 1;

const ACCENTS = ["#e0892c", "#e03a32", "#b44ae0", "#33c8cc", "#3cb54a", "#3150e8", "#d9c14a"];

// Sparse glyphs on bright skin, dense glyphs in shadow, so the texture
// reinforces the shading instead of fighting it.
const SKIN_RAMP = ":;t%SX8#@";
const FIN_GLYPHS = "%;tS:";
const RIDGE_GLYPHS = "@8%";
const EDGE_HEAVY = ":;";
const EDGE_LIGHT = ".',`";


const FLAG_BODY = 1;
const FLAG_EDGE = 2;
const FLAG_FIN = 3;
const FLAG_RIDGE = 4;
const FLAG_EYE = 5;
/** Dark skin markings: tiger bars, zebra-shark spots. */
const FLAG_MARK = 6;
const MARK_GLYPHS = "#%@";

// Sub-cell sample offsets for anti-aliased silhouettes.
const SUBSAMPLES = [0.25, 0.3, 0.75, 0.3, 0.25, 0.72, 0.75, 0.72];

/** Classic top-down half-width at s ∈ [0, 1] (snout → tail), as a fraction of length. */
function classicHalfWidth(s: number) {
  if (s < 0.13) return 0.09 * Math.pow(Math.sin(((s / 0.13) * Math.PI) / 2), 0.95);
  if (s < 0.3) return 0.09 + 0.016 * smoothstep(0.13, 0.3, s);
  if (s < 0.84) return 0.019 + 0.087 * Math.pow(1 - (s - 0.3) / 0.54, 1.25);
  const k = (s - 0.84) / 0.16;
  return 0.019 * (1 - k) + 0.012 * Math.sin(k * Math.PI);
}

/** Body outline and fin layout per species. All values are fractions of length. */
interface SharkShape {
  halfWidth: (s: number) => number;
  /** Pectoral fin: leading root, trailing root, tip position along the body, and reach. */
  pectoral: [number, number, number, number];
  /** Notched (falcate) trailing edge on the pectorals. */
  falcate: boolean;
  /** Pelvic fins: leading root, trailing root, tip, reach. */
  pelvic: [number, number, number, number];
  /** Forked caudal fin reach, or 0 when the tail is a ribbon (zebra shark). */
  caudal: number;
  dorsal: [number, number];
  secondDorsal: [number, number];
  /**
   * Hammerheads' cephalofoil: half-span, how far its tips sweep back, its depth, and the
   * notch in the middle of the front edge. All fractions of length; absent for other sharks.
   */
  head?: { span: number; sweep: number; depth: number; notch: number };
  /** null when the eyes sit somewhere else (hammerhead: on the cephalofoil tips). */
  eye: [number, number] | null;
  gills: [number, number];
  /** Skin colour multipliers (r, g, b). */
  tint: [number, number, number];
}

const SHAPES: Record<SharkKind, SharkShape> = {
  classic: {
    halfWidth: classicHalfWidth,
    pectoral: [0.15, 0.43, 0.55, 0.26],
    falcate: true,
    pelvic: [0.57, 0.65, 0.69, 0.085],
    caudal: 0.085,
    dorsal: [0.33, 0.47],
    secondDorsal: [0.71, 0.76],
    eye: [0.1, 0.14],
    gills: [0.19, 0.29],
    tint: [0.92, 0.97, 1.05],
  },
  // Slim neck under a wide, swept-back cephalofoil (drawn in sampleShark),
  // tall first dorsal, long upper tail lobe. Bronze-olive grey.
  hammerhead: {
    halfWidth: (s) => {
      if (s < 0.06) return 0.045;
      if (s < 0.3) return 0.045 + 0.061 * smoothstep(0.06, 0.3, s);
      return classicHalfWidth(s) * 0.92;
    },
    head: { span: 0.17, sweep: 0.035, depth: 0.09, notch: 0 },
    pectoral: [0.17, 0.4, 0.5, 0.22],
    falcate: true,
    pelvic: [0.56, 0.63, 0.67, 0.075],
    caudal: 0.11,
    dorsal: [0.28, 0.44],
    secondDorsal: [0.7, 0.74],
    eye: null,
    gills: [0.16, 0.26],
    tint: [0.96, 0.98, 0.9],
  },
  // Blunt, square snout on a heavy body; barred back. Warm grey-brown.
  tiger: {
    halfWidth: (s) => {
      if (s < 0.13) return 0.1 * Math.pow(Math.sin(((s / 0.13) * Math.PI) / 2), 0.45);
      if (s < 0.3) return 0.1 + 0.014 * smoothstep(0.13, 0.3, s);
      if (s < 0.84) return 0.019 + 0.095 * Math.pow(1 - (s - 0.3) / 0.54, 1.2);
      const k = (s - 0.84) / 0.16;
      return 0.019 * (1 - k) + 0.012 * Math.sin(k * Math.PI);
    },
    pectoral: [0.15, 0.42, 0.53, 0.25],
    falcate: true,
    pelvic: [0.57, 0.65, 0.69, 0.085],
    caudal: 0.095,
    dorsal: [0.33, 0.46],
    secondDorsal: [0.71, 0.75],
    eye: [0.08, 0.12],
    gills: [0.19, 0.28],
    tint: [1.02, 0.95, 0.84],
  },
  // Short rounded head, body done by half-length, then a long ribbon of a
  // tail fin. Broad rounded pectorals, spotted sandy skin.
  zebra: {
    halfWidth: (s) => {
      if (s < 0.1) return 0.075 * Math.pow(Math.sin(((s / 0.1) * Math.PI) / 2), 0.7);
      if (s < 0.28) return 0.075 + 0.025 * smoothstep(0.1, 0.28, s);
      if (s < 0.55) return 0.022 + 0.078 * Math.pow(1 - (s - 0.28) / 0.27, 1.1);
      const k = (s - 0.55) / 0.45;
      return 0.022 * (1 - k * k) + 0.012 * Math.sin(k * Math.PI);
    },
    pectoral: [0.12, 0.3, 0.36, 0.19],
    falcate: false,
    pelvic: [0.42, 0.48, 0.51, 0.065],
    caudal: 0,
    dorsal: [0.36, 0.44],
    secondDorsal: [0.49, 0.53],
    eye: [0.06, 0.09],
    gills: [0.13, 0.2],
    tint: [1.08, 0.97, 0.74],
  },
  // Great hammerhead: a broader, nearly straight-edged cephalofoil with a notch at the centre,
  // a towering sickle first dorsal (drawn long and bright from above), and a cooler slate skin.
  greathammer: {
    halfWidth: (s) => {
      if (s < 0.05) return 0.04;
      if (s < 0.3) return 0.04 + 0.07 * smoothstep(0.05, 0.3, s);
      return classicHalfWidth(s) * 0.95;
    },
    head: { span: 0.21, sweep: 0.006, depth: 0.085, notch: 0.014 },
    pectoral: [0.16, 0.38, 0.49, 0.24],
    falcate: true,
    pelvic: [0.55, 0.62, 0.67, 0.085],
    caudal: 0.13,
    dorsal: [0.24, 0.45],
    secondDorsal: [0.68, 0.74],
    eye: null,
    gills: [0.15, 0.25],
    tint: [0.86, 0.93, 1.02],
  },
  // Shortfin mako: a long conical snout, a torpedo body that narrows hard to the tail stalk,
  // and a tall crescent tail. Metallic indigo back.
  mako: {
    halfWidth: (s) => {
      if (s < 0.17) return 0.088 * Math.pow(Math.sin(((s / 0.17) * Math.PI) / 2), 1.5);
      if (s < 0.32) return 0.088 + 0.012 * smoothstep(0.17, 0.32, s);
      if (s < 0.86) return 0.014 + 0.086 * Math.pow(1 - (s - 0.32) / 0.54, 1.45);
      const k = (s - 0.86) / 0.14;
      return 0.014 * (1 - k) + 0.01 * Math.sin(k * Math.PI);
    },
    pectoral: [0.18, 0.4, 0.5, 0.21],
    falcate: true,
    pelvic: [0.58, 0.64, 0.68, 0.06],
    caudal: 0.13,
    dorsal: [0.34, 0.45],
    secondDorsal: [0.76, 0.79],
    eye: [0.11, 0.15],
    gills: [0.2, 0.3],
    tint: [0.78, 0.9, 1.2],
  },
  // Thresher: a compact body over the front half, then the upper tail lobe as a long whip
  // that's as long as the shark itself. Big eyes, long sickle pectorals, bronze-violet skin.
  thresher: {
    halfWidth: (s) => {
      if (s < 0.08) return 0.07 * Math.pow(Math.sin(((s / 0.08) * Math.PI) / 2), 0.75);
      if (s < 0.2) return 0.07 + 0.02 * smoothstep(0.08, 0.2, s);
      if (s < 0.48) return 0.012 + 0.078 * Math.pow(1 - (s - 0.2) / 0.28, 1.3);
      // The whip: thin, with a slight sickle swell before it tapers out.
      const k = (s - 0.48) / 0.52;
      return 0.012 * (1 - k) + 0.006 * Math.sin(k * Math.PI * 0.9) + 0.002;
    },
    pectoral: [0.12, 0.27, 0.36, 0.2],
    falcate: true,
    pelvic: [0.37, 0.41, 0.44, 0.045],
    caudal: 0,
    dorsal: [0.24, 0.32],
    secondDorsal: [0.45, 0.47],
    eye: [0.05, 0.1],
    gills: [0.11, 0.18],
    tint: [1.0, 0.9, 1.08],
  },
  // Nurse shark: a blunt, broad head, a heavy flattened body with both dorsals set far back,
  // rounded paddle pectorals, and a long low tail with no lower lobe. Tawny brown.
  nurse: {
    halfWidth: (s) => {
      if (s < 0.08) return 0.085 * Math.pow(Math.sin(((s / 0.08) * Math.PI) / 2), 0.4);
      if (s < 0.3) return 0.085 + 0.02 * smoothstep(0.08, 0.3, s);
      if (s < 0.72) return 0.022 + 0.083 * Math.pow(1 - (s - 0.3) / 0.42, 1.1);
      const k = (s - 0.72) / 0.28;
      return 0.022 * (1 - k * k) + 0.014 * Math.sin(k * Math.PI);
    },
    pectoral: [0.16, 0.34, 0.4, 0.17],
    falcate: false,
    pelvic: [0.45, 0.52, 0.55, 0.075],
    caudal: 0,
    dorsal: [0.5, 0.58],
    secondDorsal: [0.63, 0.69],
    eye: [0.05, 0.075],
    gills: [0.14, 0.22],
    tint: [1.1, 0.96, 0.76],
  },
};

const KINDS = Object.keys(SHAPES) as SharkKind[];

function inTriangle(
  px: number, py: number,
  ax: number, ay: number, bx: number, by: number, cx: number, cy: number,
) {
  const d1 = (px - bx) * (ay - by) - (ax - bx) * (py - by);
  const d2 = (px - cx) * (by - cy) - (bx - cx) * (py - cy);
  const d3 = (px - ax) * (cy - ay) - (cx - ax) * (py - ay);
  const neg = d1 < 0 || d2 < 0 || d3 < 0;
  const pos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(neg && pos);
}

/** Visible dark-grey cell grid, snapped to device pixels. Shared with the sidebar backdrop. */
export function paintGrid(g: CanvasRenderingContext2D, W: number, H: number, cw: number, ch: number, dpr: number) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.strokeStyle = "rgba(45, 95, 155, 0.16)";
  g.lineWidth = 1;
  g.beginPath();
  for (let c = 0; c <= Math.ceil(W / cw); c++) {
    const x = Math.round(c * cw * dpr) + 0.5;
    g.moveTo(x, 0);
    g.lineTo(x, H * dpr);
  }
  for (let r = 0; r <= Math.ceil(H / ch); r++) {
    const y = Math.round(r * ch * dpr) + 0.5;
    g.moveTo(0, y);
    g.lineTo(W * dpr, y);
  }
  g.stroke();
}

export class AsciiRenderer {
  private ctx: CanvasRenderingContext2D;
  private bg: HTMLCanvasElement;
  private bloomSprite: HTMLCanvasElement;
  private dpr = 1;
  private width = 0;
  private height = 0;
  private cw = 12;
  private ch = 18;
  private cols = 0;
  private rows = 0;
  private fontFamily = "ui-monospace, Menlo, monospace";
  private fontStr = "600 13px ui-monospace, Menlo, monospace";

  private dotKind = new Uint8Array(0); // 0 none, 1 blue, 2 green, 3 red, 4 pale
  private dotPhase = new Float32Array(0);
  private dotFreq = new Float32Array(0);
  private energy = new Float32Array(0);
  private energyTmp = new Float32Array(0);
  private heat = new Float32Array(0);
  private heatActive = false;
  private bucketOf = new Uint8Array(0);
  private bucketOrder = new Int32Array(0);
  private bucketCounts = new Int32Array(DOT_RGB.length * ALPHA_LEVELS + 1);
  private bucketStarts = new Int32Array(DOT_RGB.length * ALPHA_LEVELS + 1);
  private bucketCursor = new Int32Array(DOT_RGB.length * ALPHA_LEVELS + 1);
  private sinCol = new Float32Array(0);
  private sinRow = new Float32Array(0);
  private dotStyles: string[] = [];

  private sharkFlag = new Uint8Array(0);
  private sharkShade = new Float32Array(0);
  private sharkKey = new Uint32Array(0);
  private sharkDepth = new Float32Array(0);
  private sharkKind = new Uint8Array(0);
  /** Compact list of cells touched by sharks this frame so drawSharks skips empty water. */
  private activeSharkCells = new Int32Array(0);
  private activeSharkCount = 0;
  private glowCells = new Int32Array(0);
  private glowGlyphs: string[] = [];
  /** Cells darkened by a shark's shadow on the seabed. */
  private sharkShadow = new Uint8Array(0);
  private spine = new Float32Array(SHARK_NODES * 2);
  private arc = new Float32Array(SHARK_NODES);
  private segSx = new Float32Array(SHARK_NODES - 1);
  private segSy = new Float32Array(SHARK_NODES - 1);
  private segLen = new Float32Array(SHARK_NODES - 1);
  private segInvLen2 = new Float32Array(SHARK_NODES - 1);
  private arcTotal = 1;
  private shape = SHAPES.classic;
  private sharkId = 0;
  private finTipLeft = 0;
  private finTipRight = 0;
  // Scratch outputs of sampleShark(), to avoid allocating per sample.
  private hitFlag = 0;
  private hitShade = 0;
  private hitS = 0;
  private hitV = 0;
  private hitDist = 0;
  private hitHalfW = 0;
  // Precomputed tile fill strings per species (64 brightness levels) to avoid per-cell allocations.
  private tilePalettes: string[][] = [];

  /** Cells holding a fish this frame (frame stamp); dots skip them. */
  private fishStamp = new Uint32Array(0);
  private frameId = 0;
  /** Fish cells bucketed by brightness, so each bucket is one fillStyle. */
  private fishBuckets: number[][] = FISH_ALPHAS.map(() => []);
  private fishStyles = FISH_ALPHAS.map((a) => `rgba(186,230,253,${Math.min(1, a * 1.3).toFixed(3)})`);

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("2D canvas unavailable");
    this.ctx = ctx;
    this.bg = document.createElement("canvas");

    // Pre-render shark volumetric bloom once onto an offscreen sprite (fast GPU blit per frame)
    this.bloomSprite = document.createElement("canvas");
    this.bloomSprite.width = 256;
    this.bloomSprite.height = 256;
    const bgCtx = this.bloomSprite.getContext("2d");
    if (bgCtx) {
      const bloom = bgCtx.createRadialGradient(128, 128, 0, 128, 128, 128);
      bloom.addColorStop(0, "rgba(56, 189, 248, 0.32)");
      bloom.addColorStop(0.35, "rgba(14, 165, 233, 0.18)");
      bloom.addColorStop(0.7, "rgba(30, 64, 175, 0.06)");
      bloom.addColorStop(1, "rgba(2, 6, 23, 0)");
      bgCtx.fillStyle = bloom;
      bgCtx.fillRect(0, 0, 256, 256);
    }

    for (let c = 0; c < DOT_RGB.length; c++) {
      const [r, g, b] = DOT_RGB[c];
      for (let l = 0; l < ALPHA_LEVELS; l++) {
        const a = (DOT_BASE_ALPHA[c] * (l + 1)) / ALPHA_LEVELS;
        this.dotStyles.push(`rgba(${r},${g},${b},${a.toFixed(3)})`);
      }
    }

    for (const kind of KINDS) {
      const [tr, tg, tb] = SHAPES[kind].tint;
      const pal: string[] = new Array(64);
      for (let lv = 0; lv < 64; lv++) {
        const level = (lv / 63) * 235;
        const r = Math.min(255, Math.round(level * 0.16 * tr));
        const g = Math.min(255, Math.round(level * 0.48 * tg + 14));
        const b = Math.min(255, Math.round(level * 0.95 * tb + 36));
        pal[lv] = `rgb(${r},${g},${b})`;
      }
      this.tilePalettes.push(pal);
    }
  }

  get cellWidth() {
    return this.cw;
  }

  get cellHeight() {
    return this.ch;
  }

  setFontFamily(family: string) {
    if (family) {
      this.fontFamily = family;
      this.fontStr = `600 ${Math.round(this.ch * 0.74)}px ${this.fontFamily}`;
    }
  }

  resize(width: number, height: number, dpr: number) {
    const prevCols = this.cols;
    const prevRows = this.rows;
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.cw = clamp(Math.round(width / 124), 8, 13);
    this.ch = Math.round(this.cw * 1.45);
    this.cols = Math.ceil(width / this.cw);
    this.rows = Math.ceil(height / this.ch);
    this.fontStr = `600 ${Math.round(this.ch * 0.74)}px ${this.fontFamily}`;

    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.bg.width = this.canvas.width;
    this.bg.height = this.canvas.height;

    const n = this.cols * this.rows;
    if (this.cols !== prevCols || this.rows !== prevRows) {
      this.dotKind = new Uint8Array(n);
      this.dotPhase = new Float32Array(n);
      this.dotFreq = new Float32Array(n);
      this.energy = new Float32Array(n);
      this.energyTmp = new Float32Array(n);
      this.heat = new Float32Array(n);
      this.heatActive = false;
      this.bucketOf = new Uint8Array(n);
      this.bucketOrder = new Int32Array(n);
      this.sinCol = new Float32Array(this.cols);
      this.sinRow = new Float32Array(this.rows);
      this.sharkFlag = new Uint8Array(n);
      this.sharkShade = new Float32Array(n);
      this.sharkKey = new Uint32Array(n);
      this.sharkDepth = new Float32Array(n);
      this.sharkKind = new Uint8Array(n);
      this.activeSharkCells = new Int32Array(n);
      this.glowCells = new Int32Array(n);
      this.sharkShadow = new Uint8Array(n);
      this.fishStamp = new Uint32Array(n);
    }

    for (let i = 0; i < n; i++) {
      const col = i % this.cols;
      const row = (i / this.cols) | 0;
      // Ambient pale cyan/blue stardust dots (~3.5% density)
      const r = hash3(col, row, 19);
      this.dotKind[i] = r < 0.035 ? 4 : 0;
      this.dotPhase[i] = hash3(col, row, 23) * Math.PI * 2;
      this.dotFreq[i] = 0.3 + hash3(col, row, 37) * 1.1;
    }
    this.paintBackground();
  }

  private paintBackground() {
    const g = this.bg.getContext("2d");
    if (!g) return;
    const { width: W, height: H, dpr, cw, ch } = this;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const grad = g.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.5, Math.hypot(W, H) * 0.72);
    grad.addColorStop(0, "#08152e");
    grad.addColorStop(0.5, "#040916");
    grad.addColorStop(1, "#010308");
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
    paintGrid(g, W, H, cw, ch, dpr);
  }

  render(world: World, dt: number) {
    const { ctx, dpr, cols } = this;
    if (cols === 0) return;
    const t = world.time;

    this.consumeEvents(world);
    this.rasterizeSharks(world.sharks, t);
    this.depositWake(world);
    this.diffuse(dt);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.bg, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Luminous volumetric bloom behind each swimming shark via pre-rendered sprite
    const sprite = this.bloomSprite;
    for (const shark of world.sharks) {
      if (shark.nodes.length >= 6) {
        const sx = shark.nodes[4];
        const sy = shark.nodes[5];
        if (Number.isFinite(sx) && Number.isFinite(sy)) {
          const rad = Math.max(90, shark.length * 0.85);
          ctx.drawImage(sprite, sx - rad, sy - rad, rad * 2, rad * 2);
        }
      }
    }

    this.markFish(world);
    this.drawDots(t);

    ctx.font = this.fontStr;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (this.heatActive) this.drawHeat();
    this.drawFish();
    this.drawSharks(t);
  }

  // ── simulation → field ──────────────────────────────────────────────

  private cellIndex(x: number, y: number) {
    const c = Math.floor(x / this.cw);
    const r = Math.floor(y / this.ch);
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return -1;
    return r * this.cols + c;
  }

  private stamp(field: Float32Array, x: number, y: number, radius: number, amount: number) {
    const c0 = Math.floor(x / this.cw);
    const r0 = Math.floor(y / this.ch);
    for (let r = r0 - radius; r <= r0 + radius; r++) {
      for (let c = c0 - radius; c <= c0 + radius; c++) {
        if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) continue;
        const d = Math.hypot(c - c0, (r - r0) * 1.4);
        if (d > radius + 0.5) continue;
        const i = r * this.cols + c;
        field[i] = Math.min(1.6, field[i] + amount * (1 - d / (radius + 1)));
      }
    }
  }

  private consumeEvents(world: World) {
    for (const e of world.events) {
      if (e.kind === "eat") {
        this.stamp(this.heat, e.x, e.y, 2, 1);
        this.heatActive = true;
        this.stamp(this.energy, e.x, e.y, 3, 0.9);
      } else {
        this.stamp(this.energy, e.x, e.y, 6, 1.4);
      }
    }
    world.events.length = 0;
  }

  private depositWake(world: World) {
    const { energy } = this;
    for (const f of world.fish) {
      if (!f.alive) continue;
      const i = this.cellIndex(f.x, f.y);
      if (i >= 0) energy[i] = Math.min(1.6, energy[i] + 0.012 + f.alarm * 0.03);
    }
    for (const sh of world.sharks) {
      // The tail sweeps the most water.
      for (let k = SHARK_NODES - 6; k < SHARK_NODES; k++) {
        const i = this.cellIndex(sh.nodes[k * 2], sh.nodes[k * 2 + 1]);
        if (i >= 0) energy[i] = Math.min(1.6, energy[i] + 0.05 + sh.speed * 0.0012);
      }
    }
    if (world.pointer.active) {
      this.stamp(energy, world.pointer.x, world.pointer.y, 1, 0.08);
    }
  }

  /** Blur + decay so wakes spread out like ripples and fade. */
  private diffuse(dt: number) {
    const { cols, rows, energy, energyTmp: tmp, heat } = this;
    const decay = Math.exp(-dt * 1.5) * 0.125;

    // Fast branchless interior loop
    const rMax = rows - 1;
    const cMax = cols - 1;
    for (let r = 1; r < rMax; r++) {
      const rowOff = r * cols;
      for (let c = 1; c < cMax; c++) {
        const i = rowOff + c;
        const sum = energy[i] * 4 + energy[i - 1] + energy[i + 1] + energy[i - cols] + energy[i + cols];
        tmp[i] = sum > 0.0005 ? sum * decay : 0;
      }
    }
    // Top & bottom border rows
    for (let c = 0; c < cols; c++) {
      const l0 = c > 0 ? energy[c - 1] : energy[c];
      const r0 = c < cMax ? energy[c + 1] : energy[c];
      const d0 = rows > 1 ? energy[c + cols] : energy[c];
      tmp[c] = (energy[c] * 5 + l0 + r0 + d0) * decay;

      const b = rMax * cols + c;
      const lb = c > 0 ? energy[b - 1] : energy[b];
      const rb = c < cMax ? energy[b + 1] : energy[b];
      const ub = rows > 1 ? energy[b - cols] : energy[b];
      tmp[b] = (energy[b] * 5 + lb + rb + ub) * decay;
    }
    // Left & right border columns
    for (let r = 1; r < rMax; r++) {
      const lIdx = r * cols;
      tmp[lIdx] = (energy[lIdx] * 5 + energy[lIdx + 1] + energy[lIdx - cols] + energy[lIdx + cols]) * decay;

      const rIdx = lIdx + cMax;
      tmp[rIdx] = (energy[rIdx] * 5 + energy[rIdx - 1] + energy[rIdx - cols] + energy[rIdx + cols]) * decay;
    }

    this.energy = tmp;
    this.energyTmp = energy;

    if (this.heatActive) {
      const heatDecay = Math.exp(-dt * 2.2);
      let any = false;
      for (let i = 0; i < heat.length; i++) {
        const v = heat[i];
        if (v > 0.005) {
          const next = v * heatDecay;
          heat[i] = next;
          if (next >= 0.08) any = true;
        } else if (v !== 0) {
          heat[i] = 0;
        }
      }
      this.heatActive = any;
    }
  }

  // ── sharks ──────────────────────────────────────────────────────────

  /**
   * Classify one point against the current shark (spine/arc/segments already built).
   * Body coordinates: s along the spine (0 snout → 1 tail), v across it.
   * Writes hit* fields and returns whether the point is on the shark.
   */
  private sampleShark(px: number, py: number, L: number) {
    const { spine, arc, segSx, segSy, segLen, segInvLen2 } = this;
    const segCount = SHARK_NODES - 1;
    let best = Infinity;
    let bestK = 0;
    let bestU = 0;

    // Pure squared-distance projection: zero Math.sqrt inside the loop
    for (let k = 0; k < segCount; k++) {
      const ax = spine[k * 2];
      const ay = spine[k * 2 + 1];
      const sx = segSx[k];
      const sy = segSy[k];
      let u = ((px - ax) * sx + (py - ay) * sy) * segInvLen2[k];
      if (u < 0) u = 0;
      else if (u > 1) u = 1;
      const dx = px - (ax + sx * u);
      const dy = py - (ay + sy * u);
      const d2 = dx * dx + dy * dy;
      if (d2 < best) {
        best = d2;
        bestK = k;
        bestU = u;
      }
    }

    const ax = spine[bestK * 2];
    const ay = spine[bestK * 2 + 1];
    const sx = segSx[bestK];
    const sy = segSy[bestK];
    const len = segLen[bestK];
    const a = Math.sqrt(best);
    const s = (arc[bestK] + bestU * len) / this.arcTotal;
    const bestSign = sx * (py - ay) - sy * (px - ax) >= 0 ? 1 : -1;
    const bestNx = (-sy / len) * bestSign;
    const bestNy = (sx / len) * bestSign;

    const u = s * L;
    const shape = this.shape;
    const w = shape.halfWidth(s) * L;
    this.hitDist = a;
    this.hitHalfW = w;
    this.hitS = s;
    this.hitV = a * bestSign;

    const head = shape.head;
    if (head && u < L * (head.sweep + head.depth + head.notch)) {
      const span = L * head.span;
      const r = a / span;
      const front = L * head.sweep * r * r + L * head.notch * Math.max(0, 1 - r / 0.14);
      const depth = L * head.depth * (1 - 0.2 * r * r * r * r);
      if (r <= 1 && u >= front && u <= front + depth) {
        this.hitFlag = r > 0.84 ? FLAG_EYE : FLAG_BODY;
        this.hitShade = r > 0.84 ? 0 : 0.62 - 0.2 * r + (u < front + L * 0.012 ? 0.1 : 0);
        return true;
      }
    }

    if (a <= w) {
      const across = a / (w || 1);
      const facing = (bestNx * -0.6 + bestNy * -0.8) * across;
      let shade = 0.58 - across * across * 0.42 + facing * 0.26;
      let flag = FLAG_BODY;
      if (s > shape.dorsal[0] && s < shape.dorsal[1] && across < 0.3) {
        flag = FLAG_RIDGE;
        shade = 1;
      } else if (s > shape.secondDorsal[0] && s < shape.secondDorsal[1] && across < 0.4) {
        shade = Math.max(shade, 0.82);
      } else if (shape.eye && s > shape.eye[0] && s < shape.eye[1] && across > 0.6) {
        flag = FLAG_EYE;
        shade = 0;
      } else if (s > shape.gills[0] && s < shape.gills[1] && across > 0.58) {
        if (Math.floor(((s - shape.gills[0]) / (shape.gills[1] - shape.gills[0])) * 5) % 2 === 0) shade *= 0.45;
      } else if (s < 0.05) {
        shade = Math.max(shade, 0.7);
      } else if (shape === SHAPES.zebra && s > 0.08 && s < 0.55 && (across < 0.1 || Math.abs(across - 0.6) < 0.08)) {
        shade = Math.max(shade, 0.8);
      } else if (this.marked(s, a * bestSign, L, across)) {
        flag = FLAG_MARK;
      }
      this.hitFlag = flag;
      this.hitShade = shade;
      return true;
    }

    const tip = bestSign > 0 ? this.finTipRight : this.finTipLeft;
    const [p0, p1, p2] = shape.pectoral;
    if (
      inTriangle(u, a, L * p0, 0, L * p1, 0, L * p2, tip) &&
      !(shape.falcate && inTriangle(u, a, L * p1, 0, L * (p1 + (p2 - p1) * 0.33), tip * 0.55, L * p2, tip))
    ) {
      this.hitFlag = this.marked(s, a * bestSign, L, 0) ? FLAG_MARK : FLAG_FIN;
      this.hitShade = 0.38 + 0.22 * (1 - clamp(a / tip, 0, 1));
      return true;
    }
    const [v0, v1, v2, vr] = shape.pelvic;
    if (
      inTriangle(u, a, L * v0, 0, L * v1, 0, L * v2, L * vr) ||
      (shape.caudal > 0 && inTriangle(u, a, L * 0.86, 0, L * 0.95, 0, L, L * shape.caudal))
    ) {
      this.hitFlag = FLAG_FIN;
      this.hitShade = 0.36;
      return true;
    }
    return false;
  }

  /** Whether a body point (s along, v across) falls on a dark marking. */
  private marked(s: number, v: number, L: number, across: number) {
    if (this.shape === SHAPES.tiger) {
      // Wavy vertical bars over the back half, fading out toward the head.
      if (s < 0.2 || s > 0.9 || across > 0.85) return false;
      const wobble = 0.35 * Math.sin((v / L) * 25 + s * 5);
      const bar = Math.sin(s * Math.PI * 2 * 9 + wobble);
      return bar > 0.65 - 0.5 * smoothstep(0.2, 0.42, s) + 0.4 * smoothstep(0.8, 0.9, s);
    }
    if (this.shape === SHAPES.zebra) {
      // Leopard spots on a jittered grid, so they ride along with the skin.
      if (s < 0.07) return false;
      const gu = (s * L) / (L * 0.06);
      const gv = v / (L * 0.045);
      const cu = Math.floor(gu);
      const cv = Math.floor(gv);
      const jx = hash3(cu, cv, this.sharkId) * 0.5 + 0.25;
      const jy = hash3(cu, cv, this.sharkId + 11) * 0.5 + 0.25;
      return (gu - cu - jx) ** 2 + (gv - cv - jy) ** 2 < 0.08;
    }
    return false;
  }

  /**
   * Build a smooth, undulating render spine from the sim spine, then
   * supersample every cell in the shark's bounding box against the shape.
   * Fully covered cells become solid skin; partial cells become edge glyphs.
   */
  private rasterizeSharks(sharks: Shark[], t: number) {
    const {
      sharkFlag,
      sharkShade,
      sharkKey,
      sharkDepth,
      sharkKind,
      sharkShadow,
      activeSharkCells,
      spine,
      arc,
      segSx,
      segSy,
      segLen,
      segInvLen2,
      cw,
      ch,
      cols,
      rows,
    } = this;

    // Clear only cells touched last frame (or full fill when shadow shifts)
    sharkFlag.fill(0);
    sharkShadow.fill(0);
    let activeCount = 0;

    const halfCellDiag = 0.55 * Math.hypot(cw, ch);
    const flickerTick = Math.floor(t * 6);

    for (const sh of sharks) {
      const L = sh.length;
      const N = SHARK_NODES;
      const n = sh.nodes;
      const swim = clamp(sh.speed / 60, 0.4, 1.4);
      const shape = SHAPES[sh.kind];
      this.shape = shape;
      this.sharkId = sh.id;
      const kindIndex = KINDS.indexOf(sh.kind);

      // Travelling body wave, growing toward the tail.
      for (let k = 0; k < N; k++) {
        const s = k / (N - 1);
        const a = Math.max(0, k - 1);
        const b = Math.min(N - 1, k + 1);
        let tx = n[a * 2] - n[b * 2];
        let ty = n[a * 2 + 1] - n[b * 2 + 1];
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl;
        ty /= tl;
        const amp = L * 0.05 * (0.1 + 0.9 * Math.pow(s, 1.8)) * swim;
        const off = amp * Math.sin(sh.phase - s * 5.2);
        spine[k * 2] = n[k * 2] - ty * off;
        spine[k * 2 + 1] = n[k * 2 + 1] + tx * off;
      }

      // Precompute spine segments & arc lengths once per shark
      arc[0] = 0;
      for (let k = 0; k < N - 1; k++) {
        const sx = spine[(k + 1) * 2] - spine[k * 2];
        const sy = spine[(k + 1) * 2 + 1] - spine[k * 2 + 1];
        const len2 = sx * sx + sy * sy || 1;
        const len = Math.sqrt(len2);
        segSx[k] = sx;
        segSy[k] = sy;
        segLen[k] = len;
        segInvLen2[k] = 1 / len2;
        arc[k + 1] = arc[k] + len;
      }
      this.arcTotal = arc[N - 1] || 1;

      // Bank into turns: the inside fin foreshortens, the outside one spreads.
      const bank = clamp(sh.turn * 0.45, -0.35, 0.35);
      const flex = 1 + 0.06 * Math.sin(sh.phase * 0.5);
      const reachFin = shape.pectoral[3];
      this.finTipRight = L * reachFin * flex * (1 - bank);
      this.finTipLeft = L * reachFin * flex * (1 + bank);
      const maxFinReach = Math.max(this.finTipLeft, this.finTipRight);
      const headReach = shape.head ? L * shape.head.span : 0;
      const headEndS = shape.head ? shape.head.sweep + shape.head.depth + shape.head.notch + 0.06 : 0;
      const pecStartS = shape.pectoral[0] - 0.05;
      const pecEndS = shape.pectoral[2] + 0.06;
      const pelStartS = shape.pelvic[0] - 0.05;
      const pelEndS = shape.pelvic[2] + 0.06;
      const pelReach = L * shape.pelvic[3];
      const caudalReach = L * shape.caudal;

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (let k = 0; k < N; k++) {
        const sx = spine[k * 2];
        const sy = spine[k * 2 + 1];
        if (sx < minX) minX = sx;
        if (sx > maxX) maxX = sx;
        if (sy < minY) minY = sy;
        if (sy > maxY) maxY = sy;
      }
      const reach = Math.max(L * 0.34, maxFinReach + halfCellDiag);
      const c0 = Math.max(0, Math.floor((minX - reach) / cw));
      const c1 = Math.min(cols - 1, Math.floor((maxX + reach) / cw));
      const r0 = Math.max(0, Math.floor((minY - reach) / ch));
      const r1 = Math.min(rows - 1, Math.floor((maxY + reach) / ch));
      if (c0 > c1 || r0 > r1) continue;

      const shadowDc = Math.round((L * 0.035) / cw) + 1;
      const shadowDr = Math.round((L * 0.02) / ch) + 1;

      for (let r = r0; r <= r1; r++) {
        const y = r * ch;
        const cy = y + ch * 0.5;
        const rowOff = r * cols;
        for (let c = c0; c <= c1; c++) {
          const x = c * cw;
          const centerHit = this.sampleShark(x + cw * 0.5, cy, L);
          const dist = this.hitDist;
          const s = this.hitS;

          if (!centerHit) {
            // Tight local rejection: skip all 4 subsamples when clearly outside body & local fins
            let localMax = this.hitHalfW;
            if (headReach > localMax && s < headEndS) localMax = headReach;
            if (s >= pecStartS && s <= pecEndS && maxFinReach > localMax) localMax = maxFinReach;
            if (s >= pelStartS && s <= pelEndS && pelReach > localMax) localMax = pelReach;
            if (s > 0.8 && caudalReach > localMax) localMax = caudalReach;
            if (dist > localMax + halfCellDiag) continue;
          }

          const flag = this.hitFlag;
          const shade = this.hitShade;
          const v = this.hitV;
          const halfW = this.hitHalfW;

          let hits: number;
          // Deep interior fast path: all 4 subsamples are guaranteed inside body
          if (centerHit && flag !== FLAG_FIN && dist + halfCellDiag <= halfW && s > 0.06 && s < 0.94) {
            hits = 5;
          } else {
            hits = centerHit ? 1 : 0;
            for (let k = 0; k < SUBSAMPLES.length; k += 2) {
              if (this.sampleShark(x + SUBSAMPLES[k] * cw, y + SUBSAMPLES[k + 1] * ch, L)) hits++;
            }
          }
          if (hits === 0) continue;
          const coverage = hits * 0.2;

          const i = rowOff + c;
          if (sharkFlag[i] === 0) {
            activeSharkCells[activeCount++] = i;
          }
          // Body-anchored key so each glyph rides along with the skin.
          const key = (hash3(Math.round(s * 52), Math.round(v / (cw * 0.9)), sh.id) * 4294967295) >>> 0;
          sharkKey[i] = key;
          sharkDepth[i] = sh.depth;
          sharkKind[i] = kindIndex;

          if (centerHit && coverage >= 0.6) {
            sharkFlag[i] = flag;
            const flicker = (hash3(c, r, flickerTick) - 0.5) * 0.06;
            sharkShade[i] = clamp(shade + flicker, 0, 1);
            const sc = c + shadowDc;
            const sr = r + shadowDr;
            if (sc < cols && sr < rows) sharkShadow[sr * cols + sc] = 1;
          } else {
            sharkFlag[i] = FLAG_EDGE;
            sharkShade[i] = coverage;
          }
        }
      }
    }
    this.activeSharkCount = activeCount;
  }

  private drawSharks(t: number) {
    const {
      ctx,
      cols,
      cw,
      ch,
      sharkFlag,
      sharkShade,
      sharkKey,
      sharkDepth,
      sharkKind,
      activeSharkCells,
      activeSharkCount,
      glowCells,
      glowGlyphs,
      tilePalettes,
    } = this;

    const halfW = cw * 0.5;
    const halfH = ch * 0.5 + 1;
    const tileW = cw - 1;
    const tileH = ch - 1;
    const timeTick = t * 2.4;
    let glowCount = 0;

    // Pass 1: all tiles + non-glowing glyphs (zero ctx.save/restore, zero shadowBlur toggling)
    for (let idx = 0; idx < activeSharkCount; idx++) {
      const i = activeSharkCells[idx];
      const flag = sharkFlag[i];
      if (!flag) continue;
      const col = i % cols;
      const row = (i / cols) | 0;
      const x = col * cw;
      const y = row * ch;
      const key = sharkKey[i];
      const shade = sharkShade[i];

      // Colours re-roll on a staggered clock so the hide shimmers.
      const tick = Math.floor(timeTick + (key % 997) / 97);
      const roll = hash3(key, tick, 7);

      if (flag === FLAG_EDGE) {
        const set = shade >= 0.5 ? EDGE_HEAVY : EDGE_LIGHT;
        ctx.fillStyle =
          roll < 0.1
            ? ACCENTS[key % ACCENTS.length]
            : roll < 0.25
            ? "#bae6fd"
            : "#38bdf8";
        ctx.fillText(set[(key >>> 8) % set.length], x + halfW, y + halfH);
        continue;
      }

      const dim = 0.7 + 0.3 * sharkDepth[i];
      let level: number;
      let glyph: string;
      if (flag === FLAG_RIDGE) {
        level = 230;
        glyph = RIDGE_GLYPHS[(key >>> 8) % RIDGE_GLYPHS.length];
      } else if (flag === FLAG_EYE) {
        level = 16;
        glyph = "•";
      } else if (flag === FLAG_MARK) {
        level = 32 + shade * 28;
        glyph = MARK_GLYPHS[(key >>> 8) % MARK_GLYPHS.length];
      } else if (flag === FLAG_FIN) {
        level = 45 + shade * 125;
        glyph = FIN_GLYPHS[(key >>> 8) % FIN_GLYPHS.length];
      } else {
        level = 50 + shade * 165;
        const jitter = ((key >>> 4) % 3) - 1;
        glyph = SKIN_RAMP[clamp(Math.floor((1 - shade) * 8.99) + jitter, 0, SKIN_RAMP.length - 1)];
      }
      level *= dim;

      // Cached tile palette lookup (zero string allocations)
      const palIdx = clamp(Math.round((level / 235) * 63), 0, 63);
      ctx.fillStyle = tilePalettes[sharkKind[i]][palIdx];
      ctx.fillRect(x + 1, y + 1, tileW, tileH);

      if (flag === FLAG_EYE || flag === FLAG_RIDGE) {
        glowCells[glowCount] = i;
        glowGlyphs[glowCount] = glyph;
        glowCount++;
        continue;
      }

      let color: string;
      if (flag === FLAG_MARK) {
        color = "#0284c7";
      } else if (roll < 0.1) {
        color = ACCENTS[key % ACCENTS.length];
      } else if (roll < 0.22) {
        color = "#ffffff";
      } else {
        color = shade > 0.5 ? "#cffafe" : "#38bdf8";
      }
      ctx.fillStyle = color;
      ctx.fillText(glyph, x + halfW, y + halfH);
    }

    // Pass 2: single batched shadow pass for glowing eyes & dorsal ridges
    if (glowCount > 0) {
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "rgba(56, 189, 248, 0.92)";
      ctx.shadowBlur = 8;
      for (let g = 0; g < glowCount; g++) {
        const i = glowCells[g];
        const col = i % cols;
        const row = (i / cols) | 0;
        ctx.fillText(glowGlyphs[g], col * cw + halfW, row * ch + halfH);
      }
      ctx.shadowBlur = 0;
      ctx.shadowColor = "transparent";
    }
  }

  // ── fish, dots, heat ────────────────────────────────────────────────

  /**
   * Snap each fish to a cell and bucket it by brightness: far fish are dim,
   * near fish brighter, and turning or panicking fish glint. Nearer fish
   * claim a cell first when two land in the same one.
   */
  private markFish(world: World) {
    const { fishStamp, fishBuckets, sharkFlag } = this;
    const frame = ++this.frameId;
    for (const bucket of fishBuckets) bucket.length = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (const f of world.fish) {
        if (!f.alive || (f.depth > 0.78 ? 0 : 1) !== pass) continue;
        const i = this.cellIndex(f.x, f.y);
        if (i < 0 || fishStamp[i] === frame || sharkFlag[i]) continue;
        fishStamp[i] = frame;
        const glint = clamp(Math.abs(f.turn) / 3.5, 0, 1);
        const v = 0.3 + (0.4 * (f.depth - 0.55)) / 0.45 + 0.3 * Math.max(glint, f.alarm);
        fishBuckets[clamp(Math.floor(v * FISH_ALPHAS.length), 0, FISH_ALPHAS.length - 1)].push(i);
      }
    }
  }

  private drawFish() {
    const { ctx, cw, ch, cols, fishBuckets } = this;
    for (let b = 0; b < fishBuckets.length; b++) {
      const bucket = fishBuckets[b];
      if (!bucket.length) continue;
      ctx.fillStyle = this.fishStyles[b];
      for (const i of bucket) {
        ctx.fillText("-", (i % cols) * cw + cw / 2, ((i / cols) | 0) * ch + ch / 2 + 1);
      }
    }
  }

  private drawHeat() {
    const { ctx, heat, cols, cw, ch } = this;
    for (let i = 0; i < heat.length; i++) {
      const h = heat[i];
      if (h < 0.08) continue;
      const col = i % cols;
      const row = (i / cols) | 0;
      ctx.fillStyle = h > 0.5 ? `rgba(255,120,60,${h.toFixed(2)})` : `rgba(220,40,40,${(h * 1.6).toFixed(2)})`;
      ctx.fillText(h > 0.6 ? "*" : "·", col * cw + cw / 2, row * ch + ch / 2 + 1);
    }
  }

  /**
   * Every cell's dot twinkles on its own clock, is modulated by slow
   * caustic light bands, and flares cyan where the wake field is strong.
   * Dots are bucketed by colour/alpha so each bucket is one fillStyle.
   */
  private drawDots(t: number) {
    const {
      ctx,
      cols,
      rows,
      cw,
      ch,
      dotKind,
      dotPhase,
      dotFreq,
      energy,
      sharkFlag,
      sharkShadow,
      fishStamp,
      frameId,
      bucketOf,
      bucketOrder,
      bucketCounts,
      bucketStarts,
      bucketCursor,
      sinCol,
      sinRow,
    } = this;
    const n = cols * rows;
    const SKIP = bucketCounts.length - 1;
    bucketCounts.fill(0);

    // Precompute caustic trig once per column/row instead of per cell
    const tCol = t * 0.35;
    for (let c = 0; c < cols; c++) sinCol[c] = Math.sin(c * 0.11 + tCol);
    const tRow = t * 0.27;
    for (let r = 0; r < rows; r++) sinRow[r] = Math.sin(r * 0.17 - tRow);

    for (let i = 0; i < n; i++) {
      const e = energy[i];
      const kind = dotKind[i];
      if (sharkFlag[i] || fishStamp[i] === frameId || (kind === 0 && e < 0.12)) {
        bucketOf[i] = SKIP;
        continue;
      }
      let bucket: number;
      if (e > 0.12) {
        const level = clamp(Math.floor(e * 5), 0, ALPHA_LEVELS - 1);
        bucket = WAKE * ALPHA_LEVELS + level;
      } else {
        const col = i % cols;
        const row = (i / cols) | 0;
        const twinkle = 0.5 + 0.5 * Math.sin(t * dotFreq[i] + dotPhase[i]);
        const caustic = 0.85 + 0.15 * sinCol[col] * sinRow[row];
        let v = clamp((0.55 + 0.45 * twinkle) * caustic + e * 2, 0, 1);
        if (sharkShadow[i]) v *= 0.2;
        bucket = (kind - 1) * ALPHA_LEVELS + clamp(Math.floor(v * ALPHA_LEVELS), 0, ALPHA_LEVELS - 1);
      }
      bucketOf[i] = bucket;
      bucketCounts[bucket]++;
    }

    // Counting sort cells by bucket using pre-allocated buffers (zero GC allocations)
    bucketStarts[0] = 0;
    bucketCursor[0] = 0;
    for (let b = 1; b < bucketCounts.length; b++) {
      const s = bucketStarts[b - 1] + bucketCounts[b - 1];
      bucketStarts[b] = s;
      bucketCursor[b] = s;
    }
    for (let i = 0; i < n; i++) {
      const b = bucketOf[i];
      if (b !== SKIP) bucketOrder[bucketCursor[b]++] = i;
    }

    const small = Math.max(2, Math.round(cw * 0.19));
    const large = small + 1;
    const offXSmall = cw * 0.66 - small * 0.5;
    const offYSmall = ch * 0.64 - small * 0.5;
    const offXLarge = cw * 0.66 - large * 0.5;
    const offYLarge = ch * 0.64 - large * 0.5;

    for (let b = 0; b < SKIP; b++) {
      const count = bucketCounts[b];
      if (!count) continue;
      ctx.fillStyle = this.dotStyles[b];
      const isWake = b >= WAKE * ALPHA_LEVELS;
      const size = isWake ? large : small;
      const ox = isWake ? offXLarge : offXSmall;
      const oy = isWake ? offYLarge : offYSmall;
      const start = bucketStarts[b];
      const end = start + count;
      for (let k = start; k < end; k++) {
        const i = bucketOrder[k];
        const col = i % cols;
        const row = (i / cols) | 0;
        ctx.fillRect(Math.round(col * cw + ox), Math.round(row * ch + oy), size, size);
      }
    }
  }
}
