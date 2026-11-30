import React from "react";
import "../styles/Credits.css";
import FadeInSection from "./FadeInSection";

const Credits = () => {
  return (
    <FadeInSection>
      <footer id="credits">
        <div className="credits-divider" aria-hidden="true" />
        <div className="ending-credits">
          <div className="credits-main">
            Built and designed by <span className="credits-name">Maxime Duhamel</span>.
          </div>
          <div className="credits-sub">Feel free to copy ;)</div>
        </div>
      </footer>
    </FadeInSection>
  );
};

export default Credits;
