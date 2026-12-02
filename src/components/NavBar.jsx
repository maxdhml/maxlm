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

  const scrollToSection = useCallback((sectionId) => {
    setActiveSection(sectionId);
    scrollLockUntilRef.current = Date.now() + 750;
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  useEffect(() => {
    const updateOnScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 40);

      if (Date.now() < scrollLockUntilRef.current) return;

      const viewportMid = y + window.innerHeight * 0.48;
      const nearBottom =
        window.innerHeight + y >= document.documentElement.scrollHeight - 80;

      if (nearBottom) {
        setActiveSection("projects");
        return;
      }

      let current = "intro";
      for (const item of NAV_ITEMS) {
        const el = document.getElementById(item.value);
        if (el && el.offsetTop <= viewportMid) {
          current = item.value;
        }
      }
      setActiveSection(current);
    };

    updateOnScroll();
    window.addEventListener("scroll", updateOnScroll, { passive: true });
    return () => window.removeEventListener("scroll", updateOnScroll);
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
