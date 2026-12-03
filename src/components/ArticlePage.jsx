import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { Button, Glass } from "glisse";
import {
  ARTICLES_EVENT,
  estimateReadTime,
  getArticleIndexLabel,
  loadArticles,
} from "../data/articles";
import { ProjectArtworkIcon } from "./ProjectArtwork";
import ArticleBody from "./ArticleBody";
import Credits from "./Credits";
import "../styles/ArticlePage.css";

const ArticlePage = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [articles, setArticles] = useState(() => loadArticles());

  useEffect(() => {
    if (!__LOCAL_EDITOR__) return;
    const sync = () => setArticles(loadArticles());
    window.addEventListener(ARTICLES_EVENT, sync);
    return () => {
      window.removeEventListener(ARTICLES_EVENT, sync);
    };
  }, []);

  const currentIndex = articles.findIndex((a) => a.id === slug);
  const article = currentIndex >= 0 ? articles[currentIndex] : articles[0];
  const resolvedIndex = currentIndex >= 0 ? currentIndex : 0;

  const prevArticle = resolvedIndex > 0 ? articles[resolvedIndex - 1] : null;
  const nextArticle =
    resolvedIndex < articles.length - 1 ? articles[resolvedIndex + 1] : null;

  const goBackToProjects = () => {
    navigate("/");
    setTimeout(() => {
      document.getElementById("projects")?.scrollIntoView({ behavior: "smooth" });
    }, 60);
  };

  if (!article) return null;

  const readMinutes = estimateReadTime(article.blocks);

  return (
    <div
      className="article-page"
      style={{ "--article-accent": article.accent || "#38bdf8" }}
    >
      {/* Floating Glisse Liquid Glass action bar */}
      <header className="article-topbar-wrap">
        <div className="article-topbar-inner">
          <Button
            size="md"
            className="article-top-btn"
            onClick={goBackToProjects}
          >
            ← Retour
          </Button>

          {__LOCAL_EDITOR__ ? (
            <div className="article-topbar-actions">
              <Button
                size="md"
                className="article-top-btn"
                onClick={() => navigate(`/editor/${article.id}`)}
              >
                Éditer
              </Button>
              <Button
                size="md"
                variant="filled"
                tint="#38bdf8"
                className="article-top-btn-primary"
                onClick={() => navigate("/editor")}
              >
                + Nouvel article
              </Button>
            </div>
          ) : null}
        </div>
      </header>

      <main className="article-container">
        {/* Editorial Header */}
        <div className="article-header">
          <div className="article-eyebrow">
            <span className="article-index">
              {getArticleIndexLabel(resolvedIndex)}
            </span>
            <span className="article-dot" aria-hidden="true">·</span>
            <span>{article.date || "2026"}</span>
            <span className="article-dot" aria-hidden="true">·</span>
            <span>{readMinutes} min de lecture</span>
          </div>

          <h1 className="article-title">{article.title}</h1>

          {article.summary ? (
            <p className="article-summary">{article.summary}</p>
          ) : null}

          {/* Project identity showcase strip */}
          <Glass
            data-glisse-refraction="off"
            className="article-hero-card"
          >
            <div className="article-hero-glow" aria-hidden="true" />
            <div className="article-hero-artwork">
              <ProjectArtworkIcon type={article.artwork} />
            </div>
            <div className="article-hero-meta">
              <span className="article-hero-label">PROJET</span>
              <span className="article-hero-domain">{article.subtitle}</span>
            </div>
            {article.externalUrl ? (
              <a
                href={article.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="article-hero-ext"
              >
                {article.externalLabel || "Visiter"} ↗
              </a>
            ) : null}
          </Glass>
        </div>

        {/* Rendered blocks */}
        <ArticleBody blocks={article.blocks} accent={article.accent} />

        {/* Prev / Next navigation */}
        <nav className="article-footer-nav" aria-label="Autres projets">
          {prevArticle ? (
            <Link
              to={`/project/${prevArticle.id}`}
              className="article-nav-link"
            >
              <Glass
                interactive
                data-glisse-refraction="off"
                className="article-nav-card"
              >
                <span className="article-nav-dir">← Précédent</span>
                <span className="article-nav-title">{prevArticle.title}</span>
              </Glass>
            </Link>
          ) : (
            <div />
          )}

          {nextArticle ? (
            <Link
              to={`/project/${nextArticle.id}`}
              className="article-nav-link article-nav-next"
            >
              <Glass
                interactive
                data-glisse-refraction="off"
                className="article-nav-card"
              >
                <span className="article-nav-dir">Suivant →</span>
                <span className="article-nav-title">{nextArticle.title}</span>
              </Glass>
            </Link>
          ) : null}
        </nav>
      </main>

      <Credits />
    </div>
  );
};

export default ArticlePage;
