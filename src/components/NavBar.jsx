import React, { useState, useEffect, useRef, useCallback } from "react";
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
  const scrolledRef = useRef(false);
  const activeRef = useRef("intro");

  const scrollToSection = useCallback((sectionId) => {
    activeRef.current = sectionId;
    setActiveSection(sectionId);
    scrollLockUntilRef.current = Date.now() + 750;
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  useEffect(() => {
    // Cache layout metrics off the scroll hot-path so scrolling triggers zero reflows
    const layout = {
      offsets: NAV_ITEMS.map((item) => ({ id: item.value, top: 0 })),
      maxScroll: 0,
      vh: window.innerHeight,
    };

    const measure = () => {
      layout.vh = window.innerHeight;
      layout.maxScroll = document.documentElement.scrollHeight - layout.vh;
      layout.offsets = NAV_ITEMS.map((item) => {
        const el = document.getElementById(item.value);
        return { id: item.value, top: el ? el.offsetTop : 0 };
      });
    };

    let rafId = 0;

    const evaluate = () => {
      rafId = 0;
      const y = window.scrollY;
      const nextScrolled = y > 40;
      if (nextScrolled !== scrolledRef.current) {
        scrolledRef.current = nextScrolled;
        setScrolled(nextScrolled);
      }

      if (Date.now() < scrollLockUntilRef.current) return;

      let nextActive = "intro";
      if (layout.maxScroll > 0 && y >= layout.maxScroll - 80) {
        nextActive = "projects";
      } else {
        const viewportMid = y + layout.vh * 0.48;
        for (const item of layout.offsets) {
          if (item.top <= viewportMid) {
            nextActive = item.id;
          }
        }
      }

      if (nextActive !== activeRef.current) {
        activeRef.current = nextActive;
        setActiveSection(nextActive);
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(evaluate);
      }
    };

    measure();
    evaluate();

    const ro = new ResizeObserver(measure);
    ro.observe(document.body);
    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const socialToolbarItems = [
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
  ];

  const mobileMenuItems = [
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
  ];

  return (
    <header className="site-nav-wrap" data-glisse-refraction="off">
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
