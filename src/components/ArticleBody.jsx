import React from "react";
import { Glass } from "glisse";

const SAFE_URL_RE = /^(https?:\/\/|mailto:|\/|\.\/)/i;

function isSafeUrl(url) {
  return typeof url === "string" && SAFE_URL_RE.test(url.trim());
}

function getDisplayHost(url) {
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, "") + (u.pathname !== "/" ? u.pathname : "");
  } catch {
    return url;
  }
}

/**
 * Safely renders lightweight inline formatting (**bold**, *italic*, `code`, [label](url))
 * without dangerouslySetInnerHTML.
 */
function renderInline(text) {
  if (!text) return null;
  const pattern = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  const parts = String(text).split(pattern);

  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith("[") && part.includes("](") && part.endsWith(")")) {
      const splitIdx = part.indexOf("](");
      const label = part.slice(1, splitIdx);
      const href = part.slice(splitIdx + 2, -1).trim();
      if (isSafeUrl(href)) {
        return (
          <a
            key={idx}
            href={href}
            target={href.startsWith("http") ? "_blank" : undefined}
            rel={href.startsWith("http") ? "noopener noreferrer" : undefined}
            className="article-inline-link"
          >
            {label}
          </a>
        );
      }
      return label;
    }

    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }

    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }

    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code key={idx} className="article-inline-code">
          {part.slice(1, -1)}
        </code>
      );
    }

    return part;
  });
}

const ArticleBody = ({ blocks = [], accent = "#38bdf8" }) => {
  if (!blocks.length) {
    return (
      <p className="article-empty-hint">
        Aucun contenu pour le moment. Clique sur Éditer pour commencer à écrire.
      </p>
    );
  }

  return (
    <div className="article-body" style={{ "--article-accent": accent }}>
      {blocks.map((block, index) => {
        const key = block.id || `block-${index}`;

        if (block.type === "heading") {
          if (!block.text?.trim()) return null;
          return (
            <h2 key={key} className="article-h2">
              {block.text}
            </h2>
          );
        }

        if (block.type === "text") {
          if (!block.text?.trim()) return null;
          const lines = block.text.split("\n");
          return (
            <p key={key} className="article-p">
              {lines.map((line, lineIdx) => (
                <React.Fragment key={lineIdx}>
                  {renderInline(line)}
                  {lineIdx < lines.length - 1 ? <br /> : null}
                </React.Fragment>
              ))}
            </p>
          );
        }

        if (block.type === "image") {
          if (!block.src?.trim()) return null;
          return (
            <figure key={key} className="article-figure">
              <div className="article-image-frame">
                <img
                  src={block.src}
                  alt={block.caption || "Illustration du projet"}
                  loading="lazy"
                />
              </div>
              {block.caption?.trim() ? (
                <figcaption className="article-figcaption">
                  {block.caption}
                </figcaption>
              ) : null}
            </figure>
          );
        }

        if (block.type === "link") {
          const url = block.url?.trim();
          if (!url || !isSafeUrl(url)) return null;
          return (
            <a
              key={key}
              href={url}
              target={url.startsWith("http") ? "_blank" : undefined}
              rel={url.startsWith("http") ? "noopener noreferrer" : undefined}
              className="article-link-anchor"
            >
              <Glass
                interactive
                data-glisse-refraction="off"
                className="article-link-card"
              >
                <div className="article-link-meta">
                  <span className="article-link-title">
                    {block.title?.trim() || getDisplayHost(url)}
                  </span>
                  {block.description?.trim() ? (
                    <span className="article-link-desc">{block.description}</span>
                  ) : null}
                  <span className="article-link-host">{getDisplayHost(url)}</span>
                </div>
                <span className="article-link-arrow" aria-hidden="true">
                  ↗
                </span>
              </Glass>
            </a>
          );
        }

        if (block.type === "quote") {
          if (!block.text?.trim()) return null;
          return (
            <blockquote key={key} className="article-quote">
              {renderInline(block.text)}
            </blockquote>
          );
        }

        if (block.type === "list") {
          const items = (block.items || []).filter((item) => String(item || "").trim());
          if (!items.length) return null;
          return (
            <ul key={key} className="article-list">
              {items.map((item, i) => (
                <li key={i}>{renderInline(item)}</li>
              ))}
            </ul>
          );
        }

        return null;
      })}
    </div>
  );
};

export default ArticleBody;
