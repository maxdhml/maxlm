import React from "react";
import "../styles/Intro.css";
import AsciiSharks from "./AsciiSharks";

const Intro = () => {
  return (
    <div id="intro">
      <AsciiSharks />
      <div className="intro-stage">
        <div className="intro-title-under-blade">
          <span className="intro-seg intro-seg-1">hi,&nbsp;</span>
          <span className="intro-seg intro-seg-2">
            <span className="intro-name">maxlm</span>
          </span>
          <span className="intro-seg intro-seg-3">&nbsp;here.</span>
          <span className="intro-cursor" aria-hidden="true">|</span>
        </div>
      </div>
    </div>
  );
};

export default Intro;
