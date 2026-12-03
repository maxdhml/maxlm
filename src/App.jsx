import React, { Suspense, useEffect } from "react";
import Intro from "./components/Intro";
import About from "./components/About";
import Projects from "./components/Projects";
import Credits from "./components/Credits";
import NavBar from "./components/NavBar";
import ArticlePage from "./components/ArticlePage";
import { Routes, Route, useLocation } from "react-router-dom";
import "./App.css";
import "./styles/Global.css";

// Tree-shaken completely out of production and standard dev builds
const ArticleEditor = __LOCAL_EDITOR__
  ? React.lazy(() => import("./components/ArticleEditor"))
  : null;

const HomePage = () => (
  <>
    <Intro />
    <About />
    <Projects />
    <Credits />
  </>
);

function App() {
  const { pathname } = useLocation();
  const isSubpage =
    pathname.startsWith("/project/") ||
    (__LOCAL_EDITOR__ && pathname.startsWith("/editor"));

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="App">
      {!isSubpage ? <NavBar /> : null}
      <div id="content">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/project/:slug" element={<ArticlePage />} />
          {__LOCAL_EDITOR__ && ArticleEditor ? (
            <>
              <Route
                path="/editor"
                element={
                  <Suspense fallback={null}>
                    <ArticleEditor />
                  </Suspense>
                }
              />
              <Route
                path="/editor/:slug"
                element={
                  <Suspense fallback={null}>
                    <ArticleEditor />
                  </Suspense>
                }
              />
            </>
          ) : null}
          <Route path="*" element={<HomePage />} />
        </Routes>
      </div>
    </div>
  );
}

export default App;
