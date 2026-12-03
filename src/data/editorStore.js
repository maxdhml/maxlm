import { loadArticles, setLiveEditorArticles } from "./articles";

export const ACCENT_PRESETS = [
  { label: "Cyan", value: "#38bdf8" },
  { label: "Amber", value: "#fbbf24" },
  { label: "Slate", value: "#94a3b8" },
  { label: "Violet", value: "#c084fc" },
  { label: "Emerald", value: "#34d399" },
];

export const ARTWORK_OPTIONS = [
  { value: "orb", label: "Orb" },
  { value: "leaf", label: "Leaf" },
  { value: "paw", label: "Paw" },
  { value: "shuriken", label: "Shuriken" },
  { value: "cube", label: "Cube" },
];

export function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function createBlockId() {
  return `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createEmptyArticle() {
  const now = new Date();
  const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  return {
    id: "",
    title: "",
    subtitle: "",
    date,
    summary: "",
    externalUrl: "https://github.com/maxdhml",
    externalLabel: "Voir le projet",
    artwork: "orb",
    accent: "#38bdf8",
    blocks: [
      {
        id: createBlockId(),
        type: "text",
        text: "",
      },
    ],
  };
}

export async function saveArticlesToDisk(articles) {
  try {
    const res = await fetch("/__local-editor/articles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ articles }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        error: data.error || "Impossible d'écrire src/data/articles.json.",
      };
    }
    setLiveEditorArticles(articles);
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Serveur d'édition local indisponible (lance `npm run editor`).",
    };
  }
}

export async function uploadArticleImageToDisk(dataUrl, fileName) {
  try {
    const res = await fetch("/__local-editor/upload-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dataUrl, fileName }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.ok || !data.src) {
      return {
        ok: false,
        error: data.error || "Impossible d'enregistrer la photo dans public/articles/.",
      };
    }
    return { ok: true, src: data.src };
  } catch {
    return {
      ok: false,
      error: "Erreur réseau lors de l'envoi de la photo au serveur local.",
    };
  }
}

export async function upsertArticle(article, previousId = null) {
  const current = loadArticles();
  const baseSlug =
    slugify(article.id || article.title) || `projet-${Date.now().toString(36)}`;

  let finalId = baseSlug;
  if (!previousId || previousId !== finalId) {
    let suffix = 2;
    while (current.some((item) => item.id === finalId && item.id !== previousId)) {
      finalId = `${baseSlug}-${suffix++}`;
    }
  }

  const normalized = {
    ...article,
    id: finalId,
    title: article.title.trim() || "Sans titre",
    subtitle: article.subtitle.trim() || `${finalId}.project`,
  };

  const targetId = previousId || finalId;
  const idx = current.findIndex((item) => item.id === targetId);
  const next =
    idx >= 0
      ? current.map((item, i) => (i === idx ? normalized : item))
      : [normalized, ...current];

  const result = await saveArticlesToDisk(next);
  return { ...result, article: normalized, articles: next };
}

export async function deleteArticle(id) {
  const current = loadArticles();
  const next = current.filter((item) => item.id !== id);
  if (next.length === 0) return { ok: false, error: "Garde au moins un projet." };
  const result = await saveArticlesToDisk(next);
  return { ...result, articles: next };
}

export function exportArticlesJson(articles) {
  return JSON.stringify(articles, null, 2);
}

export async function importArticlesFromJson(rawText) {
  try {
    const parsed = JSON.parse(rawText);
    const list = Array.isArray(parsed) ? parsed : [parsed];
    const valid = list.filter((item) => item && typeof item === "object" && item.title);
    if (valid.length === 0) {
      return { ok: false, error: "Aucun article valide trouvé dans ce JSON." };
    }
    const normalized = valid.map((item, idx) => ({
      id: slugify(item.id || item.title) || `article-${idx + 1}`,
      title: String(item.title),
      subtitle: String(item.subtitle || ""),
      date: String(item.date || "2026-12"),
      summary: String(item.summary || ""),
      externalUrl: String(item.externalUrl || ""),
      externalLabel: String(item.externalLabel || "Voir le projet"),
      artwork: item.artwork || "orb",
      accent: item.accent || "#38bdf8",
      blocks: Array.isArray(item.blocks) ? item.blocks : [],
    }));
    const saved = await saveArticlesToDisk(normalized);
    return { ...saved, articles: normalized };
  } catch {
    return { ok: false, error: "Format JSON invalide." };
  }
}
