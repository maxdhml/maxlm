import React, { useId } from "react";

// Dithered Halftone Orb Artwork (Orbkit) — pure radial-gradient glow (zero feGaussianBlur cost)
export const OrbArtwork = () => {
  const uid = useId().replace(/:/g, "");
  const gradId = `orbGlow-${uid}`;
  const haloId = `orbHalo-${uid}`;
  const patId = `stipplePattern-${uid}`;

  return (
    <svg
      viewBox="0 0 200 160"
      className="card-artwork-svg"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id={haloId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.48" />
          <stop offset="55%" stopColor="#0ea5e9" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#0c4a6e" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={gradId} x1="20%" y1="20%" x2="80%" y2="80%">
          <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.96" />
          <stop offset="40%" stopColor="#38bdf8" stopOpacity="0.88" />
          <stop offset="85%" stopColor="#0369a1" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#0c4a6e" stopOpacity="0.15" />
        </linearGradient>
        <pattern id={patId} width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1" fill="#7dd3fc" opacity="0.6" />
          <circle cx="0" cy="0" r="0.6" fill="#38bdf8" opacity="0.4" />
        </pattern>
      </defs>

      {/* Soft optical glow halo */}
      <circle cx="100" cy="80" r="64" fill={`url(#${haloId})`} />

      {/* Outer orbital ellipse 1 */}
      <ellipse
        cx="100"
        cy="80"
        rx="72"
        ry="54"
        fill="none"
        stroke="#7dd3fc"
        strokeWidth="1.2"
        strokeDasharray="1.5 3.5"
        transform="rotate(-22 100 80)"
        opacity="0.75"
      />
      {/* Outer orbital ellipse 2 */}
      <ellipse
        cx="100"
        cy="80"
        rx="65"
        ry="38"
        fill="none"
        stroke="#e0f2fe"
        strokeWidth="1.2"
        strokeDasharray="2 3"
        transform="rotate(32 100 80)"
        opacity="0.8"
      />

      {/* Sphere Base */}
      <circle cx="100" cy="80" r="42" fill={`url(#${gradId})`} />

      {/* Stipple Halftone Texture Overlay on Sphere */}
      <circle cx="100" cy="80" r="41" fill={`url(#${patId})`} opacity="0.85" />

      {/* Crescent highlight */}
      <path
        d="M 68 62 A 38 38 0 0 1 126 54 A 42 42 0 0 0 68 62 Z"
        fill="#ffffff"
        opacity="0.7"
      />

      {/* Inner core shimmer */}
      <ellipse
        cx="86"
        cy="70"
        rx="14"
        ry="18"
        fill="#e0f2fe"
        opacity="0.9"
        transform="rotate(-15 86 70)"
      />
    </svg>
  );
};

// Dithered Maple Leaf Artwork (Auorum)
export const LeafArtwork = () => {
  const uid = useId().replace(/:/g, "");
  const gradId = `leafGrad-${uid}`;
  const haloId = `leafHalo-${uid}`;
  const patId = `leafDots-${uid}`;

  return (
    <svg
      viewBox="0 0 200 160"
      className="card-artwork-svg"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id={haloId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.42" />
          <stop offset="55%" stopColor="#f97316" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#c2410c" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={gradId} x1="15%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stopColor="#fef08a" stopOpacity="0.96" />
          <stop offset="35%" stopColor="#fbbf24" stopOpacity="0.92" />
          <stop offset="70%" stopColor="#f97316" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#c2410c" stopOpacity="0.82" />
        </linearGradient>
        <pattern id={patId} width="5" height="5" patternUnits="userSpaceOnUse">
          <circle cx="2.5" cy="2.5" r="1.1" fill="#fbbf24" opacity="0.75" />
          <circle cx="0" cy="0" r="0.7" fill="#ea580c" opacity="0.6" />
        </pattern>
      </defs>

      {/* Soft warm glow halo */}
      <circle cx="102" cy="80" r="64" fill={`url(#${haloId})`} />

      {/* Leaf Silhouette with warm gradient */}
      <path
        d="M 100 24 
           C 104 38, 114 44, 126 36 
           C 123 48, 134 52, 146 50 
           C 138 60, 148 68, 154 78 
           C 142 80, 144 94, 134 100 
           C 130 96, 124 102, 118 106 
           L 122 136 L 116 138 L 112 110 
           C 106 112, 102 112, 96 110 
           L 92 138 L 86 136 L 90 106 
           C 84 102, 78 96, 74 100 
           C 64 94, 66 80, 54 78 
           C 60 68, 70 60, 62 50 
           C 74 52, 85 48, 82 36 
           C 94 44, 104 38, 100 24 Z"
        fill={`url(#${gradId})`}
      />

      {/* Stipple Halftone Dot Matrix Overlay */}
      <path
        d="M 100 24 
           C 104 38, 114 44, 126 36 
           C 123 48, 134 52, 146 50 
           C 138 60, 148 68, 154 78 
           C 142 80, 144 94, 134 100 
           C 130 96, 124 102, 118 106 
           L 122 136 L 116 138 L 112 110 
           C 106 112, 102 112, 96 110 
           L 92 138 L 86 136 L 90 106 
           C 84 102, 78 96, 74 100 
           C 64 94, 66 80, 54 78 
           C 60 68, 70 60, 62 50 
           C 74 52, 85 48, 82 36 
           C 94 44, 104 38, 100 24 Z"
        fill={`url(#${patId})`}
        opacity="0.9"
      />

      {/* Leaf central stem and veins */}
      <path
        d="M 104 136 Q 104 90 100 32 M 104 88 L 132 62 M 104 94 L 76 66 M 103 66 L 122 46 M 103 70 L 84 50"
        stroke="#fef08a"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.8"
      />
    </svg>
  );
};

// Dithered Metallic Paw Artwork (PulseMesh)
export const PawArtwork = () => {
  const uid = useId().replace(/:/g, "");
  const gradId = `pawGrad-${uid}`;
  const haloId = `pawHalo-${uid}`;
  const patId = `pawMesh-${uid}`;

  return (
    <svg
      viewBox="0 0 200 160"
      className="card-artwork-svg"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id={haloId} cx="50%" cy="54%" r="50%">
          <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.3" />
          <stop offset="60%" stopColor="#475569" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.88" />
          <stop offset="50%" stopColor="#475569" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#1e293b" stopOpacity="0.62" />
        </linearGradient>
        <pattern id={patId} width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.1" fill="#cbd5e1" opacity="0.65" />
          <circle cx="0" cy="0" r="0.6" fill="#64748b" opacity="0.4" />
        </pattern>
      </defs>

      {/* Soft metallic glow halo */}
      <circle cx="101" cy="84" r="58" fill={`url(#${haloId})`} />

      {/* Central Pad */}
      <ellipse cx="100" cy="94" rx="28" ry="22" fill={`url(#${gradId})`} />
      <ellipse cx="100" cy="94" rx="28" ry="22" fill={`url(#${patId})`} />
      <ellipse cx="100" cy="94" rx="28" ry="22" fill="none" stroke="#94a3b8" strokeWidth="1" strokeDasharray="2 3" opacity="0.7" />

      {/* 4 Toe Pads with textured dots */}
      <ellipse cx="68" cy="66" rx="13" ry="17" fill={`url(#${gradId})`} transform="rotate(-25 68 66)" />
      <ellipse cx="68" cy="66" rx="13" ry="17" fill={`url(#${patId})`} transform="rotate(-25 68 66)" />
      <ellipse cx="68" cy="66" rx="13" ry="17" fill="none" stroke="#cbd5e1" strokeWidth="0.8" strokeDasharray="1.5 2.5" transform="rotate(-25 68 66)" opacity="0.7" />

      <ellipse cx="90" cy="52" rx="12" ry="18" fill={`url(#${gradId})`} transform="rotate(-8 90 52)" />
      <ellipse cx="90" cy="52" rx="12" ry="18" fill={`url(#${patId})`} transform="rotate(-8 90 52)" />
      <ellipse cx="90" cy="52" rx="12" ry="18" fill="none" stroke="#cbd5e1" strokeWidth="0.8" strokeDasharray="1.5 2.5" transform="rotate(-8 90 52)" opacity="0.7" />

      <ellipse cx="114" cy="52" rx="12" ry="18" fill={`url(#${gradId})`} transform="rotate(8 114 52)" />
      <ellipse cx="114" cy="52" rx="12" ry="18" fill={`url(#${patId})`} transform="rotate(8 114 52)" />
      <ellipse cx="114" cy="52" rx="12" ry="18" fill="none" stroke="#cbd5e1" strokeWidth="0.8" strokeDasharray="1.5 2.5" transform="rotate(8 114 52)" opacity="0.7" />

      <ellipse cx="136" cy="66" rx="13" ry="17" fill={`url(#${gradId})`} transform="rotate(25 136 66)" />
      <ellipse cx="136" cy="66" rx="13" ry="17" fill={`url(#${patId})`} transform="rotate(25 136 66)" />
      <ellipse cx="136" cy="66" rx="13" ry="17" fill="none" stroke="#cbd5e1" strokeWidth="0.8" strokeDasharray="1.5 2.5" transform="rotate(25 136 66)" opacity="0.7" />
    </svg>
  );
};

// Cyber Shinobi Shuriken Artwork (Kage Engine)
export const ShurikenArtwork = () => {
  const uid = useId().replace(/:/g, "");
  const gradId = `shurikenGrad-${uid}`;
  const haloId = `purpleHalo-${uid}`;

  return (
    <svg
      viewBox="0 0 200 160"
      className="card-artwork-svg"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id={haloId} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#c084fc" stopOpacity="0.44" />
          <stop offset="55%" stopColor="#7e22ce" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#3b0764" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.96" />
          <stop offset="45%" stopColor="#c084fc" stopOpacity="0.88" />
          <stop offset="80%" stopColor="#7e22ce" stopOpacity="0.64" />
          <stop offset="100%" stopColor="#3b0764" stopOpacity="0.24" />
        </linearGradient>
      </defs>

      {/* Soft purple glow halo */}
      <circle cx="100" cy="80" r="62" fill={`url(#${haloId})`} />

      {/* Concentric speed rings */}
      <circle cx="100" cy="80" r="54" fill="none" stroke="#c084fc" strokeWidth="0.9" strokeDasharray="3 4" opacity="0.5" />
      <circle cx="100" cy="80" r="42" fill="none" stroke="#e9d5ff" strokeWidth="0.9" strokeDasharray="2 3" opacity="0.7" />

      {/* 4-bladed aerodynamic shuriken */}
      <path
        d="M 100 32 L 109 71 L 148 80 L 109 89 L 100 128 L 91 89 L 52 80 L 91 71 Z"
        fill={`url(#${gradId})`}
      />

      {/* Blade Bevels */}
      <path
        d="M 100 32 L 100 80 L 148 80 M 100 128 L 100 80 L 52 80"
        stroke="#ffffff"
        strokeWidth="1.2"
        opacity="0.85"
      />

      {/* Center Hole */}
      <circle cx="100" cy="80" r="7" fill="#0d0d11" stroke="#e9d5ff" strokeWidth="1.5" />
      <circle cx="100" cy="80" r="3" fill="#c084fc" />
    </svg>
  );
};

// High-Frequency Lattice Cube Artwork (Apex Ledger)
export const CubeArtwork = () => {
  const uid = useId().replace(/:/g, "");
  const haloId = `emeraldHalo-${uid}`;

  return (
    <svg
      viewBox="0 0 200 160"
      className="card-artwork-svg"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id={haloId} cx="50%" cy="52%" r="50%">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.42" />
          <stop offset="55%" stopColor="#059669" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#064e3b" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Soft emerald glow halo */}
      <circle cx="100" cy="84" r="62" fill={`url(#${haloId})`} />

      {/* Background radar grid */}
      <circle cx="100" cy="80" r="50" fill="none" stroke="#34d399" strokeWidth="0.8" strokeDasharray="2 4" opacity="0.5" />
      <line x1="45" y1="80" x2="155" y2="80" stroke="#34d399" strokeWidth="0.8" strokeDasharray="3 4" opacity="0.4" />
      <line x1="100" y1="25" x2="100" y2="135" stroke="#34d399" strokeWidth="0.8" strokeDasharray="3 4" opacity="0.4" />

      {/* Isometric Cube Faces */}
      <polygon points="100,44 136,64 100,84 64,64" fill="#6ee7b7" opacity="0.88" />
      <polygon points="100,84 136,64 136,106 100,126" fill="#10b981" opacity="0.74" />
      <polygon points="64,64 100,84 100,126 64,106" fill="#047857" opacity="0.84" />

      {/* Inner wireframe and node coordinates */}
      <polyline points="64,64 100,84 136,64" stroke="#ffffff" strokeWidth="1.2" fill="none" opacity="0.85" />
      <line x1="100" y1="84" x2="100" y2="126" stroke="#ffffff" strokeWidth="1.2" opacity="0.85" />

      {/* Vertex dots */}
      <circle cx="100" cy="44" r="3" fill="#ffffff" />
      <circle cx="136" cy="64" r="3" fill="#ffffff" />
      <circle cx="64" cy="64" r="3" fill="#ffffff" />
      <circle cx="100" cy="84" r="3.5" fill="#a7f3d0" />
      <circle cx="136" cy="106" r="3" fill="#34d399" />
      <circle cx="64" cy="106" r="3" fill="#34d399" />
      <circle cx="100" cy="126" r="3" fill="#34d399" />
    </svg>
  );
};

export const ProjectArtworkIcon = ({ type }) => {
  switch (type) {
    case "leaf":
      return <LeafArtwork />;
    case "paw":
      return <PawArtwork />;
    case "shuriken":
      return <ShurikenArtwork />;
    case "cube":
      return <CubeArtwork />;
    case "orb":
    default:
      return <OrbArtwork />;
  }
};
