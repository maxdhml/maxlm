import React, { useEffect, useRef, useState } from "react";
import "../styles/About.css";

const RAW_BIO_PARAGRAPHS = [
  [
    { text: "I'm" },
    { text: "Maxime", highlight: true },
    { text: "Duhamel", highlight: true, trailing: "." },
  ],
  [
    { text: "I'm" },
    { text: "French," },
    { text: "and" },
    { text: "I" },
    { text: "love" },
    { text: "tech", highlight: true, trailing: "," },
    { text: "finance", highlight: true, trailing: "," },
    { text: "robotics", highlight: true, trailing: "," },
    { text: "and" },
    { text: "building", highlight: true },
    { text: "things", highlight: true, trailing: "." },
  ],
  [
    { text: "I" },
    { text: "document" },
    { text: "all" },
    { text: "projects" },
    { text: "here" },
    { text: "with" },
    { text: "my" },
    { text: "reflection." },
  ],
];

const BIO_PARAGRAPHS = (() => {
  let index = 0;
  return RAW_BIO_PARAGRAPHS.map((tokens) =>
    tokens.map((token) => ({
      ...token,
      delayMs: index++ * 18,
    }))
  );
})();

const About = () => {
  const sectionRef = useRef(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isSettled, setIsSettled] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Release temporary GPU layer hints once the reveal animation completes
  useEffect(() => {
    if (!isVisible) return;
    const timer = setTimeout(() => setIsSettled(true), 950);
    return () => clearTimeout(timer);
  }, [isVisible]);

  return (
    <section
      id="about"
      ref={sectionRef}
      className={`${isVisible ? "is-visible" : ""} ${isSettled ? "is-settled" : ""}`.trim()}
    >
      <div className="section-header">
        <span className="section-title">
          <span className="title-slash">/</span> me
        </span>
      </div>

      <div className="about-content">
        <div className="about-description">
          {BIO_PARAGRAPHS.map((tokens, pIdx) => (
            <p key={pIdx} className="animated-text">
              {tokens.map((token, tIdx) => (
                <React.Fragment key={`${pIdx}-${tIdx}`}>
                  <span
                    className="word"
                    style={{ transitionDelay: `${token.delayMs}ms` }}
                  >
                    {token.highlight ? (
                      <strong className="about-highlight">{token.text}</strong>
                    ) : (
                      token.text
                    )}
                    {token.trailing || ""}
                  </span>
                  {tIdx < tokens.length - 1 ? " " : null}
                </React.Fragment>
              ))}
            </p>
          ))}
        </div>

        <div className="about-photo-wrap">
          <img
            src="./assets/profil_me.png"
            alt="Maxime Duhamel"
            className="about-photo"
            loading="eager"
            decoding="async"
          />
        </div>
      </div>
    </section>
  );
};

export default About;
