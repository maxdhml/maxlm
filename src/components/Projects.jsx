import React, { useState, useEffect, useRef, useMemo } from "react";
import { Link } from "react-router-dom";
import { Glass } from "glisse";
import "../styles/Projects.css";
import FadeInSection from "./FadeInSection";
import { ProjectArtworkIcon } from "./ProjectArtwork";
import {
  ARTICLES_EVENT,
  getArticleIndexLabel,
  loadArticles,
} from "../data/articles";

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

const ProjectCard = React.memo(({ project, indexLabel }) => {
  const year = project.date ? String(project.date).slice(0, 4) : "";

  return (
    <Link
      to={`/project/${project.id}`}
      className="project-card-link"
      style={{ "--accent-color": project.accent || "#38bdf8" }}
    >
      <Glass
        interactive
        data-glisse-refraction="off"
        className="metal-project-card"
      >
        <div className="card-dot-grid" aria-hidden="true" />
        <div className="card-ambient-glow" aria-hidden="true" />

        {/* Minimal top index & circular read cue */}
        <div className="card-top-meta">
          <span className="card-index">
            <span className="card-index-dot" aria-hidden="true" />
            {indexLabel}
          </span>
          <span className="card-external-arrow" aria-hidden="true">↗</span>
        </div>

        {/* Artwork */}
        <div className="card-artwork-container">
          <ProjectArtworkIcon type={project.artwork} />
        </div>

        {/* Minimal Bottom Info */}
        <div className="card-bottom-info">
          <h3 className="card-project-title">{project.title}</h3>
          <div className="card-bottom-meta">
            <span className="card-project-subtitle">{project.subtitle}</span>
            {year ? <span className="card-project-year">{year}</span> : null}
          </div>
        </div>
      </Glass>
    </Link>
  );
});

const Projects = () => {
  const sectionRef = useRef(null);
  const [articles, setArticles] = useState(() => loadArticles());
  const [inView, setInView] = useState(false);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.matchMedia("(max-width: 768px)").matches : false
  );

  const [activeMobileIndex, setActiveMobileIndex] = useState(0);
  const mobileTrackRef = useRef(null);
  const touchActiveRef = useRef(false);

  // Live-sync projects in local editor mode only
  useEffect(() => {
    if (!__LOCAL_EDITOR__) return;
    const sync = () => setArticles(loadArticles());
    window.addEventListener(ARTICLES_EVENT, sync);
    return () => {
      window.removeEventListener(ARTICLES_EVENT, sync);
    };
  }, []);

  const marqueeCards = useMemo(() => {
    const indexed = articles.map((item, idx) => ({
      project: item,
      indexLabel: getArticleIndexLabel(idx),
    }));
    return [...indexed, ...indexed, ...indexed];
  }, [articles]);

  // Mount only the active layout (desktop marquee OR mobile slider) to avoid hidden Glass/SVG work
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const onChange = (e) => setIsMobile(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Pause marquee animation when #projects is offscreen
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: "160px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isMobile || !inView || articles.length <= 1) return;
    const track = mobileTrackRef.current;
    if (!track) return;

    const timer = setInterval(() => {
      if (touchActiveRef.current) return;

      const nextIndex = (activeMobileIndex + 1) % articles.length;
      scrollToMobileCard(track, nextIndex);
      setActiveMobileIndex(nextIndex);
    }, 4500);

    return () => clearInterval(timer);
  }, [activeMobileIndex, isMobile, inView, articles.length]);

  const handleMobileScroll = (e) => {
    const track = e.target;
    const cardEl = track.children[0];
    if (!cardEl) return;
    const cardWidth = cardEl.offsetWidth + 16;
    const index = Math.round(track.scrollLeft / cardWidth);
    if (index >= 0 && index < articles.length && index !== activeMobileIndex) {
      setActiveMobileIndex(index);
    }
  };

  const goToCard = (index) => {
    const track = mobileTrackRef.current;
    if (!track) return;
    scrollToMobileCard(track, index);
    setActiveMobileIndex(index);
  };

  return (
    <section id="projects" ref={sectionRef} className={inView ? "is-in-view" : ""}>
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

      {/* Desktop: Continuous Infinite Marquee (pauses automatically when offscreen) */}
      {!isMobile ? (
        <div className="cards-marquee-desktop">
          <div className="cards-marquee-wrapper">
            <div className="cards-marquee-mask">
              <div className="cards-marquee-track">
                {marqueeCards.map(({ project, indexLabel }, index) => (
                  <ProjectCard
                    key={`desktop-${project.id}-${index}`}
                    project={project}
                    indexLabel={indexLabel}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Mobile: 1 Card Centered with Snap Scroll & Dots */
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
            {articles.map((project, idx) => (
              <div
                key={`mobile-${project.id}`}
                className={`cards-mobile-snap-item ${idx === activeMobileIndex ? "is-active" : ""}`}
              >
                <ProjectCard
                  project={project}
                  indexLabel={getArticleIndexLabel(idx)}
                />
              </div>
            ))}
          </div>

          <div className="cards-mobile-dots" aria-label="Pagination projets">
            {articles.map((p, idx) => (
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
