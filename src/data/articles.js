import publishedArticles from "./articles.json";

export const ARTICLES_EVENT = "portfolio:articles-changed";

let liveEditorArticles = null;

export function loadArticles() {
  if (__LOCAL_EDITOR__ && Array.isArray(liveEditorArticles)) {
    return liveEditorArticles;
  }
  return publishedArticles;
}

export function setLiveEditorArticles(articles) {
  if (!__LOCAL_EDITOR__) return;
  liveEditorArticles = articles;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(ARTICLES_EVENT));
  }
}

export function estimateReadTime(blocks = []) {
  let words = 0;
  for (const block of blocks) {
    if (block.type === "text" || block.type === "heading" || block.type === "quote") {
      words += String(block.text || "").trim().split(/\s+/).filter(Boolean).length;
    } else if (block.type === "list" && Array.isArray(block.items)) {
      for (const item of block.items) {
        words += String(item || "").trim().split(/\s+/).filter(Boolean).length;
      }
    }
  }
  return Math.max(1, Math.round(words / 180));
}

export function getArticleIndexLabel(index) {
  return String(index + 1).padStart(2, "0");
}

if (__LOCAL_EDITOR__ && import.meta.hot) {
  import.meta.hot.accept("./articles.json", (mod) => {
    if (mod?.default && Array.isArray(mod.default)) {
      setLiveEditorArticles(mod.default);
    }
  });
}
