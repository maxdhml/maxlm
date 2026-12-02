import React, { useEffect, useRef } from "react";
import { OceanEngine, type SharkSpec } from "./ascii-sharks";
import "../styles/AsciiSharks.css";

interface AsciiSharksProps {
  sharks?: SharkSpec[];
}

const AsciiSharks: React.FC<AsciiSharksProps> = ({ sharks }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const defaultSpecs: SharkSpec[] = [
      { kind: "hammerhead", size: 1.05 },
      { kind: "classic", size: 0.9 },
      { kind: "thresher", size: 0.85 },
      { kind: "mako", size: 0.75 },
    ];

    const engine = new OceanEngine(canvas, sharks || defaultSpecs);
    return () => {
      engine.destroy();
    };
  }, [sharks]);

  return (
    <div className="ascii-sharks-container" aria-hidden="true">
      <canvas ref={canvasRef} className="ascii-sharks-canvas" data-glisse-backdrop />
    </div>
  );
};

export default AsciiSharks;
