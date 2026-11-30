import React from "react";
import "../styles/Intro.css";
import { TypeAnimation } from "react-type-animation";
import AsciiSharks from "./AsciiSharks";

const Intro = () => {
  return (
    <div id="intro">
      <AsciiSharks />
      <div className="intro-stage">
        <div className="intro-title-under-blade">
          <span>hi,&nbsp;</span>
          <span className="intro-name">
            <TypeAnimation
              sequence={["maxlm"]}
              wrapper="span"
              cursor={false}
              repeat={0}
            />
          </span>
          <span>&nbsp;here.</span>
          <span className="intro-cursor">|</span>
        </div>
      </div>
    </div>
  );
};

export default Intro;
