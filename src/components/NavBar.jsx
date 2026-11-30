import React, { useState, useEffect, useRef } from "react";
import EmailRoundedIcon from "@mui/icons-material/EmailRounded";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import GitHubIcon from "@mui/icons-material/GitHub";
import "../styles/NavBar.css";

const NAV_ITEMS = [
  { id: "intro", label: "home" },
  { id: "about", label: "me" },
  { id: "projects", label: "projects" },
];

const NavBar = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState("intro");
  const navRef = useRef(null);

  useEffect(() => {
    const updateOnScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 40);

      const viewportMid = y + window.innerHeight * 0.48;
      const nearBottom =
        window.innerHeight + y >= document.documentElement.scrollHeight - 80;

      if (nearBottom) {
        setActiveSection("projects");
        return;
      }

      let current = "intro";
      for (const item of NAV_ITEMS) {
        const el = document.getElementById(item.id);
        if (el && el.offsetTop <= viewportMid) {
          current = item.id;
        }
      }
      setActiveSection(current);
    };

    updateOnScroll();
    window.addEventListener("scroll", updateOnScroll, { passive: true });
    return () => window.removeEventListener("scroll", updateOnScroll);
  }, []);

  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  return (
    <header className="site-nav-wrap" ref={navRef}>
      {/* Desktop compact floating capsule */}
      <nav
        className={`site-nav-pill ${scrolled ? "is-scrolled" : ""}`}
        aria-label="Primary navigation"
      >
        <div className="site-nav-links">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={`site-nav-link ${activeSection === item.id ? "is-active" : ""}`}
            >
              {item.label}
            </a>
          ))}
        </div>

        <span className="site-nav-divider" aria-hidden="true" />

        <div className="site-nav-socials">
          <a
            href="mailto:max.dhml@gmail.com"
            className="site-nav-icon"
            aria-label="Email"
          >
            <EmailRoundedIcon style={{ fontSize: 17 }} />
          </a>
          <a
            href="https://github.com/maxdhml"
            target="_blank"
            rel="noopener noreferrer"
            className="site-nav-icon"
            aria-label="GitHub"
          >
            <GitHubIcon style={{ fontSize: 16 }} />
          </a>
          <a
            href="https://www.linkedin.com/in/maxime-duhamel-98512b386/"
            target="_blank"
            rel="noopener noreferrer"
            className="site-nav-icon"
            aria-label="LinkedIn"
          >
            <LinkedInIcon style={{ fontSize: 18 }} />
          </a>
        </div>
      </nav>

      {/* Mobile minimal floating trigger & dropdown (no empty full-width bar) */}
      <div className="site-nav-mobile">
        <button
          type="button"
          className={`mobile-menu-trigger ${menuOpen ? "is-open" : ""} ${scrolled ? "is-scrolled" : ""}`}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <span className="trigger-line" />
          <span className="trigger-line" />
        </button>

        <nav
          id="mobile-nav-drawer"
          className={`mobile-nav-drawer ${menuOpen ? "is-open" : ""}`}
          aria-label="Mobile navigation"
          aria-hidden={!menuOpen}
        >
          <div className="mobile-nav-links">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                tabIndex={menuOpen ? 0 : -1}
                className={`mobile-nav-link ${activeSection === item.id ? "is-active" : ""}`}
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </a>
            ))}
          </div>
          <div className="mobile-nav-socials">
            <a
              href="mailto:max.dhml@gmail.com"
              className="site-nav-icon"
              aria-label="Email"
              tabIndex={menuOpen ? 0 : -1}
              onClick={() => setMenuOpen(false)}
            >
              <EmailRoundedIcon style={{ fontSize: 18 }} />
            </a>
            <a
              href="https://github.com/maxdhml"
              target="_blank"
              rel="noopener noreferrer"
              className="site-nav-icon"
              aria-label="GitHub"
              tabIndex={menuOpen ? 0 : -1}
              onClick={() => setMenuOpen(false)}
            >
              <GitHubIcon style={{ fontSize: 17 }} />
            </a>
            <a
              href="https://www.linkedin.com/in/maxime-duhamel-98512b386/"
              target="_blank"
              rel="noopener noreferrer"
              className="site-nav-icon"
              aria-label="LinkedIn"
              tabIndex={menuOpen ? 0 : -1}
              onClick={() => setMenuOpen(false)}
            >
              <LinkedInIcon style={{ fontSize: 19 }} />
            </a>
          </div>
        </nav>
      </div>
    </header>
  );
};

export default NavBar;
