import React, { useState, useEffect, useRef, useMemo } from "react";
import { Glass } from "glisse";
import "../styles/Projects.css";
import FadeInSection from "./FadeInSection";
import {
  OrbArtwork,
  LeafArtwork,
  PawArtwork,
  ShurikenArtwork,
  CubeArtwork,
} from "./ProjectArtwork";

const projectCards = [
  {
    id: "orbkit",
    index: "01",
    title: "Orbkit",
    subtitle: "orbkit.zzzzshawn.cloud",
    link: "https://github.com/maxdhml",
    artwork: <OrbArtwork />,
    accent: "#38bdf8",
  },
  {
    id: "auorum",
    index: "02",
    title: "Auorum",
    subtitle: "auorum.com",
    link: "https://github.com/maxdhml",
    artwork: <LeafArtwork />,
    accent: "#fbbf24",
  },
  {
    id: "pulsemesh",
    index: "03",
    title: "PulseMesh",
    subtitle: "mesh.pulse.io",
    link: "https://github.com/maxdhml",
    artwork: <PawArtwork />,
    accent: "#94a3b8",
  },
  {
    id: "kage",
    index: "04",
    title: "Kage Engine",
    subtitle: "kage.sh",
    link: "https://github.com/maxdhml",
    artwork: <ShurikenArtwork />,
    accent: "#c084fc",
  },
  {
    id: "apex",
    index: "05",
    title: "Apex Ledger",
    subtitle: "apexledger.io",
    link: "https://github.com/maxdhml",
    artwork: <CubeArtwork />,
    accent: "#34d399",
  },
];

const scrollToMobileCard = (track, index) => {
  const card = track?.children[index];
  if (!track || !card) return;

  const trackRect = track.getBoundingClientRect();
  const cardRect = card.getBoundingClientRect();
  const centeredLeft =
    track.scrollLeft +
    cardRect.left -
    trackRect.left -
    (track.clientWidth - cardRect.width) / 2;

  track.scrollTo({ left: centeredLeft, behavior: "smooth" });
};

const useIsMobile = () => {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 768px)").matches : false
  );

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const onChange = (e) => setIsMobile(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return isMobile;
};

const ProjectCard = React.memo(({ project }) => {
  return (
    <a
      href={project.link}
      target="_blank"
      rel="noopener noreferrer"
      className="project-card-link"
      style={{ "--accent-color": project.accent }}
    >
      {/* Keep Glisse's optical rim lighting & tactile spring physics without costly moving SVG backdrop-filter passes */}
      <Glass
        interactive
        data-glisse-refraction="off"
        className="metal-project-card"
      >
        <div className="card-ambient-glow" aria-hidden="true" />

        <div className="card-top-meta">
          <span className="card-index">{project.index}</span>
          <span className="card-external-arrow" aria-hidden="true">↗</span>
        </div>

        <div className="card-artwork-container">
          {project.artwork}
        </div>

        <div className="card-bottom-info">
          <h3 className="card-project-title">{project.title}</h3>
          <span className="card-project-subtitle">{project.subtitle}</span>
        </div>
      </Glass>
    </a>
  );
});

const Projects = () => {
  const isMobile = useIsMobile();
  const sectionRef = useRef(null);
  const [inView, setInView] = useState(false);

  // Pause desktop marquee when off-screen so hero stays 100% GPU-free
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0, rootMargin: "120px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const marqueeCards = useMemo(
    () => [...projectCards, ...projectCards, ...projectCards],
    []
  );

  const [activeMobileIndex, setActiveMobileIndex] = useState(0);
  const mobileTrackRef = useRef(null);
  const touchActiveRef = useRef(false);
  const scrollRafRef = useRef(0);

  useEffect(() => {
    if (!isMobile || !inView) return;
    const track = mobileTrackRef.current;
    if (!track) return;

    const timer = setInterval(() => {
      if (touchActiveRef.current) return;
      const nextIndex = (activeMobileIndex + 1) % projectCards.length;
      scrollToMobileCard(track, nextIndex);
      setActiveMobileIndex(nextIndex);
    }, 4500);

    return () => clearInterval(timer);
  }, [activeMobileIndex, isMobile, inView]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current) cancelAnimationFrame(scrollRafRef.current);
    };
  }, []);

  const handleMobileScroll = (e) => {
    const track = e.currentTarget;
    if (scrollRafRef.current) return;
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = 0;
      const cardEl = track.children[0];
      if (!cardEl) return;
      const cardWidth = cardEl.offsetWidth + 16;
      const index = Math.round(track.scrollLeft / cardWidth);
      if (index >= 0 && index < projectCards.length) {
        setActiveMobileIndex((prev) => (prev === index ? prev : index));
      }
    });
  };

  const goToCard = (index) => {
    const track = mobileTrackRef.current;
    if (!track) return;
    scrollToMobileCard(track, index);
    setActiveMobileIndex(index);
  };

  return (
    <section id="projects" ref={sectionRef}>
      <div className="projects-ambient-backdrop" aria-hidden="true" />

      <div className="projects-inner">
        <FadeInSection>
          <div className="section-header">
            <span className="section-title">
              <span className="title-slash">/</span> projects
            </span>
          </div>
        </FadeInSection>
      </div>

      {!isMobile ? (
        <div className="cards-marquee-desktop">
          <div className="cards-marquee-wrapper">
            <div className="cards-marquee-mask">
              <div
                className={`cards-marquee-track ${inView ? "" : "is-paused"}`}
              >
                {marqueeCards.map((project, index) => (
                  <ProjectCard
                    key={`desktop-${project.id}-${index}`}
                    project={project}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="cards-slider-mobile">
          <div
            className="cards-mobile-track"
            ref={mobileTrackRef}
            onScroll={handleMobileScroll}
            onTouchStart={() => {
              touchActiveRef.current = true;
            }}
            onTouchEnd={() => {
              setTimeout(() => {
                touchActiveRef.current = false;
              }, 2200);
            }}
          >
            {projectCards.map((project, idx) => (
              <div
                key={`mobile-${project.id}`}
                className={`cards-mobile-snap-item ${idx === activeMobileIndex ? "is-active" : ""}`}
              >
                <ProjectCard project={project} />
              </div>
            ))}
          </div>

          <div className="cards-mobile-dots" aria-label="Pagination projets">
            {projectCards.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                className={`cards-mobile-dot ${idx === activeMobileIndex ? "active" : ""}`}
                onClick={() => goToCard(idx)}
                aria-label={`Aller au projet ${p.title}`}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export default Projects;
