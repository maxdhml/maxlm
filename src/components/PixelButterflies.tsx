import React, { useEffect, useRef } from "react";
import "../styles/PixelButterflies.css";

// ============================================================================
// STRICT PIXEL GRID ARCHITECTURE
// All pixels conform to one shared, orthogonal, unrotated, integer-snapped grid.
// CELL_SIZE = 8 (CSS pixels). Every single square is exactly 8x8 units.
// ============================================================================

const CELL_SIZE = 8; // Exact base dimension for every pixel in the entire system

interface PixelDef {
  dx: number;        // integer column offset from butterfly center
  dy: number;        // integer row offset from butterfly center
  color: string;     // discrete hex palette color
  tier: number;      // 0: dark contrast, 1: violet, 2: sapphire, 3: electric cyan, 4: white/icy core
  isCore: boolean;
}

interface ButterflyFrame {
  pixels: PixelDef[];
}

interface ButterflySpecies {
  name: string;
  frames: ButterflyFrame[];
  widthCells: number;
  heightCells: number;
  baseAlpha: number;
  flapSpeed: number; // seconds per frame step
}

interface ButterflyInstance {
  id: number;
  speciesIndex: number;
  // Position accumulators in integer grid units
  accX: number;
  accY: number;
  // Velocity in grid units per second
  vx: number;
  vy: number;
  baseSpeed: number;
  // Discrete animation state
  currentFrame: number;
  frameTimer: number;
  isGliding: boolean;
  glideTimer: number;
  flapCount: number;
  targetFlapCount: number;
  // Wandering direction
  targetVx: number;
  targetVy: number;
  wanderTimer: number;
  // Detachment & startle
  particleCooldown: number;
  startleTimer: number;
}

interface GridParticle {
  accX: number;
  accY: number;
  vx: number; // grid cells / sec
  vy: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  twinkleSpeed: number;
}

interface GridDust {
  col: number;
  row: number;
  alpha: number;
  phase: number;
  pulseSpeed: number;
}

interface GridRipple {
  centerCol: number;
  centerRow: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

// ============================================================================
// DISCRETE COLOR PALETTE (Strict high-contrast digital art aesthetic)
// ============================================================================

const PALETTE = {
  tier4_core: ["#ffffff", "#e0f7fa", "#bae6fd", "#7dd3fc"],
  tier3_electric: ["#38bdf8", "#0ea5e9", "#00d2ff", "#0284c7"],
  tier2_sapphire: ["#2563eb", "#1d4ed8", "#1e40af", "#1e3a8a"],
  tier1_violet: ["#818cf8", "#a78bfa", "#c084fc", "#6366f1"],
  tier0_dark: ["#070f22", "#0b1730", "#0e2040", "#08142c"],
};

// ============================================================================
// PROCEDURAL PIXEL MATRICES WITH SYMMETRY BUILDER
// ============================================================================

interface HalfPixel {
  dx: number;
  dy: number;
  color: string;
  tier: number;
  isCore?: boolean;
}

function buildSymmetricalFrame(halfPixels: HalfPixel[]): ButterflyFrame {
  const pixels: PixelDef[] = [];
  for (let i = 0; i < halfPixels.length; i++) {
    const p = halfPixels[i];
    const isCore = p.isCore ?? (p.tier >= 3);
    // Right wing / center
    pixels.push({
      dx: p.dx,
      dy: p.dy,
      color: p.color,
      tier: p.tier,
      isCore,
    });
    // Mirrored left wing
    if (p.dx > 0) {
      pixels.push({
        dx: -p.dx,
        dy: p.dy,
        color: p.color,
        tier: p.tier,
        isCore,
      });
    }
  }
  return { pixels };
}

// Generate the discrete 2D pixel species matrices
function createSpeciesList(): ButterflySpecies[] {
  const speciesList: ButterflySpecies[] = [];

  // --------------------------------------------------------------------------
  // SPECIES 1: ROYAL MORPHO (Foreground hero, 15x13 cells wide, 4 discrete flap frames)
  // --------------------------------------------------------------------------
  {
    // Shared body & antennae
    const body: HalfPixel[] = [
      { dx: 0, dy: -4, color: "#38bdf8", tier: 3, isCore: true },  // head
      { dx: 0, dy: -3, color: "#e0f7fa", tier: 4, isCore: true },  // upper thorax
      { dx: 0, dy: -2, color: "#070f22", tier: 0 },                // thorax
      { dx: 0, dy: -1, color: "#38bdf8", tier: 3, isCore: true },  // thorax core
      { dx: 0, dy: 0,  color: "#0b1730", tier: 0 },                // waist
      { dx: 0, dy: 1,  color: "#38bdf8", tier: 3, isCore: true },  // abdomen
      { dx: 0, dy: 2,  color: "#070f22", tier: 0 },                // abdomen
      { dx: 0, dy: 3,  color: "#0ea5e9", tier: 3 },                // abdomen
      { dx: 0, dy: 4,  color: "#070f22", tier: 0 },                // abdomen tail
      // Antennae
      { dx: 1, dy: -5, color: "#7dd3fc", tier: 3 },
      { dx: 2, dy: -6, color: "#ffffff", tier: 4, isCore: true },
    ];

    // Frame 0: Wings Fully Spread (Broad sweeping mosaic silhouette)
    const f0Half: HalfPixel[] = [
      ...body,
      // Forewing apex & outer margin
      { dx: 4, dy: -5, color: "#0ea5e9", tier: 3 },
      { dx: 5, dy: -5, color: "#38bdf8", tier: 3 },
      { dx: 6, dy: -5, color: "#0284c7", tier: 2 },
      { dx: 3, dy: -4, color: "#38bdf8", tier: 3 },
      { dx: 4, dy: -4, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 5, dy: -4, color: "#ffffff", tier: 4, isCore: true },
      { dx: 6, dy: -4, color: "#38bdf8", tier: 3 },
      { dx: 7, dy: -4, color: "#0284c7", tier: 2 },
      { dx: 2, dy: -3, color: "#38bdf8", tier: 3 },
      { dx: 3, dy: -3, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 4, dy: -3, color: "#ffffff", tier: 4, isCore: true },
      { dx: 5, dy: -3, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 6, dy: -3, color: "#0ea5e9", tier: 3 },
      { dx: 7, dy: -3, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: -2, color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: -2, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: -2, color: "#ffffff", tier: 4, isCore: true },
      { dx: 4, dy: -2, color: "#38bdf8", tier: 3 },
      { dx: 5, dy: -2, color: "#0b1730", tier: 0 },
      { dx: 6, dy: -2, color: "#2563eb", tier: 2 },
      { dx: 7, dy: -2, color: "#818cf8", tier: 1 }, // violet accent
      { dx: 1, dy: -1, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: -1, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: -1, color: "#38bdf8", tier: 3 },
      { dx: 4, dy: -1, color: "#0ea5e9", tier: 3 },
      { dx: 5, dy: -1, color: "#1d4ed8", tier: 2 },
      { dx: 6, dy: -1, color: "#070f22", tier: 0 },
      // Notch row
      { dx: 1, dy: 0, color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: 0, color: "#38bdf8", tier: 3 },
      { dx: 3, dy: 0, color: "#0b1730", tier: 0 },
      { dx: 4, dy: 0, color: "#2563eb", tier: 2 },
      { dx: 5, dy: 0, color: "#818cf8", tier: 1 },
      // Hindwing
      { dx: 1, dy: 1, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: 1, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: 1, color: "#38bdf8", tier: 3 },
      { dx: 4, dy: 1, color: "#0ea5e9", tier: 3 },
      { dx: 5, dy: 1, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: 2, color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: 2, color: "#ffffff", tier: 4, isCore: true },
      { dx: 3, dy: 2, color: "#38bdf8", tier: 3 },
      { dx: 4, dy: 2, color: "#070f22", tier: 0 },
      { dx: 5, dy: 2, color: "#818cf8", tier: 1 },
      { dx: 1, dy: 3, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: 3, color: "#38bdf8", tier: 3 },
      { dx: 3, dy: 3, color: "#0ea5e9", tier: 3 },
      { dx: 4, dy: 3, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: 4, color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: 4, color: "#2563eb", tier: 2 },
      { dx: 3, dy: 4, color: "#070f22", tier: 0 },
      { dx: 1, dy: 5, color: "#1d4ed8", tier: 2 },
      { dx: 2, dy: 5, color: "#0b1730", tier: 0 },
    ];

    // Frame 1: Wings Half-Raised (Horizontal span contracts from 7 to 5)
    const f1Half: HalfPixel[] = [
      ...body,
      { dx: 3, dy: -6, color: "#0ea5e9", tier: 3 },
      { dx: 4, dy: -6, color: "#38bdf8", tier: 3 },
      { dx: 5, dy: -6, color: "#0284c7", tier: 2 },
      { dx: 2, dy: -5, color: "#38bdf8", tier: 3 },
      { dx: 3, dy: -5, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 4, dy: -5, color: "#ffffff", tier: 4, isCore: true },
      { dx: 5, dy: -5, color: "#38bdf8", tier: 3 },
      { dx: 6, dy: -5, color: "#0284c7", tier: 2 },
      { dx: 1, dy: -4, color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: -4, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: -4, color: "#ffffff", tier: 4, isCore: true },
      { dx: 4, dy: -4, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 5, dy: -4, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: -3, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: -3, color: "#ffffff", tier: 4, isCore: true },
      { dx: 3, dy: -3, color: "#38bdf8", tier: 3 },
      { dx: 4, dy: -3, color: "#0b1730", tier: 0 },
      { dx: 5, dy: -3, color: "#818cf8", tier: 1 },
      { dx: 1, dy: -2, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: -2, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: -2, color: "#0ea5e9", tier: 3 },
      { dx: 4, dy: -2, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: -1, color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: -1, color: "#38bdf8", tier: 3 },
      { dx: 3, dy: -1, color: "#070f22", tier: 0 },
      { dx: 1, dy: 0,  color: "#38bdf8", tier: 3 },
      { dx: 2, dy: 0,  color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: 0,  color: "#0ea5e9", tier: 3 },
      { dx: 4, dy: 0,  color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: 1,  color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: 1,  color: "#38bdf8", tier: 3 },
      { dx: 3, dy: 1,  color: "#2563eb", tier: 2 },
      { dx: 4, dy: 1,  color: "#818cf8", tier: 1 },
      { dx: 1, dy: 2,  color: "#38bdf8", tier: 3 },
      { dx: 2, dy: 2,  color: "#070f22", tier: 0 },
      { dx: 3, dy: 2,  color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: 3,  color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: 3,  color: "#2563eb", tier: 2 },
      { dx: 1, dy: 4,  color: "#1d4ed8", tier: 2 },
    ];

    // Frame 2: Wings Folded Up (Narrow vertical silhouette, span 3)
    const f2Half: HalfPixel[] = [
      ...body,
      { dx: 2, dy: -7, color: "#38bdf8", tier: 3 },
      { dx: 3, dy: -7, color: "#0ea5e9", tier: 3 },
      { dx: 1, dy: -6, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 2, dy: -6, color: "#ffffff", tier: 4, isCore: true },
      { dx: 3, dy: -6, color: "#38bdf8", tier: 3 },
      { dx: 1, dy: -5, color: "#ffffff", tier: 4, isCore: true },
      { dx: 2, dy: -5, color: "#ffffff", tier: 4, isCore: true },
      { dx: 3, dy: -5, color: "#0ea5e9", tier: 3 },
      { dx: 4, dy: -5, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: -4, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 2, dy: -4, color: "#38bdf8", tier: 3 },
      { dx: 3, dy: -4, color: "#070f22", tier: 0 },
      { dx: 1, dy: -3, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: -3, color: "#0ea5e9", tier: 3 },
      { dx: 3, dy: -3, color: "#818cf8", tier: 1 },
      { dx: 1, dy: -2, color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: -2, color: "#38bdf8", tier: 3 },
      { dx: 1, dy: -1, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: -1, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: 0,  color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: 0,  color: "#38bdf8", tier: 3 },
      { dx: 1, dy: 1,  color: "#38bdf8", tier: 3 },
      { dx: 2, dy: 1,  color: "#070f22", tier: 0 },
      { dx: 1, dy: 2,  color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: 2,  color: "#818cf8", tier: 1 },
      { dx: 1, dy: 3,  color: "#1d4ed8", tier: 2 },
    ];

    // Frame 3: Wings Descending (Opening outward again, span 6)
    const f3Half: HalfPixel[] = [
      ...body,
      { dx: 3, dy: -5, color: "#0ea5e9", tier: 3 },
      { dx: 4, dy: -5, color: "#38bdf8", tier: 3 },
      { dx: 5, dy: -5, color: "#0284c7", tier: 2 },
      { dx: 6, dy: -5, color: "#1d4ed8", tier: 2 },
      { dx: 2, dy: -4, color: "#38bdf8", tier: 3 },
      { dx: 3, dy: -4, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 4, dy: -4, color: "#ffffff", tier: 4, isCore: true },
      { dx: 5, dy: -4, color: "#38bdf8", tier: 3 },
      { dx: 6, dy: -4, color: "#0284c7", tier: 2 },
      { dx: 1, dy: -3, color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: -3, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: -3, color: "#ffffff", tier: 4, isCore: true },
      { dx: 4, dy: -3, color: "#38bdf8", tier: 3 },
      { dx: 5, dy: -3, color: "#070f22", tier: 0 },
      { dx: 6, dy: -3, color: "#818cf8", tier: 1 },
      { dx: 1, dy: -2, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: -2, color: "#ffffff", tier: 4, isCore: true },
      { dx: 3, dy: -2, color: "#38bdf8", tier: 3 },
      { dx: 4, dy: -2, color: "#0ea5e9", tier: 3 },
      { dx: 5, dy: -2, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: -1, color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: -1, color: "#38bdf8", tier: 3 },
      { dx: 3, dy: -1, color: "#0b1730", tier: 0 },
      { dx: 4, dy: -1, color: "#2563eb", tier: 2 },
      { dx: 5, dy: -1, color: "#818cf8", tier: 1 },
      { dx: 1, dy: 0,  color: "#38bdf8", tier: 3 },
      { dx: 2, dy: 0,  color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: 0,  color: "#38bdf8", tier: 3 },
      { dx: 4, dy: 0,  color: "#0ea5e9", tier: 3 },
      { dx: 1, dy: 1,  color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: 1,  color: "#38bdf8", tier: 3 },
      { dx: 3, dy: 1,  color: "#070f22", tier: 0 },
      { dx: 4, dy: 1,  color: "#818cf8", tier: 1 },
      { dx: 1, dy: 2,  color: "#38bdf8", tier: 3 },
      { dx: 2, dy: 2,  color: "#0ea5e9", tier: 3 },
      { dx: 3, dy: 2,  color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: 3,  color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: 3,  color: "#2563eb", tier: 2 },
      { dx: 1, dy: 4,  color: "#1d4ed8", tier: 2 },
    ];

    speciesList.push({
      name: "Morpho",
      frames: [
        buildSymmetricalFrame(f0Half),
        buildSymmetricalFrame(f1Half),
        buildSymmetricalFrame(f2Half),
        buildSymmetricalFrame(f3Half),
      ],
      widthCells: 15,
      heightCells: 13,
      baseAlpha: 0.95,
      flapSpeed: 0.09,
    });
  }

  // --------------------------------------------------------------------------
  // SPECIES 2: SWALLOWTAIL (Swept wings with distinct tail spur, 13x13 cells)
  // --------------------------------------------------------------------------
  {
    const body: HalfPixel[] = [
      { dx: 0, dy: -4, color: "#0ea5e9", tier: 3 },
      { dx: 0, dy: -3, color: "#38bdf8", tier: 3, isCore: true },
      { dx: 0, dy: -2, color: "#070f22", tier: 0 },
      { dx: 0, dy: -1, color: "#38bdf8", tier: 3, isCore: true },
      { dx: 0, dy: 0,  color: "#070f22", tier: 0 },
      { dx: 0, dy: 1,  color: "#0ea5e9", tier: 3 },
      { dx: 0, dy: 2,  color: "#070f22", tier: 0 },
      { dx: 0, dy: 3,  color: "#0ea5e9", tier: 3 },
      // Antennae
      { dx: 1, dy: -5, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: -6, color: "#ffffff", tier: 4, isCore: true },
    ];

    // Frame 0: Open with Swallowtail spurs
    const f0Half: HalfPixel[] = [
      ...body,
      { dx: 4, dy: -5, color: "#0ea5e9", tier: 3 },
      { dx: 5, dy: -5, color: "#38bdf8", tier: 3 },
      { dx: 3, dy: -4, color: "#38bdf8", tier: 3 },
      { dx: 4, dy: -4, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 5, dy: -4, color: "#0284c7", tier: 2 },
      { dx: 6, dy: -4, color: "#1d4ed8", tier: 2 },
      { dx: 2, dy: -3, color: "#38bdf8", tier: 3 },
      { dx: 3, dy: -3, color: "#ffffff", tier: 4, isCore: true },
      { dx: 4, dy: -3, color: "#38bdf8", tier: 3 },
      { dx: 5, dy: -3, color: "#070f22", tier: 0 },
      { dx: 6, dy: -3, color: "#818cf8", tier: 1 },
      { dx: 1, dy: -2, color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: -2, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: -2, color: "#38bdf8", tier: 3 },
      { dx: 4, dy: -2, color: "#1d4ed8", tier: 2 },
      { dx: 5, dy: -2, color: "#070f22", tier: 0 },
      { dx: 1, dy: -1, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: -1, color: "#0ea5e9", tier: 3 },
      { dx: 3, dy: -1, color: "#2563eb", tier: 2 },
      { dx: 4, dy: -1, color: "#818cf8", tier: 1 },
      { dx: 1, dy: 0,  color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: 0,  color: "#38bdf8", tier: 3 },
      { dx: 3, dy: 0,  color: "#070f22", tier: 0 },
      // Hindwing with tail spur
      { dx: 1, dy: 1,  color: "#38bdf8", tier: 3 },
      { dx: 2, dy: 1,  color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: 1,  color: "#0ea5e9", tier: 3 },
      { dx: 4, dy: 1,  color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: 2,  color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: 2,  color: "#38bdf8", tier: 3 },
      { dx: 3, dy: 2,  color: "#070f22", tier: 0 },
      { dx: 4, dy: 2,  color: "#818cf8", tier: 1 },
      { dx: 1, dy: 3,  color: "#38bdf8", tier: 3 },
      { dx: 2, dy: 3,  color: "#1d4ed8", tier: 2 },
      { dx: 3, dy: 3,  color: "#818cf8", tier: 1 },
      { dx: 1, dy: 4,  color: "#1d4ed8", tier: 2 },
      { dx: 2, dy: 4,  color: "#070f22", tier: 0 },
      // Tail Spur
      { dx: 2, dy: 5,  color: "#c084fc", tier: 1 },
      { dx: 3, dy: 6,  color: "#818cf8", tier: 1 },
    ];

    // Frame 1: Rising
    const f1Half: HalfPixel[] = [
      ...body,
      { dx: 3, dy: -6, color: "#38bdf8", tier: 3 },
      { dx: 4, dy: -6, color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: -5, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: -5, color: "#ffffff", tier: 4, isCore: true },
      { dx: 4, dy: -5, color: "#0284c7", tier: 2 },
      { dx: 5, dy: -5, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: -4, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: -4, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: -4, color: "#38bdf8", tier: 3 },
      { dx: 4, dy: -4, color: "#818cf8", tier: 1 },
      { dx: 1, dy: -3, color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: -3, color: "#38bdf8", tier: 3 },
      { dx: 3, dy: -3, color: "#070f22", tier: 0 },
      { dx: 1, dy: -2, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: -2, color: "#0ea5e9", tier: 3 },
      { dx: 3, dy: -2, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: -1, color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: -1, color: "#38bdf8", tier: 3 },
      { dx: 1, dy: 0,  color: "#38bdf8", tier: 3 },
      { dx: 2, dy: 0,  color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: 0,  color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: 1,  color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: 1,  color: "#818cf8", tier: 1 },
      { dx: 1, dy: 2,  color: "#38bdf8", tier: 3 },
      { dx: 2, dy: 2,  color: "#070f22", tier: 0 },
      { dx: 1, dy: 3,  color: "#1d4ed8", tier: 2 },
      { dx: 2, dy: 4,  color: "#c084fc", tier: 1 },
      { dx: 2, dy: 5,  color: "#818cf8", tier: 1 },
    ];

    // Frame 2: Folded
    const f2Half: HalfPixel[] = [
      ...body,
      { dx: 2, dy: -7, color: "#38bdf8", tier: 3 },
      { dx: 1, dy: -6, color: "#ffffff", tier: 4, isCore: true },
      { dx: 2, dy: -6, color: "#38bdf8", tier: 3 },
      { dx: 1, dy: -5, color: "#ffffff", tier: 4, isCore: true },
      { dx: 2, dy: -5, color: "#0ea5e9", tier: 3 },
      { dx: 3, dy: -5, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: -4, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 2, dy: -4, color: "#070f22", tier: 0 },
      { dx: 1, dy: -3, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: -3, color: "#818cf8", tier: 1 },
      { dx: 1, dy: -2, color: "#0ea5e9", tier: 3 },
      { dx: 1, dy: -1, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: -1, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: 0,  color: "#0ea5e9", tier: 3 },
      { dx: 1, dy: 1,  color: "#38bdf8", tier: 3 },
      { dx: 1, dy: 2,  color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: 3,  color: "#c084fc", tier: 1 },
      { dx: 2, dy: 4,  color: "#818cf8", tier: 1 },
    ];

    // Frame 3: Descending
    const f3Half: HalfPixel[] = [
      ...body,
      { dx: 3, dy: -5, color: "#38bdf8", tier: 3 },
      { dx: 4, dy: -5, color: "#0ea5e9", tier: 3 },
      { dx: 5, dy: -5, color: "#1d4ed8", tier: 2 },
      { dx: 2, dy: -4, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: -4, color: "#ffffff", tier: 4, isCore: true },
      { dx: 4, dy: -4, color: "#0284c7", tier: 2 },
      { dx: 5, dy: -4, color: "#818cf8", tier: 1 },
      { dx: 1, dy: -3, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: -3, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: -3, color: "#38bdf8", tier: 3 },
      { dx: 4, dy: -3, color: "#070f22", tier: 0 },
      { dx: 1, dy: -2, color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: -2, color: "#38bdf8", tier: 3 },
      { dx: 3, dy: -2, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: -1, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: -1, color: "#0ea5e9", tier: 3 },
      { dx: 3, dy: -1, color: "#818cf8", tier: 1 },
      { dx: 1, dy: 0,  color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: 0,  color: "#38bdf8", tier: 3 },
      { dx: 1, dy: 1,  color: "#38bdf8", tier: 3 },
      { dx: 2, dy: 1,  color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: 1,  color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: 2,  color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: 2,  color: "#818cf8", tier: 1 },
      { dx: 1, dy: 3,  color: "#1d4ed8", tier: 2 },
      { dx: 2, dy: 4,  color: "#c084fc", tier: 1 },
      { dx: 2, dy: 5,  color: "#818cf8", tier: 1 },
    ];

    speciesList.push({
      name: "Swallowtail",
      frames: [
        buildSymmetricalFrame(f0Half),
        buildSymmetricalFrame(f1Half),
        buildSymmetricalFrame(f2Half),
        buildSymmetricalFrame(f3Half),
      ],
      widthCells: 13,
      heightCells: 13,
      baseAlpha: 0.88,
      flapSpeed: 0.085,
    });
  }

  // --------------------------------------------------------------------------
  // SPECIES 3: SYLPH (Agile, 9x9 cells, high electric core, midground presence)
  // --------------------------------------------------------------------------
  {
    const body: HalfPixel[] = [
      { dx: 0, dy: -3, color: "#38bdf8", tier: 3 },
      { dx: 0, dy: -2, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 0, dy: -1, color: "#070f22", tier: 0 },
      { dx: 0, dy: 0,  color: "#38bdf8", tier: 3, isCore: true },
      { dx: 0, dy: 1,  color: "#070f22", tier: 0 },
      { dx: 0, dy: 2,  color: "#0ea5e9", tier: 3 },
      // Antennae
      { dx: 1, dy: -4, color: "#ffffff", tier: 4, isCore: true },
    ];

    // Frame 0: Open
    const f0Half: HalfPixel[] = [
      ...body,
      { dx: 3, dy: -3, color: "#38bdf8", tier: 3 },
      { dx: 4, dy: -3, color: "#0284c7", tier: 2 },
      { dx: 2, dy: -2, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: -2, color: "#ffffff", tier: 4, isCore: true },
      { dx: 4, dy: -2, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: -1, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: -1, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: -1, color: "#0ea5e9", tier: 3 },
      { dx: 1, dy: 0,  color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: 0,  color: "#38bdf8", tier: 3 },
      { dx: 3, dy: 0,  color: "#818cf8", tier: 1 },
      { dx: 1, dy: 1,  color: "#38bdf8", tier: 3 },
      { dx: 2, dy: 1,  color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 3, dy: 1,  color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: 2,  color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: 2,  color: "#818cf8", tier: 1 },
      { dx: 1, dy: 3,  color: "#1d4ed8", tier: 2 },
    ];

    // Frame 1: Rising
    const f1Half: HalfPixel[] = [
      ...body,
      { dx: 2, dy: -4, color: "#38bdf8", tier: 3 },
      { dx: 3, dy: -4, color: "#0284c7", tier: 2 },
      { dx: 1, dy: -3, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 2, dy: -3, color: "#ffffff", tier: 4, isCore: true },
      { dx: 3, dy: -3, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: -2, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: -2, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 1, dy: -1, color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: -1, color: "#38bdf8", tier: 3 },
      { dx: 1, dy: 0,  color: "#38bdf8", tier: 3 },
      { dx: 2, dy: 0,  color: "#818cf8", tier: 1 },
      { dx: 1, dy: 1,  color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: 1,  color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: 2,  color: "#1d4ed8", tier: 2 },
    ];

    // Frame 2: Folded
    const f2Half: HalfPixel[] = [
      ...body,
      { dx: 1, dy: -5, color: "#38bdf8", tier: 3 },
      { dx: 1, dy: -4, color: "#ffffff", tier: 4, isCore: true },
      { dx: 2, dy: -4, color: "#0284c7", tier: 2 },
      { dx: 1, dy: -3, color: "#ffffff", tier: 4, isCore: true },
      { dx: 2, dy: -3, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: -2, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 1, dy: -1, color: "#38bdf8", tier: 3 },
      { dx: 1, dy: 0,  color: "#0ea5e9", tier: 3 },
      { dx: 1, dy: 1,  color: "#38bdf8", tier: 3 },
      { dx: 1, dy: 2,  color: "#818cf8", tier: 1 },
    ];

    // Frame 3: Descending
    const f3Half: HalfPixel[] = [
      ...body,
      { dx: 2, dy: -3, color: "#38bdf8", tier: 3 },
      { dx: 3, dy: -3, color: "#0284c7", tier: 2 },
      { dx: 1, dy: -2, color: "#e0f7fa", tier: 4, isCore: true },
      { dx: 2, dy: -2, color: "#ffffff", tier: 4, isCore: true },
      { dx: 3, dy: -2, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: -1, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: -1, color: "#0ea5e9", tier: 3 },
      { dx: 1, dy: 0,  color: "#0ea5e9", tier: 3 },
      { dx: 2, dy: 0,  color: "#38bdf8", tier: 3 },
      { dx: 1, dy: 1,  color: "#38bdf8", tier: 3 },
      { dx: 2, dy: 1,  color: "#818cf8", tier: 1 },
      { dx: 1, dy: 2,  color: "#1d4ed8", tier: 2 },
    ];

    speciesList.push({
      name: "Sylph",
      frames: [
        buildSymmetricalFrame(f0Half),
        buildSymmetricalFrame(f1Half),
        buildSymmetricalFrame(f2Half),
        buildSymmetricalFrame(f3Half),
      ],
      widthCells: 9,
      heightCells: 9,
      baseAlpha: 0.75,
      flapSpeed: 0.075,
    });
  }

  // --------------------------------------------------------------------------
  // SPECIES 4: MICRO-GLIDER (5x5 cells, deep space digital speck)
  // --------------------------------------------------------------------------
  {
    const body: HalfPixel[] = [
      { dx: 0, dy: -2, color: "#38bdf8", tier: 3 },
      { dx: 0, dy: -1, color: "#ffffff", tier: 4, isCore: true },
      { dx: 0, dy: 0,  color: "#070f22", tier: 0 },
      { dx: 0, dy: 1,  color: "#0ea5e9", tier: 3 },
    ];

    // Frame 0: Open
    const f0Half: HalfPixel[] = [
      ...body,
      { dx: 1, dy: -2, color: "#38bdf8", tier: 3 },
      { dx: 2, dy: -2, color: "#0284c7", tier: 2 },
      { dx: 1, dy: -1, color: "#ffffff", tier: 4, isCore: true },
      { dx: 2, dy: -1, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: 0,  color: "#38bdf8", tier: 3 },
      { dx: 1, dy: 1,  color: "#818cf8", tier: 1 },
    ];

    // Frame 1: Rising
    const f1Half: HalfPixel[] = [
      ...body,
      { dx: 1, dy: -3, color: "#38bdf8", tier: 3 },
      { dx: 1, dy: -2, color: "#ffffff", tier: 4, isCore: true },
      { dx: 2, dy: -2, color: "#1d4ed8", tier: 2 },
      { dx: 1, dy: -1, color: "#38bdf8", tier: 3 },
      { dx: 1, dy: 0,  color: "#818cf8", tier: 1 },
    ];

    // Frame 2: Folded
    const f2Half: HalfPixel[] = [
      ...body,
      { dx: 1, dy: -3, color: "#ffffff", tier: 4, isCore: true },
      { dx: 1, dy: -2, color: "#38bdf8", tier: 3 },
      { dx: 1, dy: -1, color: "#1d4ed8", tier: 2 },
    ];

    // Frame 3: Descending
    const f3Half: HalfPixel[] = [
      ...body,
      { dx: 1, dy: -2, color: "#ffffff", tier: 4, isCore: true },
      { dx: 2, dy: -2, color: "#0284c7", tier: 2 },
      { dx: 1, dy: -1, color: "#38bdf8", tier: 3 },
      { dx: 1, dy: 0,  color: "#818cf8", tier: 1 },
    ];

    speciesList.push({
      name: "MicroGlider",
      frames: [
        buildSymmetricalFrame(f0Half),
        buildSymmetricalFrame(f1Half),
        buildSymmetricalFrame(f2Half),
        buildSymmetricalFrame(f3Half),
      ],
      widthCells: 5,
      heightCells: 5,
      baseAlpha: 0.55,
      flapSpeed: 0.09,
    });
  }

  return speciesList;
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

const PixelButterflies: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const speciesList = createSpeciesList();

    let width = 0;
    let height = 0;
    let cols = 0;
    let rows = 0;
    let dpr = 1;

    let butterflies: ButterflyInstance[] = [];
    let particles: GridParticle[] = [];
    let ambientDust: GridDust[] = [];
    let ripples: GridRipple[] = [];

    const mouse = {
      gridCol: -100,
      gridRow: -100,
      active: false,
    };

    // Calculate target butterfly count based on grid resolution
    const getTargetCount = (c: number, r: number) => {
      const totalCells = c * r;
      if (totalCells < 4000) return 28;
      if (totalCells < 9000) return 42;
      if (totalCells < 16000) return 60;
      return 75;
    };

    const initEntities = (c: number, r: number) => {
      const count = getTargetCount(c, r);
      butterflies = [];

      for (let i = 0; i < count; i++) {
        // Species weighting:
        // 14% Royal Morpho (large)
        // 26% Swallowtail (medium)
        // 35% Sylph (compact)
        // 25% MicroGlider (deep background)
        const rand = Math.random();
        let speciesIdx: number;
        if (rand < 0.14) {
          speciesIdx = 0;
        } else if (rand < 0.40) {
          speciesIdx = 1;
        } else if (rand < 0.75) {
          speciesIdx = 2;
        } else {
          speciesIdx = 3;
        }

        const angle = Math.random() * Math.PI * 2;
        // Speed in grid units per second (2.5 to 5.5 grid units/sec)
        const speed = (2.2 + Math.random() * 2.8) * (speciesIdx === 3 ? 0.8 : 1.0);
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;

        butterflies.push({
          id: i,
          speciesIndex: speciesIdx,
          accX: Math.random() * c,
          accY: Math.random() * r,
          vx,
          vy,
          baseSpeed: speed,
          currentFrame: Math.floor(Math.random() * 4),
          frameTimer: Math.random() * 0.1,
          isGliding: false,
          glideTimer: 1.5 + Math.random() * 3.0,
          flapCount: 0,
          targetFlapCount: 4 + Math.floor(Math.random() * 6),
          targetVx: vx,
          targetVy: vy,
          wanderTimer: 1.0 + Math.random() * 2.5,
          particleCooldown: 0.5 + Math.random() * 1.5,
          startleTimer: 0,
        });
      }

      // Sort with smallest in back, largest in front
      butterflies.sort((a, b) => b.speciesIndex - a.speciesIndex);

      // Ambient stardust (snapped strictly to grid cells)
      ambientDust = [];
      const dustCount = Math.floor(c * r * 0.007);
      for (let i = 0; i < dustCount; i++) {
        ambientDust.push({
          col: Math.floor(Math.random() * c),
          row: Math.floor(Math.random() * r),
          alpha: 0.08 + Math.random() * 0.32,
          phase: Math.random() * Math.PI * 2,
          pulseSpeed: 1.5 + Math.random() * 2.5,
        });
      }
    };

    const handleResize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.floor(rect.width);
      height = Math.floor(rect.height);
      cols = Math.ceil(width / CELL_SIZE);
      rows = Math.ceil(height / CELL_SIZE);
      dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);

      if (butterflies.length === 0) {
        initEntities(cols, rows);
      } else {
        butterflies.forEach((b) => {
          if (b.accX > cols) b.accX = Math.random() * cols;
          if (b.accY > rows) b.accY = Math.random() * rows;
        });
      }
    };

    const resizeObserver = new ResizeObserver(() => handleResize());
    resizeObserver.observe(container);
    handleResize();

    // ========================================================================
    // INTERACTION HANDLERS (Integer Grid Snapped)
    // ========================================================================

    const onPointerMove = (e: MouseEvent | TouchEvent) => {
      const rect = container.getBoundingClientRect();
      const clientX = "touches" in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
      const clientY = "touches" in e ? e.touches[0].clientY : (e as MouseEvent).clientY;

      const px = clientX - rect.left;
      const py = clientY - rect.top;

      mouse.gridCol = Math.floor(px / CELL_SIZE);
      mouse.gridRow = Math.floor(py / CELL_SIZE);
      mouse.active = true;
    };

    const onPointerLeave = () => {
      mouse.active = false;
      mouse.gridCol = -100;
      mouse.gridRow = -100;
    };

    const triggerGridRipple = (cCol: number, cRow: number) => {
      ripples.push({
        centerCol: cCol,
        centerRow: cRow,
        radius: 1,
        maxRadius: 24, // grid units
        alpha: 0.95,
      });

      // Scatter nearby butterflies
      butterflies.forEach((b) => {
        const dx = b.accX - cCol;
        const dy = b.accY - cRow;
        const dist = Math.hypot(dx, dy);
        if (dist < 28 && dist > 0) {
          const push = (1 - dist / 28) * 8.0;
          b.vx += (dx / dist) * push;
          b.vy += (dy / dist) * push;
          b.startleTimer = 1.5;
          b.isGliding = false;
        }
      });

      // Spawn burst of grid particles
      for (let i = 0; i < 18; i++) {
        const pAngle = Math.random() * Math.PI * 2;
        const pSpeed = 2.5 + Math.random() * 5.0;
        particles.push({
          accX: cCol,
          accY: cRow,
          vx: Math.cos(pAngle) * pSpeed,
          vy: Math.sin(pAngle) * pSpeed,
          color: PALETTE.tier4_core[Math.floor(Math.random() * PALETTE.tier4_core.length)],
          alpha: 1.0,
          life: 0,
          maxLife: 1.2 + Math.random() * 0.8,
          twinkleSpeed: 8.0,
        });
      }
    };

    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const rect = container.getBoundingClientRect();
      const clientX = "touches" in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
      const clientY = "touches" in e ? e.touches[0].clientY : (e as MouseEvent).clientY;
      const cCol = Math.floor((clientX - rect.left) / CELL_SIZE);
      const cRow = Math.floor((clientY - rect.top) / CELL_SIZE);
      triggerGridRipple(cCol, cRow);
    };

    window.addEventListener("mousemove", onPointerMove, { passive: true });
    window.addEventListener("touchstart", onPointerMove, { passive: true });
    window.addEventListener("touchmove", onPointerMove, { passive: true });
    window.addEventListener("touchend", onPointerLeave, { passive: true });
    container.addEventListener("mouseleave", onPointerLeave);
    container.addEventListener("mousedown", onPointerDown);

    // ========================================================================
    // ANIMATION & RENDER LOOP
    // ========================================================================

    let animId: number;
    let lastTime = performance.now();

    const render = (now: number) => {
      animId = requestAnimationFrame(render);

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const timeSec = now * 0.001;

      // ----------------------------------------------------------------------
      // 1. DEEP MIDNIGHT NAVY CANVAS BACKGROUND
      // ----------------------------------------------------------------------
      const bgGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        0,
        width * 0.5,
        height * 0.5,
        Math.hypot(width, height) * 0.7
      );
      bgGrad.addColorStop(0, "#08122a");
      bgGrad.addColorStop(0.55, "#040918");
      bgGrad.addColorStop(1, "#02040c");

      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // ----------------------------------------------------------------------
      // 2. MATHEMATICALLY ENFORCED SHARED BACKGROUND GRID
      // Every line aligns with the pixel cells!
      // ----------------------------------------------------------------------
      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "rgba(40, 80, 135, 0.18)";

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

      // Precision crosshairs at every 4th grid intersection
      ctx.strokeStyle = "rgba(125, 211, 252, 0.22)";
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

      // ----------------------------------------------------------------------
      // 3. AMBIENT GRID STARDUST (Snapped strictly to 8x8 cells)
      // ----------------------------------------------------------------------
      ctx.save();
      for (let i = 0; i < ambientDust.length; i++) {
        const d = ambientDust[i];
        const pulse = 0.65 + 0.35 * Math.sin(timeSec * d.pulseSpeed + d.phase);
        const alpha = d.alpha * pulse;

        ctx.fillStyle = "#bae6fd";
        ctx.globalAlpha = alpha;
        ctx.fillRect(
          d.col * CELL_SIZE + 1,
          d.row * CELL_SIZE + 1,
          CELL_SIZE - 1,
          CELL_SIZE - 1
        );
      }
      ctx.restore();

      // ----------------------------------------------------------------------
      // 4. DISCRETE GRID SHOCKWAVES & RIPPLES
      // ----------------------------------------------------------------------
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rip = ripples[i];
        rip.radius += dt * 14.0; // expand in grid units
        rip.alpha *= 0.94;

        const currentRad = Math.floor(rip.radius);
        ctx.save();
        ctx.fillStyle = "#38bdf8";
        ctx.globalAlpha = rip.alpha * 0.45;

        // Render discrete ring of grid cells at radius
        for (let a = 0; a < 24; a++) {
          const angle = (a / 24) * Math.PI * 2;
          const rCol = rip.centerCol + Math.round(Math.cos(angle) * currentRad);
          const rRow = rip.centerRow + Math.round(Math.sin(angle) * currentRad);
          if (rCol >= 0 && rCol < cols && rRow >= 0 && rRow < rows) {
            ctx.fillRect(
              rCol * CELL_SIZE + 1,
              rRow * CELL_SIZE + 1,
              CELL_SIZE - 1,
              CELL_SIZE - 1
            );
          }
        }
        ctx.restore();

        if (rip.radius >= rip.maxRadius || rip.alpha < 0.02) {
          ripples.splice(i, 1);
        }
      }

      // ----------------------------------------------------------------------
      // 5. DETACHED DISSOLVING GRID PIXELS
      // ----------------------------------------------------------------------
      ctx.save();
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.accX += p.vx * dt;
        p.accY += p.vy * dt;
        p.vx *= 0.96;
        p.vy = p.vy * 0.96 - 0.2 * dt; // slow thermal lift
        p.life += dt;

        // Mouse wake impulse
        if (mouse.active) {
          const mdx = p.accX - mouse.gridCol;
          const mdy = p.accY - mouse.gridRow;
          const mDist = Math.hypot(mdx, mdy);
          if (mDist < 9 && mDist > 0) {
            const push = (1 - mDist / 9) * 3.5 * dt;
            p.vx += (mdx / mDist) * push;
            p.vy += (mdy / mDist) * push;
          }
        }

        const lifeRatio = p.life / p.maxLife;
        const twinkle = 0.75 + 0.25 * Math.sin(timeSec * p.twinkleSpeed);
        const currentAlpha = (1 - lifeRatio) * p.alpha * twinkle;

        if (lifeRatio >= 1 || currentAlpha <= 0.02) {
          particles.splice(i, 1);
          continue;
        }

        // SNAPPED STRICTLY TO INTEGER GRID
        const pCol = Math.round(p.accX);
        const pRow = Math.round(p.accY);

        if (pCol >= 0 && pCol < cols && pRow >= 0 && pRow < rows) {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = currentAlpha;
          ctx.fillRect(
            pCol * CELL_SIZE + 1,
            pRow * CELL_SIZE + 1,
            CELL_SIZE - 1,
            CELL_SIZE - 1
          );
        }
      }
      ctx.restore();

      // ----------------------------------------------------------------------
      // 6. BUTTERFLY UPDATE & STRICT ORTHOGONAL GRID RENDERING
      // ----------------------------------------------------------------------
      for (let i = 0; i < butterflies.length; i++) {
        const b = butterflies[i];
        const species = speciesList[b.speciesIndex];

        // Startle decay
        if (b.startleTimer > 0) {
          b.startleTimer = Math.max(0, b.startleTimer - dt);
        }

        // Gliding vs flapping state machine
        b.glideTimer -= dt;
        if (b.glideTimer <= 0) {
          b.isGliding = !b.isGliding;
          if (b.isGliding) {
            b.glideTimer = 1.2 + Math.random() * 2.8;
            b.currentFrame = 0; // lock wings in spread posture
          } else {
            b.glideTimer = (4 + Math.random() * 6) * species.flapSpeed * 4;
            b.currentFrame = 0;
          }
        }

        // Discrete frame step update
        if (!b.isGliding || b.startleTimer > 0) {
          b.frameTimer += dt * (1 + b.startleTimer * 0.8);
          if (b.frameTimer >= species.flapSpeed) {
            b.frameTimer -= species.flapSpeed;
            b.currentFrame = (b.currentFrame + 1) % 4;
          }
        }

        // Wandering direction
        b.wanderTimer -= dt;
        if (b.wanderTimer <= 0) {
          b.wanderTimer = 1.5 + Math.random() * 2.5;
          const wanderAngle = Math.atan2(b.vy, b.vx) + (Math.random() - 0.5) * 0.85;
          const speed = b.baseSpeed * (1 + b.startleTimer * 0.6);
          b.targetVx = Math.cos(wanderAngle) * speed;
          b.targetVy = Math.sin(wanderAngle) * speed;
        }

        // Mouse repulsion & attraction on the grid
        if (mouse.active) {
          const mdx = b.accX - mouse.gridCol;
          const mdy = b.accY - mouse.gridRow;
          const mDist = Math.hypot(mdx, mdy);

          if (mDist < 12 && mDist > 0) {
            // Evasion
            const push = (1 - mDist / 12) * 6.5;
            b.targetVx = (mdx / mDist) * push;
            b.targetVy = (mdy / mDist) * push;
            b.startleTimer = 1.2;
            b.isGliding = false;
          } else if (mDist < 26 && mDist >= 12) {
            // Gentle orbital curiosity
            const orbitAngle = Math.atan2(mdy, mdx) + Math.PI * 0.45;
            b.targetVx = b.targetVx * 0.88 + Math.cos(orbitAngle) * b.baseSpeed * 0.12;
            b.targetVy = b.targetVy * 0.88 + Math.sin(orbitAngle) * b.baseSpeed * 0.12;
          }
        }

        // Smooth velocity interpolation
        b.vx = b.vx * 0.92 + b.targetVx * 0.08;
        b.vy = b.vy * 0.92 + b.targetVy * 0.08;

        b.accX += b.vx * dt;
        b.accY += b.vy * dt;

        // Boundary wrap
        const pad = Math.max(species.widthCells, species.heightCells);
        if (b.accX < -pad) b.accX = cols + pad;
        if (b.accX > cols + pad) b.accX = -pad;
        if (b.accY < -pad) b.accY = rows + pad;
        if (b.accY > rows + pad) b.accY = -pad;

        // Detached trail pixel emission
        b.particleCooldown -= dt;
        if (b.particleCooldown <= 0 && b.speciesIndex <= 2) {
          b.particleCooldown = 0.45 + Math.random() * 0.85;
          const wingSide = Math.random() > 0.5 ? 1 : -1;
          const offsetCol = wingSide * Math.floor(species.widthCells * 0.45);
          particles.push({
            accX: b.accX + offsetCol,
            accY: b.accY + 1,
            vx: -b.vx * 0.3 + (Math.random() - 0.5) * 0.8,
            vy: -b.vy * 0.3 + (Math.random() - 0.5) * 0.8,
            color: PALETTE.tier4_core[Math.floor(Math.random() * PALETTE.tier4_core.length)],
            alpha: 0.9 * species.baseAlpha,
            life: 0,
            maxLife: 1.4 + Math.random() * 1.0,
            twinkleSpeed: 5.0 + Math.random() * 3.0,
          });
        }

        // --------------------------------------------------------------------
        // RENDER BUTTERFLY PIXEL MATRIX
        // STRICTLY ALIGNED TO INTEGER GLOBAL GRID COORDINATES
        // --------------------------------------------------------------------
        const centerCol = Math.round(b.accX);
        const centerRow = Math.round(b.accY);
        const activeFrame = species.frames[b.currentFrame];
        const pixelCount = activeFrame.pixels.length;

        // Optional ambient core aura for foreground heroes
        if (b.speciesIndex === 0) {
          ctx.save();
          const auraRad = 5; // grid cells
          ctx.fillStyle = "rgba(56, 189, 248, 0.04)";
          for (let ac = -auraRad; ac <= auraRad; ac++) {
            for (let ar = -auraRad; ar <= auraRad; ar++) {
              if (ac * ac + ar * ar <= auraRad * auraRad) {
                const aCol = centerCol + ac;
                const aRow = centerRow + ar;
                if (aCol >= 0 && aCol < cols && aRow >= 0 && aRow < rows) {
                  ctx.fillRect(
                    aCol * CELL_SIZE + 1,
                    aRow * CELL_SIZE + 1,
                    CELL_SIZE - 1,
                    CELL_SIZE - 1
                  );
                }
              }
            }
          }
          ctx.restore();
        }

        // Draw individual square cells
        for (let pIdx = 0; pIdx < pixelCount; pIdx++) {
          const px = activeFrame.pixels[pIdx];

          // STRICT INTEGER GRID SNAPPING
          const targetCol = centerCol + px.dx;
          const targetRow = centerRow + px.dy;

          if (targetCol < 0 || targetCol >= cols || targetRow < 0 || targetRow >= rows) {
            continue;
          }

          // Subtle organic flicker
          const flicker = 0.85 + 0.15 * Math.sin(timeSec * 3.5 + px.dx * 0.7 + px.dy * 0.9);
          const pixelAlpha = Math.min(1.0, species.baseAlpha * flicker);

          ctx.fillStyle = px.color;
          ctx.globalAlpha = pixelAlpha;

          // PERFECT ORTHOGONAL SQUARE - EXACT EDGES ALIGNED TO GLOBAL GRID
          ctx.fillRect(
            targetCol * CELL_SIZE + 1,
            targetRow * CELL_SIZE + 1,
            CELL_SIZE - 1,
            CELL_SIZE - 1
          );
        }
      }
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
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
    <div className="pixel-butterflies-container" ref={containerRef} aria-hidden="true">
      <canvas ref={canvasRef} className="pixel-butterflies-canvas" />
    </div>
  );
};

export default PixelButterflies;
