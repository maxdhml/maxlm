import React, { useEffect, useRef, useState } from "react";
import "../styles/AsciiWorlds.css";
import { OceanEngine, type SharkSpec } from "./ascii-sharks";

// ============================================================================
// SHARED STRICT ORTHOGONAL GRID SETTINGS
// ============================================================================
const CELL_SIZE = 12; // Base cell dimension in CSS pixels for crisp grid alignment

export type HabitatType = "butterfly" | "jellyfish" | "dragonfly" | "koi" | "sharks";

interface AsciiWorldsProps {
  defaultHabitat?: HabitatType;
  showSwitcher?: boolean;
}

// ----------------------------------------------------------------------------
// BUTTERFLY SPECIES & ANIMATION DEFINITIONS
// ----------------------------------------------------------------------------
interface ButterflyPixel {
  dx: number;
  dy: number;
  color: string;
  glyph: string;
  tier: number; // 4: core/white, 3: electric cyan, 2: sapphire, 1: violet, 0: dark
}

interface ButterflyFrame {
  pixels: ButterflyPixel[];
}

interface ButterflySpeciesDef {
  name: string;
  frames: ButterflyFrame[];
  widthCells: number;
  heightCells: number;
  baseAlpha: number;
  flapInterval: number; // seconds per frame step
}

interface ButterflyInstance {
  id: number;
  speciesIdx: number;
  // Position in grid coordinates (fractional accumulator)
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseSpeed: number;
  heading: number;
  headingMode: number; // 0: up, 1: right, 2: down, 3: left
  // Animation state
  frame: number;
  frameTimer: number;
  isGliding: boolean;
  glideTimer: number;
  flapCount: number;
  targetFlaps: number;
  wanderTimer: number;
  startleTimer: number;
  trailCooldown: number;
  bloomRadius: number;
  scaleTier: number; // 0: foreground hero, 1: midground, 2: background
}

// ----------------------------------------------------------------------------
// JELLYFISH DEFINITION
// ----------------------------------------------------------------------------
interface JellyTentacleNode {
  x: number;
  y: number;
}

interface JellyInstance {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radiusCells: number;
  pulsePhase: number;
  pulseSpeed: number;
  tentacles: JellyTentacleNode[][];
  color: string;
  accentColor: string;
  alpha: number;
}

// ----------------------------------------------------------------------------
// DRAGONFLY DEFINITION
// ----------------------------------------------------------------------------
interface DragonflyInstance {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  hoverTimer: number;
  wingPhase: number;
  bodyLength: number;
  color: string;
  alpha: number;
}

// ----------------------------------------------------------------------------
// KOI DEFINITION
// ----------------------------------------------------------------------------
interface KoiSegment {
  x: number;
  y: number;
}

interface KoiInstance {
  segments: KoiSegment[];
  length: number;
  speed: number;
  heading: number;
  targetHeading: number;
  turnTimer: number;
  swimPhase: number;
  color: string;
  accentColor: string;
  alpha: number;
}

// ----------------------------------------------------------------------------
// PARTICLES & RIPPLES
// ----------------------------------------------------------------------------
interface GridStardust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  color: string;
  glyph: string;
  life: number;
  maxLife: number;
}

interface GridShockwave {
  col: number;
  row: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

// ============================================================================
// PROCEDURAL SYMMETRICAL BUTTERFLY MATRIX GENERATOR
// ============================================================================
function buildButterflyFrames(): ButterflySpeciesDef[] {
  const species: ButterflySpeciesDef[] = [];

  // 1. ROYAL MORPHO (Foreground hero, 15x13 cells)
  {
    const makeFrame = (spread: number, verticalShift: number): ButterflyFrame => {
      const pixels: ButterflyPixel[] = [];

      // Symmetrical helper
      const addSym = (dx: number, dy: number, color: string, glyph: string, tier: number) => {
        pixels.push({ dx, dy, color, glyph, tier });
        if (dx > 0) {
          pixels.push({ dx: -dx, dy, color, glyph, tier });
        }
      };

      // Spine & Body
      addSym(0, -5, "#ffffff", "▲", 4); // Head
      addSym(0, -4, "#cffafe", "♦", 4);
      addSym(0, -3, "#38bdf8", "█", 3);
      addSym(0, -2, "#0369a1", "█", 2);
      addSym(0, -1, "#38bdf8", "█", 3);
      addSym(0, 0,  "#0284c7", "█", 3);
      addSym(0, 1,  "#38bdf8", "█", 3);
      addSym(0, 2,  "#0369a1", "█", 2);
      addSym(0, 3,  "#0284c7", "▼", 2);

      // Antennae
      addSym(1, -6, "#7dd3fc", "·", 3);
      addSym(2, -7, "#ffffff", "•", 4);

      // Wings with dynamic lateral scaling based on flap spread (0.35 to 1.0)
      const forewingRows = [
        { dy: -5 + verticalShift, maxDx: 6, tier: 2 },
        { dy: -4 + verticalShift, maxDx: 7, tier: 3 },
        { dy: -3 + verticalShift, maxDx: 7, tier: 4 },
        { dy: -2 + verticalShift, maxDx: 6, tier: 3 },
        { dy: -1 + verticalShift, maxDx: 5, tier: 2 },
      ];

      forewingRows.forEach(({ dy, maxDx, tier }) => {
        const span = Math.max(1, Math.round(maxDx * spread));
        for (let x = 1; x <= span; x++) {
          const ratio = x / span;
          let c = "#1d4ed8";
          let g = "·";
          let t = 2;
          if (ratio < 0.35) {
            c = tier === 4 ? "#ffffff" : "#cffafe";
            g = "█";
            t = 4;
          } else if (ratio < 0.7) {
            c = "#38bdf8";
            g = "▓";
            t = 3;
          } else {
            c = "#0284c7";
            g = "░";
            t = 2;
          }
          addSym(x, dy, c, g, t);
        }
      });

      // Hindwings
      const hindwingRows = [
        { dy: 0, maxDx: 5 },
        { dy: 1, maxDx: 5 },
        { dy: 2, maxDx: 4 },
        { dy: 3, maxDx: 3 },
        { dy: 4, maxDx: 2 },
      ];

      hindwingRows.forEach(({ dy, maxDx }) => {
        const span = Math.max(1, Math.round(maxDx * spread * 0.9));
        for (let x = 1; x <= span; x++) {
          const ratio = x / span;
          let c = "#1e40af";
          let g = "░";
          let t = 2;
          if (ratio < 0.4) {
            c = "#38bdf8";
            g = "█";
            t = 3;
          } else if (ratio < 0.75) {
            c = "#0284c7";
            g = "▒";
            t = 2;
          }
          addSym(x, dy, c, g, t);
        }
      });

      return { pixels };
    };

    species.push({
      name: "Morpho",
      frames: [
        makeFrame(1.0, 0),    // Frame 0: Wings Spread Wide
        makeFrame(0.72, -1),  // Frame 1: Mid Flap Up
        makeFrame(0.38, -2),  // Frame 2: Folded Up
        makeFrame(0.78, 0),   // Frame 3: Mid Flap Down
      ],
      widthCells: 17,
      heightCells: 15,
      baseAlpha: 0.96,
      flapInterval: 0.08,
    });
  }

  // 2. SWALLOWTAIL (Medium swift, 13x13 cells)
  {
    const makeFrame = (spread: number, vShift: number): ButterflyFrame => {
      const pixels: ButterflyPixel[] = [];
      const addSym = (dx: number, dy: number, color: string, glyph: string, tier: number) => {
        pixels.push({ dx, dy, color, glyph, tier });
        if (dx > 0) pixels.push({ dx: -dx, dy, color, glyph, tier });
      };

      // Body
      addSym(0, -4, "#ffffff", "▲", 4);
      addSym(0, -3, "#38bdf8", "█", 3);
      addSym(0, -2, "#0284c7", "█", 2);
      addSym(0, -1, "#38bdf8", "█", 3);
      addSym(0, 0,  "#0284c7", "█", 2);
      addSym(0, 1,  "#38bdf8", "▼", 3);
      addSym(1, -5, "#7dd3fc", "•", 3);

      // Swept forewings
      const rows = [
        { dy: -4 + vShift, maxDx: 5 },
        { dy: -3 + vShift, maxDx: 6 },
        { dy: -2 + vShift, maxDx: 5 },
        { dy: -1 + vShift, maxDx: 4 },
        { dy: 0, maxDx: 4 },
        { dy: 1, maxDx: 3 },
        { dy: 2, maxDx: 3 },
      ];

      rows.forEach(({ dy, maxDx }) => {
        const span = Math.max(1, Math.round(maxDx * spread));
        for (let x = 1; x <= span; x++) {
          const ratio = x / span;
          let c = ratio < 0.4 ? "#ffffff" : ratio < 0.7 ? "#38bdf8" : "#0284c7";
          let g = ratio < 0.4 ? "█" : ratio < 0.7 ? "▒" : "░";
          addSym(x, dy, c, g, ratio < 0.4 ? 4 : 3);
        }
      });

      // Swallowtail tail spurs
      const spurX = Math.max(1, Math.round(2 * spread));
      addSym(spurX, 3, "#38bdf8", "·", 3);
      addSym(spurX + 1, 4, "#7dd3fc", "•", 3);

      return { pixels };
    };

    species.push({
      name: "Swallowtail",
      frames: [
        makeFrame(1.0, 0),
        makeFrame(0.7, -1),
        makeFrame(0.4, -2),
        makeFrame(0.75, 0),
      ],
      widthCells: 15,
      heightCells: 13,
      baseAlpha: 0.92,
      flapInterval: 0.075,
    });
  }

  // 3. CYAN PIXIE (Small swift, 9x9 cells)
  {
    const makeFrame = (spread: number): ButterflyFrame => {
      const pixels: ButterflyPixel[] = [];
      const addSym = (dx: number, dy: number, color: string, glyph: string, tier: number) => {
        pixels.push({ dx, dy, color, glyph, tier });
        if (dx > 0) pixels.push({ dx: -dx, dy, color, glyph, tier });
      };

      addSym(0, -2, "#ffffff", "▲", 4);
      addSym(0, -1, "#38bdf8", "█", 3);
      addSym(0, 0,  "#00d2ff", "█", 3);
      addSym(0, 1,  "#0284c7", "▼", 2);

      const span1 = Math.max(1, Math.round(4 * spread));
      const span2 = Math.max(1, Math.round(3 * spread));

      for (let x = 1; x <= span1; x++) {
        addSym(x, -2, x === 1 ? "#ffffff" : "#38bdf8", x === 1 ? "█" : "▒", 4);
        addSym(x, -1, x < span1 ? "#38bdf8" : "#0284c7", "░", 3);
      }
      for (let x = 1; x <= span2; x++) {
        addSym(x, 0, "#0ea5e9", "▒", 3);
        addSym(x, 1, "#0284c7", "·", 2);
      }

      return { pixels };
    };

    species.push({
      name: "Pixie",
      frames: [
        makeFrame(1.0),
        makeFrame(0.65),
        makeFrame(0.35),
        makeFrame(0.7),
      ],
      widthCells: 11,
      heightCells: 9,
      baseAlpha: 0.88,
      flapInterval: 0.065,
    });
  }

  return species;
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================
export const AsciiWorlds: React.FC<AsciiWorldsProps> = ({
  defaultHabitat = "butterfly",
  showSwitcher = true,
}) => {
  const [habitat, setHabitat] = useState<HabitatType>(defaultHabitat);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Keep a reference to the active habitat for event handlers
  const habitatRef = useRef<HabitatType>(habitat);
  useEffect(() => {
    habitatRef.current = habitat;
  }, [habitat]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let dpr = 1;

    // Build butterfly matrix assets
    const speciesList = buildButterflyFrames();

    // ------------------------------------------------------------------------
    // MOUSE TRACKING & INTERACTIVITY
    // ------------------------------------------------------------------------
    const mouse = {
      active: false,
      x: -9999,
      y: -9999,
      gridCol: -999,
      gridRow: -999,
    };

    // ------------------------------------------------------------------------
    // BUTTERFLIES INSTANCES
    // ------------------------------------------------------------------------
    const butterflies: ButterflyInstance[] = [];
    const initButterflies = (cCount: number, rCount: number) => {
      butterflies.length = 0;
      // Controlled, elegant density matching the reference screenshot
      const count = Math.max(10, Math.min(16, Math.floor((cCount * rCount) / 460)));
      for (let i = 0; i < count; i++) {
        const speciesIdx = i % speciesList.length;
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.4 + Math.random() * 1.8;
        const scaleTier = i < 4 ? 0 : i < 9 ? 1 : 2;
        butterflies.push({
          id: i,
          speciesIdx,
          x: Math.random() * cCount,
          y: Math.random() * rCount,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          baseSpeed: speed,
          heading: angle,
          headingMode: 0,
          frame: Math.floor(Math.random() * 4),
          frameTimer: Math.random() * 0.1,
          isGliding: false,
          glideTimer: 1.2 + Math.random() * 2.2,
          flapCount: 0,
          targetFlaps: 4 + Math.floor(Math.random() * 4),
          wanderTimer: 1.0 + Math.random() * 2.5,
          startleTimer: 0,
          trailCooldown: 0.2,
          bloomRadius: scaleTier === 0 ? 115 : scaleTier === 1 ? 80 : 55,
          scaleTier,
        });
      }
    };

    // ------------------------------------------------------------------------
    // JELLYFISH INSTANCES
    // ------------------------------------------------------------------------
    const jellies: JellyInstance[] = [];
    const initJellies = (cCount: number, rCount: number) => {
      jellies.length = 0;
      const count = Math.max(6, Math.floor(cCount / 14));
      for (let i = 0; i < count; i++) {
        const radius = 3 + Math.floor(Math.random() * 3);
        const tentacles: JellyTentacleNode[][] = [];
        const numTentacles = radius * 2 - 1;
        for (let t = 0; t < numTentacles; t++) {
          const tNodes: JellyTentacleNode[] = [];
          const length = 8 + Math.floor(Math.random() * 12);
          for (let n = 0; n < length; n++) {
            tNodes.push({ x: 0, y: n });
          }
          tentacles.push(tNodes);
        }
        jellies.push({
          x: Math.random() * cCount,
          y: Math.random() * rCount,
          vx: (Math.random() - 0.5) * 0.6,
          vy: -0.8 - Math.random() * 0.8,
          radiusCells: radius,
          pulsePhase: Math.random() * Math.PI * 2,
          pulseSpeed: 1.8 + Math.random() * 1.0,
          tentacles,
          color: i % 2 === 0 ? "#f472b6" : "#38bdf8",
          accentColor: i % 2 === 0 ? "#ffffff" : "#cffafe",
          alpha: 0.9,
        });
      }
    };

    // ------------------------------------------------------------------------
    // DRAGONFLY INSTANCES
    // ------------------------------------------------------------------------
    const dragonflies: DragonflyInstance[] = [];
    const initDragonflies = (cCount: number, rCount: number) => {
      dragonflies.length = 0;
      const count = Math.max(5, Math.floor(cCount / 16));
      for (let i = 0; i < count; i++) {
        dragonflies.push({
          x: Math.random() * cCount,
          y: Math.random() * rCount,
          vx: 0,
          vy: 0,
          targetX: Math.random() * cCount,
          targetY: Math.random() * rCount,
          hoverTimer: 0.5 + Math.random() * 1.5,
          wingPhase: 0,
          bodyLength: 6 + Math.floor(Math.random() * 3),
          color: i % 2 === 0 ? "#4ade80" : "#2dd4bf",
          alpha: 0.95,
        });
      }
    };

    // ------------------------------------------------------------------------
    // KOI INSTANCES
    // ------------------------------------------------------------------------
    const kois: KoiInstance[] = [];
    const initKois = (cCount: number, rCount: number) => {
      kois.length = 0;
      const count = Math.max(5, Math.floor(cCount / 16));
      for (let i = 0; i < count; i++) {
        const segLen = 9 + Math.floor(Math.random() * 4);
        const segs: KoiSegment[] = [];
        const startX = Math.random() * cCount;
        const startY = Math.random() * rCount;
        for (let s = 0; s < segLen; s++) {
          segs.push({ x: startX - s * 1.2, y: startY });
        }
        kois.push({
          segments: segs,
          length: segLen,
          speed: 2.2 + Math.random() * 1.4,
          heading: Math.random() * Math.PI * 2,
          targetHeading: Math.random() * Math.PI * 2,
          turnTimer: 1.0 + Math.random() * 2.5,
          swimPhase: Math.random() * Math.PI * 2,
          color: i % 2 === 0 ? "#fb923c" : "#f97316",
          accentColor: "#ffffff",
          alpha: 0.92,
        });
      }
    };

    // ------------------------------------------------------------------------
    // SHARKS ENGINE WRAPPER
    // ------------------------------------------------------------------------
    let sharkEngine: OceanEngine | null = null;
    const startSharks = () => {
      if (!sharkEngine) {
        const sharkSpecs: SharkSpec[] = [
          { kind: "hammerhead", size: 1.05 },
          { kind: "classic", size: 0.9 },
          { kind: "thresher", size: 0.82 },
          { kind: "mako", size: 0.75 },
        ];
        sharkEngine = new OceanEngine(canvas, sharkSpecs);
      }
    };
    const stopSharks = () => {
      if (sharkEngine) {
        sharkEngine.destroy();
        sharkEngine = null;
      }
    };

    // Particles & Shockwaves
    const particles: GridStardust[] = [];
    const shockwaves: GridShockwave[] = [];

    // Trigger grid pulse on click
    const triggerShockwave = (cCol: number, cRow: number) => {
      shockwaves.push({
        col: cCol,
        row: cRow,
        radius: 1,
        maxRadius: 28,
        alpha: 1.0,
      });

      // Scatter nearby butterflies
      butterflies.forEach((b) => {
        const dx = b.x - cCol;
        const dy = b.y - cRow;
        const dist = Math.hypot(dx, dy);
        if (dist < 32 && dist > 0) {
          const push = (1 - dist / 32) * 12.0;
          b.vx += (dx / dist) * push;
          b.vy += (dy / dist) * push;
          b.startleTimer = 1.8;
          b.isGliding = false;
        }
      });

      // Scatter dragonflies & koi
      dragonflies.forEach((d) => {
        d.targetX = Math.random() * cols;
        d.targetY = Math.random() * rows;
      });

      // Spawn burst of glowing stardust
      for (let i = 0; i < 28; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 2.0 + Math.random() * 5.0;
        particles.push({
          x: cCol,
          y: cRow,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          alpha: 1.0,
          color: ["#ffffff", "#cffafe", "#7dd3fc", "#38bdf8"][Math.floor(Math.random() * 4)],
          glyph: ["•", "*", "+", "·"][Math.floor(Math.random() * 4)],
          life: 0,
          maxLife: 1.2 + Math.random() * 0.9,
        });
      }
    };

    // Resize handler
    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.floor(rect.width);
      height = Math.floor(rect.height);
      if (width <= 0 || height <= 0) return;

      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      ctx.resetTransform?.();
      ctx.scale(dpr, dpr);

      cols = Math.ceil(width / CELL_SIZE);
      rows = Math.ceil(height / CELL_SIZE);

      initButterflies(cols, rows);
      initJellies(cols, rows);
      initDragonflies(cols, rows);
      initKois(cols, rows);
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    resize();

    // Event listeners
    const onPointerMove = (e: MouseEvent | TouchEvent) => {
      const rect = container.getBoundingClientRect();
      const cx = "touches" in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
      const cy = "touches" in e ? e.touches[0].clientY : (e as MouseEvent).clientY;
      mouse.active = true;
      mouse.x = cx - rect.left;
      mouse.y = cy - rect.top;
      mouse.gridCol = Math.floor(mouse.x / CELL_SIZE);
      mouse.gridRow = Math.floor(mouse.y / CELL_SIZE);
    };

    const onPointerLeave = () => {
      mouse.active = false;
      mouse.x = -9999;
      mouse.y = -9999;
      mouse.gridCol = -999;
      mouse.gridRow = -999;
    };

    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const rect = container.getBoundingClientRect();
      const cx = "touches" in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
      const cy = "touches" in e ? e.touches[0].clientY : (e as MouseEvent).clientY;
      const cCol = Math.floor((cx - rect.left) / CELL_SIZE);
      const cRow = Math.floor((cy - rect.top) / CELL_SIZE);
      triggerShockwave(cCol, cRow);
    };

    window.addEventListener("mousemove", onPointerMove, { passive: true });
    window.addEventListener("touchstart", onPointerMove, { passive: true });
    window.addEventListener("touchmove", onPointerMove, { passive: true });
    window.addEventListener("touchend", onPointerLeave, { passive: true });
    container.addEventListener("mouseleave", onPointerLeave);
    container.addEventListener("mousedown", onPointerDown);

    // ------------------------------------------------------------------------
    // ANIMATION & SIMULATION LOOP
    // Continuous 60 FPS, never paused or frozen
    // ------------------------------------------------------------------------
    let animId: number;
    let lastTime = performance.now();

    const loop = (now: number) => {
      animId = requestAnimationFrame(loop);

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const timeSec = now * 0.001;
      const currentHabitat = habitatRef.current;

      // Handle sharks mode toggle
      if (currentHabitat === "sharks") {
        if (!sharkEngine) {
          startSharks();
        }
        return; // OceanEngine handles its own rendering loop
      } else {
        if (sharkEngine) {
          stopSharks();
          ctx.resetTransform?.();
          ctx.scale(dpr, dpr);
        }
      }

      // ======================================================================
      // 1. DEEP MIDNIGHT NAVY BACKGROUND
      // ======================================================================
      const bgGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.35,
        0,
        width * 0.5,
        height * 0.5,
        Math.hypot(width, height) * 0.72
      );
      bgGrad.addColorStop(0, "#081634");
      bgGrad.addColorStop(0.5, "#040a1c");
      bgGrad.addColorStop(1, "#02040c");

      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // ======================================================================
      // 2. STRICT MATHEMATICAL BACKGROUND GRID
      // ======================================================================
      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(40, 85, 145, 0.16)";

      ctx.beginPath();
      for (let c = 0; c <= cols; c++) {
        const x = c * CELL_SIZE;
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, height);
      }
      for (let r = 0; r <= rows; r++) {
        const y = r * CELL_SIZE;
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(width, y + 0.5);
      }
      ctx.stroke();

      // Precision coordinate crosses at every 4th intersection
      ctx.strokeStyle = "rgba(56, 189, 248, 0.22)";
      ctx.beginPath();
      for (let c = 0; c <= cols; c += 4) {
        for (let r = 0; r <= rows; r += 4) {
          const x = c * CELL_SIZE;
          const y = r * CELL_SIZE;
          ctx.moveTo(x - 2 + 0.5, y + 0.5);
          ctx.lineTo(x + 3 + 0.5, y + 0.5);
          ctx.moveTo(x + 0.5, y - 2 + 0.5);
          ctx.lineTo(x + 0.5, y + 3 + 0.5);
        }
      }
      ctx.stroke();
      ctx.restore();

      // ======================================================================
      // 3. AMBIENT TWINKLING STARDUST CELLS
      // ======================================================================
      ctx.save();
      ctx.font = `bold ${Math.round(CELL_SIZE * 0.72)}px "Geist Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      const seedCount = 45;
      for (let i = 0; i < seedCount; i++) {
        const cCol = (i * 17 + Math.floor(timeSec * 0.2)) % cols;
        const cRow = (i * 23 + Math.floor(timeSec * 0.15)) % rows;
        const twinkle = 0.5 + 0.5 * Math.sin(timeSec * 2.5 + i * 1.3);

        ctx.fillStyle = "#38bdf8";
        ctx.globalAlpha = 0.18 * twinkle;
        ctx.fillText(
          "·",
          cCol * CELL_SIZE + CELL_SIZE * 0.5,
          cRow * CELL_SIZE + CELL_SIZE * 0.5
        );
      }
      ctx.restore();

      // ======================================================================
      // 4. SHOCKWAVES & RIPPLES
      // ======================================================================
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.radius += dt * 18.0;
        sw.alpha *= 0.94;

        const curRad = Math.floor(sw.radius);
        ctx.save();
        ctx.fillStyle = "#38bdf8";
        ctx.globalAlpha = sw.alpha * 0.45;

        for (let a = 0; a < 24; a++) {
          const angle = (a / 24) * Math.PI * 2;
          const sc = sw.col + Math.round(Math.cos(angle) * curRad);
          const sr = sw.row + Math.round(Math.sin(angle) * curRad);
          if (sc >= 0 && sc < cols && sr >= 0 && sr < rows) {
            ctx.fillRect(
              sc * CELL_SIZE + 1,
              sr * CELL_SIZE + 1,
              CELL_SIZE - 1,
              CELL_SIZE - 1
            );
          }
        }
        ctx.restore();

        if (sw.radius >= sw.maxRadius || sw.alpha < 0.02) {
          shockwaves.splice(i, 1);
        }
      }

      // ======================================================================
      // 5. DETACHED GLOWING PARTICLES & EMBERS
      // ======================================================================
      ctx.save();
      ctx.font = `bold ${Math.round(CELL_SIZE * 0.7)}px "Geist Mono", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy = p.vy * 0.96 - 0.3 * dt; // gentle thermal lift
        p.life += dt;

        const lifeRatio = p.life / p.maxLife;
        if (lifeRatio >= 1) {
          particles.splice(i, 1);
          continue;
        }

        const pCol = Math.round(p.x);
        const pRow = Math.round(p.y);
        if (pCol >= 0 && pCol < cols && pRow >= 0 && pRow < rows) {
          const alpha = (1 - lifeRatio) * p.alpha;
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha;

          // Snap to integer cell
          const px = pCol * CELL_SIZE;
          const py = pRow * CELL_SIZE;
          ctx.fillRect(px + 2, py + 2, CELL_SIZE - 3, CELL_SIZE - 3);

          ctx.fillStyle = "#ffffff";
          ctx.fillText(p.glyph, px + CELL_SIZE * 0.5, py + CELL_SIZE * 0.5);
        }
      }
      ctx.restore();

      // ======================================================================
      // 6. HABITAT-SPECIFIC RENDERING
      // ======================================================================

      // ----------------------------------------------------------------------
      // HABITAT: BUTTERFLY (Reference image exact match!)
      // ----------------------------------------------------------------------
      if (currentHabitat === "butterfly") {
        for (let i = 0; i < butterflies.length; i++) {
          const b = butterflies[i];
          const species = speciesList[b.speciesIdx];

          // Startle decay
          if (b.startleTimer > 0) {
            b.startleTimer = Math.max(0, b.startleTimer - dt);
          }

          // Gliding vs flapping state machine
          b.glideTimer -= dt;
          if (b.glideTimer <= 0) {
            b.isGliding = !b.isGliding;
            if (b.isGliding) {
              b.glideTimer = 1.2 + Math.random() * 2.5;
              b.frame = 0; // lock wings spread wide in glide posture
            } else {
              b.glideTimer = (3 + Math.random() * 5) * species.flapInterval * 4;
              b.frame = 0;
            }
          }

          // Frame stepping
          if (!b.isGliding || b.startleTimer > 0) {
            b.frameTimer += dt * (1 + b.startleTimer * 0.9);
            if (b.frameTimer >= species.flapInterval) {
              b.frameTimer -= species.flapInterval;
              b.frame = (b.frame + 1) % 4;
            }
          }

          // Wandering heading & discrete orientation
          b.wanderTimer -= dt;
          if (b.wanderTimer <= 0) {
            b.wanderTimer = 1.2 + Math.random() * 2.5;
            const wanderAngle = b.heading + (Math.random() - 0.5) * 0.9;
            b.heading = wanderAngle;
            const curSpeed = b.baseSpeed * (1 + b.startleTimer * 0.7);
            b.vx = Math.cos(wanderAngle) * curSpeed;
            b.vy = Math.sin(wanderAngle) * curSpeed;

            // Set orthogonal discrete heading mode based on major flight vector
            if (Math.abs(b.vy) >= Math.abs(b.vx)) {
              b.headingMode = b.vy > 0 ? 2 : 0; // 2: down, 0: up
            } else {
              b.headingMode = b.vx > 0 ? 1 : 3; // 1: right, 3: left
            }
          }

          // Mouse evasion / attraction
          if (mouse.active) {
            const mdx = b.x - mouse.gridCol;
            const mdy = b.y - mouse.gridRow;
            const mDist = Math.hypot(mdx, mdy);

            if (mDist < 14 && mDist > 0) {
              const push = (1 - mDist / 14) * 8.5;
              b.vx += (mdx / mDist) * push * dt * 4;
              b.vy += (mdy / mDist) * push * dt * 4;
              b.startleTimer = 1.4;
              b.isGliding = false;
            }
          }

          // Natural vertical flutter undulation
          const flutterY = Math.sin(timeSec * 8 + b.id * 1.7) * 0.15;

          // Position integration
          b.x += b.vx * dt;
          b.y += (b.vy + flutterY) * dt;

          // Boundary wrap
          const pad = 12;
          if (b.x < -pad) b.x = cols + pad;
          if (b.x > cols + pad) b.x = -pad;
          if (b.y < -pad) b.y = rows + pad;
          if (b.y > rows + pad) b.y = -pad;

          // Trail stardust emission
          b.trailCooldown -= dt;
          if (b.trailCooldown <= 0) {
            b.trailCooldown = 0.35 + Math.random() * 0.5;
            particles.push({
              x: b.x + (Math.random() - 0.5) * 4,
              y: b.y + 1,
              vx: -b.vx * 0.2 + (Math.random() - 0.5) * 0.6,
              vy: -b.vy * 0.2 + (Math.random() - 0.5) * 0.6,
              alpha: 0.85,
              color: "#38bdf8",
              glyph: "·",
              life: 0,
              maxLife: 1.2 + Math.random() * 0.8,
            });
          }

          // Center in screen pixels
          const centerCol = Math.round(b.x);
          const centerRow = Math.round(b.y);
          const screenCX = centerCol * CELL_SIZE + CELL_SIZE * 0.5;
          const screenCY = centerRow * CELL_SIZE + CELL_SIZE * 0.5;

          // ------------------------------------------------------------------
          // LUMINOUS BLOOM HALO (Exact ethereal glow from reference screenshot)
          // ------------------------------------------------------------------
          const bloom = ctx.createRadialGradient(
            screenCX,
            screenCY,
            0,
            screenCX,
            screenCY,
            b.bloomRadius
          );
          bloom.addColorStop(0, "rgba(56, 189, 248, 0.40)");
          bloom.addColorStop(0.3, "rgba(14, 165, 233, 0.22)");
          bloom.addColorStop(0.65, "rgba(30, 64, 175, 0.08)");
          bloom.addColorStop(1, "rgba(2, 6, 23, 0)");

          ctx.save();
          ctx.fillStyle = bloom;
          ctx.beginPath();
          ctx.arc(screenCX, screenCY, b.bloomRadius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // ------------------------------------------------------------------
          // STRICT INTEGER GRID CELL MATRIX + LUMINOUS ASCII GLYPHS
          // ------------------------------------------------------------------
          const activeFrame = species.frames[b.frame];
          const pxList = activeFrame.pixels;

          ctx.save();
          ctx.font = `bold ${Math.round(CELL_SIZE * 0.72)}px "Geist Mono", monospace`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";

          for (let p = 0; p < pxList.length; p++) {
            const pixel = pxList[p];

            // STRICT DISCRETE ORTHOGONAL TRANSFORMATION
            // Every single square remains 100% horizontal/vertical and aligned to the grid
            let ox = pixel.dx;
            let oy = pixel.dy;
            if (b.headingMode === 1) {
              ox = -pixel.dy;
              oy = pixel.dx;
            } else if (b.headingMode === 2) {
              ox = pixel.dx;
              oy = -pixel.dy;
            } else if (b.headingMode === 3) {
              ox = pixel.dy;
              oy = -pixel.dx;
            }

            const targetCol = centerCol + ox;
            const targetRow = centerRow + oy;

            if (targetCol < 0 || targetCol >= cols || targetRow < 0 || targetRow >= rows) {
              continue;
            }

            const cellX = targetCol * CELL_SIZE;
            const cellY = targetRow * CELL_SIZE;

            // Organic subtle flicker & depth tier factor
            const tierFactor = b.scaleTier === 0 ? 1.0 : b.scaleTier === 1 ? 0.85 : 0.65;
            const flicker = 0.88 + 0.12 * Math.sin(timeSec * 4 + pixel.dx * 0.8 + pixel.dy);
            const alpha = Math.min(1.0, species.baseAlpha * flicker * tierFactor);

            // Cell background fill
            ctx.fillStyle = pixel.color;
            ctx.globalAlpha = alpha;

            // Optional glow on core/white cells
            if (pixel.tier >= 4) {
              ctx.shadowColor = "rgba(56, 189, 248, 0.9)";
              ctx.shadowBlur = b.scaleTier === 0 ? 12 : 7;
            } else {
              ctx.shadowBlur = 0;
            }

            ctx.fillRect(cellX + 1, cellY + 1, CELL_SIZE - 1, CELL_SIZE - 1);

            // ASCII glyph overlay
            if (pixel.glyph) {
              ctx.fillStyle = pixel.tier >= 3 ? "#ffffff" : "#cffafe";
              ctx.globalAlpha = alpha * 0.9;
              ctx.fillText(
                pixel.glyph,
                cellX + CELL_SIZE * 0.5,
                cellY + CELL_SIZE * 0.5
              );
            }
          }
          ctx.restore();
        }
      }

      // ----------------------------------------------------------------------
      // HABITAT: JELLYFISH
      // ----------------------------------------------------------------------
      else if (currentHabitat === "jellyfish") {
        for (let i = 0; i < jellies.length; i++) {
          const j = jellies[i];

          // Pulse expansion and contraction
          j.pulsePhase += dt * j.pulseSpeed;
          const pulse = (Math.sin(j.pulsePhase) + 1) * 0.5; // 0 to 1
          const isContracting = Math.cos(j.pulsePhase) > 0;

          // Upward thrust when bell contracts
          if (isContracting) {
            j.vy = -1.8 - pulse * 1.4;
          } else {
            j.vy = j.vy * 0.94 - 0.2 * dt; // slow drift
          }

          j.x += j.vx * dt;
          j.y += j.vy * dt;

          // Wrap
          if (j.y < -15) j.y = rows + 10;
          if (j.x < -10) j.x = cols + 10;
          if (j.x > cols + 10) j.x = -10;

          const centerCol = Math.round(j.x);
          const centerRow = Math.round(j.y);
          const screenCX = centerCol * CELL_SIZE + CELL_SIZE * 0.5;
          const screenCY = centerRow * CELL_SIZE + CELL_SIZE * 0.5;

          // Radiant bloom
          const bloom = ctx.createRadialGradient(
            screenCX,
            screenCY,
            0,
            screenCX,
            screenCY,
            j.radiusCells * CELL_SIZE * 3.5
          );
          bloom.addColorStop(0, j.color === "#f472b6" ? "rgba(244, 114, 182, 0.35)" : "rgba(56, 189, 248, 0.35)");
          bloom.addColorStop(0.5, "rgba(14, 165, 233, 0.12)");
          bloom.addColorStop(1, "rgba(2, 6, 23, 0)");

          ctx.save();
          ctx.fillStyle = bloom;
          ctx.beginPath();
          ctx.arc(screenCX, screenCY, j.radiusCells * CELL_SIZE * 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Bell Dome
          const bellRad = j.radiusCells * (0.8 + 0.3 * pulse);
          ctx.save();
          ctx.font = `bold ${Math.round(CELL_SIZE * 0.72)}px "Geist Mono", monospace`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";

          for (let r = -Math.ceil(bellRad); r <= 1; r++) {
            const rowWidth = Math.sqrt(Math.max(0, bellRad * bellRad - r * r));
            const span = Math.round(rowWidth);
            for (let c = -span; c <= span; c++) {
              const tc = centerCol + c;
              const tr = centerRow + r;
              if (tc >= 0 && tc < cols && tr >= 0 && tr < rows) {
                const cx = tc * CELL_SIZE;
                const cy = tr * CELL_SIZE;
                ctx.fillStyle = r === -Math.ceil(bellRad) || Math.abs(c) === span ? j.accentColor : j.color;
                ctx.globalAlpha = 0.85;
                ctx.fillRect(cx + 1, cy + 1, CELL_SIZE - 1, CELL_SIZE - 1);
                ctx.fillStyle = "#ffffff";
                ctx.fillText("∩", cx + CELL_SIZE * 0.5, cy + CELL_SIZE * 0.5);
              }
            }
          }

          // Undulating Tentacles
          const tentacleGlyphs = ["~", "∫", "│", "§", ":"];
          for (let t = 0; t < j.tentacles.length; t++) {
            const tNodes = j.tentacles[t];
            const tOffset = t - Math.floor(j.tentacles.length / 2);
            for (let n = 0; n < tNodes.length; n++) {
              const sway = Math.sin(timeSec * 3 + n * 0.5 + t) * (1.2 + n * 0.2);
              const tc = centerCol + tOffset + Math.round(sway);
              const tr = centerRow + 2 + n;
              if (tc >= 0 && tc < cols && tr >= 0 && tr < rows) {
                const cx = tc * CELL_SIZE;
                const cy = tr * CELL_SIZE;
                const gIdx = (n + Math.floor(timeSec * 4)) % tentacleGlyphs.length;
                ctx.fillStyle = j.color;
                ctx.globalAlpha = Math.max(0.2, 0.85 - n * 0.05);
                ctx.fillText(tentacleGlyphs[gIdx], cx + CELL_SIZE * 0.5, cy + CELL_SIZE * 0.5);
              }
            }
          }
          ctx.restore();
        }
      }

      // ----------------------------------------------------------------------
      // HABITAT: DRAGONFLY
      // ----------------------------------------------------------------------
      else if (currentHabitat === "dragonfly") {
        for (let i = 0; i < dragonflies.length; i++) {
          const d = dragonflies[i];

          // Hover vs Dart logic
          d.hoverTimer -= dt;
          if (d.hoverTimer <= 0) {
            d.hoverTimer = 0.6 + Math.random() * 1.8;
            d.targetX = Math.random() * cols;
            d.targetY = Math.random() * rows;
          }

          const dx = d.targetX - d.x;
          const dy = d.targetY - d.y;
          const dist = Math.hypot(dx, dy);

          if (dist > 1) {
            d.vx = d.vx * 0.85 + (dx / dist) * 12.0 * 0.15;
            d.vy = d.vy * 0.85 + (dy / dist) * 12.0 * 0.15;
          } else {
            d.vx *= 0.8;
            d.vy *= 0.8;
          }

          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.wingPhase += dt * 38; // Rapid wing flutter

          const centerCol = Math.round(d.x);
          const centerRow = Math.round(d.y);
          const screenCX = centerCol * CELL_SIZE + CELL_SIZE * 0.5;
          const screenCY = centerRow * CELL_SIZE + CELL_SIZE * 0.5;

          // Glowing bloom
          const bloom = ctx.createRadialGradient(screenCX, screenCY, 0, screenCX, screenCY, 75);
          bloom.addColorStop(0, "rgba(74, 222, 128, 0.35)");
          bloom.addColorStop(0.5, "rgba(45, 212, 191, 0.15)");
          bloom.addColorStop(1, "rgba(2, 6, 23, 0)");

          ctx.save();
          ctx.fillStyle = bloom;
          ctx.beginPath();
          ctx.arc(screenCX, screenCY, 75, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Body & Wings
          ctx.save();
          ctx.font = `bold ${Math.round(CELL_SIZE * 0.72)}px "Geist Mono", monospace`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";

          // Slender Body
          for (let seg = -2; seg < d.bodyLength - 2; seg++) {
            const tc = centerCol;
            const tr = centerRow + seg;
            if (tc >= 0 && tc < cols && tr >= 0 && tr < rows) {
              const cx = tc * CELL_SIZE;
              const cy = tr * CELL_SIZE;
              ctx.fillStyle = seg <= 0 ? "#ffffff" : d.color;
              ctx.globalAlpha = 0.95;
              ctx.fillRect(cx + 1, cy + 1, CELL_SIZE - 1, CELL_SIZE - 1);
              ctx.fillStyle = "#ffffff";
              ctx.fillText(seg === -2 ? "♦" : "█", cx + CELL_SIZE * 0.5, cy + CELL_SIZE * 0.5);
            }
          }

          // Shimmering Wings
          const wingSpread = Math.sin(d.wingPhase) > 0 ? 5 : 4;
          for (let w = 1; w <= wingSpread; w++) {
            [-1, 1].forEach((side) => {
              const tc = centerCol + side * w;
              [-1, 1].forEach((wingRow) => {
                const tr = centerRow + wingRow;
                if (tc >= 0 && tc < cols && tr >= 0 && tr < rows) {
                  const cx = tc * CELL_SIZE;
                  const cy = tr * CELL_SIZE;
                  ctx.fillStyle = "#cffafe";
                  ctx.globalAlpha = 0.7;
                  ctx.fillText("=", cx + CELL_SIZE * 0.5, cy + CELL_SIZE * 0.5);
                }
              });
            });
          }
          ctx.restore();
        }
      }

      // ----------------------------------------------------------------------
      // HABITAT: KOI
      // ----------------------------------------------------------------------
      else if (currentHabitat === "koi") {
        for (let i = 0; i < kois.length; i++) {
          const k = kois[i];

          k.turnTimer -= dt;
          if (k.turnTimer <= 0) {
            k.turnTimer = 1.5 + Math.random() * 3.0;
            k.targetHeading = k.heading + (Math.random() - 0.5) * 1.4;
          }

          k.heading = k.heading * 0.92 + k.targetHeading * 0.08;
          k.swimPhase += dt * 5.0;

          const headVx = Math.cos(k.heading) * k.speed;
          const headVy = Math.sin(k.heading) * k.speed;

          const head = k.segments[0];
          head.x += headVx * dt;
          head.y += headVy * dt;

          // Boundary wrap head
          if (head.x < -10) head.x = cols + 10;
          if (head.x > cols + 10) head.x = -10;
          if (head.y < -10) head.y = rows + 10;
          if (head.y > rows + 10) head.y = -10;

          // Follow the leader for body segments
          for (let s = 1; s < k.segments.length; s++) {
            const prev = k.segments[s - 1];
            const curr = k.segments[s];
            const dx = prev.x - curr.x;
            const dy = prev.y - curr.y;
            const dist = Math.hypot(dx, dy);
            const targetDist = 1.1;
            if (dist > 0) {
              curr.x = prev.x - (dx / dist) * targetDist;
              curr.y = prev.y - (dy / dist) * targetDist;
            }
          }

          const headCol = Math.round(head.x);
          const headRow = Math.round(head.y);
          const screenCX = headCol * CELL_SIZE + CELL_SIZE * 0.5;
          const screenCY = headRow * CELL_SIZE + CELL_SIZE * 0.5;

          // Golden/amber bloom
          const bloom = ctx.createRadialGradient(screenCX, screenCY, 0, screenCX, screenCY, 95);
          bloom.addColorStop(0, "rgba(251, 146, 60, 0.35)");
          bloom.addColorStop(0.5, "rgba(234, 88, 12, 0.12)");
          bloom.addColorStop(1, "rgba(2, 6, 23, 0)");

          ctx.save();
          ctx.fillStyle = bloom;
          ctx.beginPath();
          ctx.arc(screenCX, screenCY, 95, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Render Sinuous Koi Body
          ctx.save();
          ctx.font = `bold ${Math.round(CELL_SIZE * 0.72)}px "Geist Mono", monospace`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";

          for (let s = 0; s < k.segments.length; s++) {
            const seg = k.segments[s];
            const sc = Math.round(seg.x);
            const sr = Math.round(seg.y);
            if (sc >= 0 && sc < cols && sr >= 0 && sr < rows) {
              const cx = sc * CELL_SIZE;
              const cy = sr * CELL_SIZE;
              const isHead = s === 0;
              const isTail = s === k.segments.length - 1;

              ctx.fillStyle = isHead ? "#ffffff" : s % 3 === 0 ? k.accentColor : k.color;
              ctx.globalAlpha = 0.9;
              ctx.fillRect(cx + 1, cy + 1, CELL_SIZE - 1, CELL_SIZE - 1);

              ctx.fillStyle = isHead ? k.color : "#ffffff";
              ctx.fillText(isHead ? "▲" : isTail ? "◄" : "█", cx + CELL_SIZE * 0.5, cy + CELL_SIZE * 0.5);
            }
          }
          ctx.restore();
        }
      }
    };

    animId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animId);
      stopSharks();
      resizeObserver.disconnect();
      window.removeEventListener("mousemove", onPointerMove);
      window.removeEventListener("touchstart", onPointerMove);
      window.removeEventListener("touchmove", onPointerMove);
      window.removeEventListener("touchend", onPointerLeave);
      container.removeEventListener("mouseleave", onPointerLeave);
      container.removeEventListener("mousedown", onPointerDown);
    };
  }, []);

  return (
    <div className="ascii-worlds-container" ref={containerRef} aria-hidden="true">
      <canvas ref={canvasRef} className="ascii-worlds-canvas" />
      <div className="ascii-worlds-vignette" />

      {showSwitcher && (
        <div className="ascii-worlds-switcher" role="tablist" aria-label="Select Habitat">
          <button
            type="button"
            className={`ascii-worlds-btn ${habitat === "butterfly" ? "active" : ""}`}
            onClick={() => setHabitat("butterfly")}
          >
            <span className="ascii-worlds-dot dot-butterfly" />
            Butterfly
          </button>
          <button
            type="button"
            className={`ascii-worlds-btn ${habitat === "jellyfish" ? "active" : ""}`}
            onClick={() => setHabitat("jellyfish")}
          >
            <span className="ascii-worlds-dot dot-jellyfish" />
            Jellyfish
          </button>
          <button
            type="button"
            className={`ascii-worlds-btn ${habitat === "dragonfly" ? "active" : ""}`}
            onClick={() => setHabitat("dragonfly")}
          >
            <span className="ascii-worlds-dot dot-dragonfly" />
            Dragonfly
          </button>
          <button
            type="button"
            className={`ascii-worlds-btn ${habitat === "koi" ? "active" : ""}`}
            onClick={() => setHabitat("koi")}
          >
            <span className="ascii-worlds-dot dot-koi" />
            Koi
          </button>
          <button
            type="button"
            className={`ascii-worlds-btn ${habitat === "sharks" ? "active" : ""}`}
            onClick={() => setHabitat("sharks")}
          >
            <span className="ascii-worlds-dot dot-sharks" />
            Sharks
          </button>
        </div>
      )}
    </div>
  );
};

export default AsciiWorlds;
