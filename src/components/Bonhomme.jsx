import React, { useState } from "react";
import "../styles/Bonhomme.css";

const GREETINGS = ["Hi! 👋", "Welcome! 🚀", "Maxlm here! ✨", "Enjoy your visit! ⚡"];

const Bonhomme = () => {
  const [greetingIndex, setGreetingIndex] = useState(0);
  const [isJumping, setIsJumping] = useState(false);
  const [showBubble, setShowBubble] = useState(false);
  const [particles, setParticles] = useState([]);

  const handleClick = (e) => {
    // Cycle greeting
    setGreetingIndex((prev) => (prev + 1) % GREETINGS.length);
    setShowBubble(true);

    // Trigger jump spin animation
    if (!isJumping) {
      setIsJumping(true);
      setTimeout(() => setIsJumping(false), 600);
    }

    // Add click burst particles
    const newParticles = Array.from({ length: 5 }).map((_, i) => ({
      id: Date.now() + i,
      x: (Math.random() - 0.5) * 60,
      y: -30 - Math.random() * 30,
      size: 12 + Math.random() * 8,
      icon: ["✨", "⭐", "👋", "🔥", "💡"][Math.floor(Math.random() * 5)],
    }));
    setParticles((prev) => [...prev.slice(-10), ...newParticles]);

    // Clean up particles after animation
    setTimeout(() => {
      setParticles((prev) => prev.filter((p) => !newParticles.includes(p)));
    }, 900);
  };

  return (
    <div
      className={`bonhomme-wrapper ${isJumping ? "jumping" : ""}`}
      onClick={handleClick}
      onMouseEnter={() => setShowBubble(true)}
      onMouseLeave={() => setShowBubble(false)}
      title="Cliquez-moi !"
      role="button"
      tabIndex={0}
    >
      {/* Speech bubble */}
      <div className={`bonhomme-bubble ${showBubble ? "visible" : ""}`}>
        {GREETINGS[greetingIndex]}
        <div className="bonhomme-bubble-arrow" />
      </div>

      {/* Burst particles */}
      {particles.map((p) => (
        <span
          key={p.id}
          className="bonhomme-particle"
          style={{
            "--dx": `${p.x}px`,
            "--dy": `${p.y}px`,
            fontSize: `${p.size}px`,
          }}
        >
          {p.icon}
        </span>
      ))}

      {/* Animated SVG Stick Figure */}
      <svg
        className="bonhomme-svg"
        viewBox="270 70 140 240"
        role="img"
        aria-label="Bonhomme animé qui salue"
      >
        <title>Bonhomme en traits qui salue</title>

        <g className="bonhomme-whole-body">
          {/* Main body paths & Head */}
          <g className="bonhomme-stroke-group">
            {/* Head circle */}
            <circle cx="340" cy="114" r="24" className="bonhomme-head" />

            {/* Torso */}
            <path d="M340,138 L340,210" className="bonhomme-torso" />

            {/* Left resting arm */}
            <path d="M340,156 Q310,189 301,234" className="bonhomme-left-arm" />

            {/* Left leg */}
            <path d="M340,210 L319,300" className="bonhomme-left-leg" />

            {/* Right leg */}
            <path d="M340,210 L361,300" className="bonhomme-right-leg" />

            {/* Right waving arm */}
            <path
              d="M340,156 Q376,132 388,99"
              className="bonhomme-waving-arm"
            />
          </g>

          {/* Glasses / Eyes */}
          <g className="bonhomme-glasses-group">
            <circle cx="328" cy="111" r="8" className="bonhomme-eye" />
            <circle cx="352" cy="111" r="8" className="bonhomme-eye" />
            <path d="M336,111 L344,111" className="bonhomme-glasses-bridge" />
          </g>
        </g>
      </svg>
    </div>
  );
};

export default Bonhomme;
