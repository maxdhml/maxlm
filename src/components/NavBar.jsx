import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { TabBar, Toolbar, Menu } from "glisse";
import EmailRoundedIcon from "@mui/icons-material/EmailRounded";
import LinkedInIcon from "@mui/icons-material/LinkedIn";
import GitHubIcon from "@mui/icons-material/GitHub";
import "../styles/NavBar.css";

const NAV_ITEMS = [
  { value: "intro", label: "home" },
  { value: "about", label: "me" },
  { value: "projects", label: "projects" },
];

const MenuBarsIcon = () => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 18 18"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M3 6.25H15M3 11.75H15"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
);

const NavBar = () => {
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState("intro");
  const scrollLockUntilRef = useRef(0);
  const sectionOffsetsRef = useRef([]);
  const docHeightRef = useRef(0);

  const scrollToSection = useCallback((sectionId) => {
    setActiveSection(sectionId);
    scrollLockUntilRef.current = Date.now() + 750;
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  useEffect(() => {
    let rafId = 0;

    // Cache layout offsets so scroll events never force synchronous reflows
    const measureLayout = () => {
      sectionOffsetsRef.current = NAV_ITEMS.map((item) => {
        const el = document.getElementById(item.value);
        return { id: item.value, top: el ? el.offsetTop : 0 };
      });
      docHeightRef.current = document.documentElement.scrollHeight;
    };

    const syncFromScroll = () => {
      rafId = 0;
      const y = window.scrollY;
      const nextScrolled = y > 40;
      setScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));

      if (Date.now() < scrollLockUntilRef.current) return;

      const vh = window.innerHeight;
      if (vh + y >= docHeightRef.current - 80) {
        setActiveSection((prev) => (prev === "projects" ? prev : "projects"));
        return;
      }

      const viewportMid = y + vh * 0.48;
      let current = "intro";
      const offsets = sectionOffsetsRef.current;
      for (let i = 0; i < offsets.length; i++) {
        if (offsets[i].top <= viewportMid) {
          current = offsets[i].id;
        }
      }
      setActiveSection((prev) => (prev === current ? prev : current));
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(syncFromScroll);
      }
    };

    measureLayout();
    syncFromScroll();

    const resizeObserver = new ResizeObserver(measureLayout);
    resizeObserver.observe(document.documentElement);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measureLayout, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measureLayout);
    };
  }, []);

  const socialToolbarItems = useMemo(
    () => [
      {
        label: "Email",
        icon: <EmailRoundedIcon style={{ fontSize: 17 }} />,
        href: "mailto:max.dhml@gmail.com",
      },
      {
        label: "GitHub",
        icon: <GitHubIcon style={{ fontSize: 16 }} />,
        href: "https://github.com/maxdhml",
        target: "_blank",
      },
      {
        label: "LinkedIn",
        icon: <LinkedInIcon style={{ fontSize: 18 }} />,
        href: "https://www.linkedin.com/in/maxime-duhamel-98512b386/",
        target: "_blank",
      },
    ],
    []
  );

  const mobileMenuItems = useMemo(
    () => [
      ...NAV_ITEMS.map((item) => ({
        label: item.label,
        onSelect: () => scrollToSection(item.value),
      })),
      "separator",
      {
        label: "Email",
        icon: <EmailRoundedIcon style={{ fontSize: 16 }} />,
        onSelect: () => {
          window.location.href = "mailto:max.dhml@gmail.com";
        },
      },
      {
        label: "GitHub",
        icon: <GitHubIcon style={{ fontSize: 15 }} />,
        onSelect: () => {
          window.open("https://github.com/maxdhml", "_blank", "noopener,noreferrer");
        },
      },
      {
        label: "LinkedIn",
        icon: <LinkedInIcon style={{ fontSize: 16 }} />,
        onSelect: () => {
          window.open(
            "https://www.linkedin.com/in/maxime-duhamel-98512b386/",
            "_blank",
            "noopener,noreferrer"
          );
        },
      },
    ],
    [scrollToSection]
  );

  return (
    <header className="site-nav-wrap">
      {/* Desktop: Glisse Liquid Glass TabBar + Social Toolbar */}
      <div className={`site-nav-desktop ${scrolled ? "is-scrolled" : ""}`}>
        <Toolbar
          className="site-nav-toolbar"
          aria-label="Primary navigation"
          items={[
            <TabBar
              key="nav-tabs"
              className="site-nav-tabbar"
              items={NAV_ITEMS}
              value={activeSection}
              onValueChange={scrollToSection}
              aria-label="Sections"
            />,
            socialToolbarItems,
          ]}
        />
      </div>

      {/* Mobile: Glisse morphing Liquid Glass Menu */}
      <div className={`site-nav-mobile ${scrolled ? "is-scrolled" : ""}`}>
        <Menu
          className="site-nav-mobile-menu"
          aria-label="Navigation menu"
          align="end"
          icon={<MenuBarsIcon />}
          items={mobileMenuItems}
        />
      </div>
    </header>
  );
};

export default NavBar;
