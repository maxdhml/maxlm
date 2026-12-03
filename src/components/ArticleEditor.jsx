import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Button, Glass, SegmentedControl } from "glisse";
import {
  ARTICLES_EVENT,
  estimateReadTime,
  getArticleIndexLabel,
  loadArticles,
} from "../data/articles";
import {
  ACCENT_PRESETS,
  ARTWORK_OPTIONS,
  createBlockId,
  createEmptyArticle,
  deleteArticle,
  exportArticlesJson,
  importArticlesFromJson,
  uploadArticleImageToDisk,
  upsertArticle,
} from "../data/editorStore";
import { ProjectArtworkIcon } from "./ProjectArtwork";
import ArticleBody from "./ArticleBody";
import "../styles/ArticlePage.css";
import "../styles/ArticleEditor.css";

const BLOCK_LABELS = {
  text: "Texte",
  heading: "Sous-titre",
  image: "Photo",
  link: "Carte Lien",
  quote: "Réflexion",
  list: "Liste",
};

/**
 * Compresses an uploaded image file cleanly via Canvas so it loads fast
 * and fits comfortably in localStorage.
 */
function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Lecture du fichier impossible."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Image non prise en charge."));
      img.onload = () => {
        const maxDim = 1400;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/webp", 0.84);
        resolve(
          dataUrl.startsWith("data:image/webp")
            ? dataUrl
            : canvas.toDataURL("image/jpeg", 0.85)
        );
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

const ArticleEditorInner = ({ slug }) => {
  const navigate = useNavigate();

  const [articles, setArticles] = useState(() => loadArticles());
  const [mode, setMode] = useState("edit");
  const [showTools, setShowTools] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const initialExisting = slug ? loadArticles().find((a) => a.id === slug) : null;
  const [draft, setDraft] = useState(() =>
    initialExisting ? structuredClone(initialExisting) : createEmptyArticle()
  );
  const [editingId, setEditingId] = useState(() =>
    initialExisting ? initialExisting.id : null
  );

  const textareaRefs = useRef({});
  const importInputRef = useRef(null);

  useEffect(() => {
    const sync = () => setArticles(loadArticles());
    window.addEventListener(ARTICLES_EVENT, sync);
    return () => window.removeEventListener(ARTICLES_EVENT, sync);
  }, []);

  const flashStatus = (msg) => {
    setStatusMsg(msg);
    setTimeout(() => {
      setStatusMsg((curr) => (curr === msg ? "" : curr));
    }, 3000);
  };

  const updateField = (key, value) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const addBlock = (type) => {
    const id = createBlockId();
    let block;
    if (type === "heading") block = { id, type, text: "" };
    else if (type === "image") block = { id, type, src: "", caption: "" };
    else if (type === "link") block = { id, type, title: "", url: "", description: "" };
    else if (type === "quote") block = { id, type, text: "" };
    else if (type === "list") block = { id, type, items: [""] };
    else block = { id, type: "text", text: "" };

    setDraft((prev) => ({ ...prev, blocks: [...prev.blocks, block] }));
  };

  const updateBlock = (blockId, patch) => {
    setDraft((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
    }));
  };

  const moveBlock = (index, direction) => {
    setDraft((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.blocks.length) return prev;
      const copy = [...prev.blocks];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return { ...prev, blocks: copy };
    });
  };

  const removeBlock = (blockId) => {
    setDraft((prev) => ({
      ...prev,
      blocks: prev.blocks.filter((b) => b.id !== blockId),
    }));
  };

  // Easy 1-click inline formatting for paragraphs (bold, italic, code, link)
  const applyInlineFormat = (blockId, currentText, before, after, placeholder) => {
    const el = textareaRefs.current[blockId];
    const start = el ? el.selectionStart : currentText.length;
    const end = el ? el.selectionEnd : currentText.length;
    const selected = currentText.slice(start, end) || placeholder;
    const nextText =
      currentText.slice(0, start) + before + selected + after + currentText.slice(end);
    updateBlock(blockId, { text: nextText });

    requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const cursorStart = start + before.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  };

  const handleImageUpload = async (blockId, file) => {
    if (!file || !file.type.startsWith("image/")) {
      flashStatus("Choisis un fichier image (PNG, JPG, WebP, SVG).");
      return;
    }
    try {
      const compressed = await compressImageFile(file);
      const saved = await uploadArticleImageToDisk(compressed, file.name);
      if (!saved.ok) {
        flashStatus(saved.error);
        return;
      }
      updateBlock(blockId, { src: saved.src });
      flashStatus("Photo enregistrée dans public/articles/ !");
    } catch (err) {
      flashStatus(err.message || "Erreur lors du chargement de la photo.");
    }
  };

  const handleSave = async () => {
    if (isSaving) return;
    if (!draft.title.trim()) {
      flashStatus("Ajoute un titre avant de publier.");
      return;
    }
    setIsSaving(true);
    const result = await upsertArticle(draft, editingId);
    setIsSaving(false);
    if (!result.ok) {
      flashStatus(result.error);
      return;
    }
    setArticles(result.articles);
    setEditingId(result.article.id);
    navigate(`/project/${result.article.id}`);
  };

  const handleDelete = async () => {
    if (!editingId || isSaving) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setIsSaving(true);
    const res = await deleteArticle(editingId);
    setIsSaving(false);
    if (!res.ok) {
      flashStatus(res.error);
      setConfirmDelete(false);
      return;
    }
    setArticles(res.articles);
    navigate(`/project/${res.articles[0].id}`);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(exportArticlesJson(articles));
      flashStatus("JSON copié dans le presse-papiers !");
    } catch {
      flashStatus("Copie impossible — utilise le téléchargement.");
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([exportArticlesJson(articles)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "portfolio-articles.json";
    a.click();
    URL.revokeObjectURL(url);
    flashStatus("Fichier portfolio-articles.json téléchargé.");
  };

  const handleImportFile = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const res = await importArticlesFromJson(String(reader.result || ""));
      if (!res.ok) {
        flashStatus(res.error);
        return;
      }
      setArticles(res.articles);
      flashStatus(`${res.articles.length} articles importés dans articles.json !`);
      navigate(`/editor/${res.articles[0].id}`);
    };
    reader.readAsText(file);
    event.target.value = "";
  };

  const goBack = () => {
    if (editingId) navigate(`/project/${editingId}`);
    else navigate("/");
  };

  return (
    <div
      className="editor-page"
      style={{ "--article-accent": draft.accent || "#38bdf8" }}
    >
      {/* Floating Glisse Top Bar */}
      <header className="editor-topbar-wrap">
        <div className="editor-topbar-inner">
          <Button size="md" className="article-top-btn" onClick={goBack}>
            ← Retour
          </Button>

          <SegmentedControl
            size="md"
            className="editor-mode-switch"
            aria-label="Mode d'édition"
            value={mode}
            onValueChange={setMode}
            items={[
              { value: "edit", label: "Éditer" },
              { value: "preview", label: "Aperçu" },
            ]}
          />

          <div className="article-topbar-actions">
            <Button
              size="md"
              className="article-top-btn"
              onClick={() => setShowTools((prev) => !prev)}
            >
              JSON
            </Button>
            <Button
              size="md"
              variant="filled"
              tint="#38bdf8"
              className="article-top-btn-primary"
              disabled={isSaving}
              onClick={handleSave}
            >
              {isSaving ? "Enregistrement..." : "Enregistrer"}
            </Button>
          </div>
        </div>
      </header>

      <main className="editor-container">
        {/* Status Toast */}
        {statusMsg ? (
          <div className="editor-status-banner" role="status">
            {statusMsg}
          </div>
        ) : null}

        {/* Optional Export / Import / Reset Panel */}
        {showTools ? (
          <Glass data-glisse-refraction="off" className="editor-tools-panel">
            <div className="editor-tools-info">
              <strong>Mode éditeur local</strong>
              <span>
                Enregistrer écrit directement dans src/data/articles.json (et tes photos dans
                public/articles/). Fais ensuite un simple git push pour publier sur GitHub Pages.
              </span>
            </div>
            <div className="editor-tools-actions">
              <button type="button" className="editor-chip-btn" onClick={handleCopyJson}>
                Copier JSON
              </button>
              <button type="button" className="editor-chip-btn" onClick={handleDownloadJson}>
                Télécharger .json
              </button>
              <button
                type="button"
                className="editor-chip-btn"
                onClick={() => importInputRef.current?.click()}
              >
                Importer .json
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={handleImportFile}
              />
            </div>
          </Glass>
        ) : null}

        {/* Quick article switcher strip */}
        <div className="editor-switcher" aria-label="Choisir un article">
          <button
            type="button"
            className={`editor-switch-pill ${!editingId ? "is-active" : ""}`}
            onClick={() => navigate("/editor")}
          >
            + Nouveau
          </button>
          {articles.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              className={`editor-switch-pill ${editingId === item.id ? "is-active" : ""}`}
              onClick={() => navigate(`/editor/${item.id}`)}
            >
              <span className="pill-idx">{getArticleIndexLabel(idx)}</span>
              {item.title}
            </button>
          ))}
        </div>

        {mode === "preview" ? (
          /* LIVE PREVIEW MODE */
          <div className="editor-preview-wrap">
            <div className="article-header">
              <div className="article-eyebrow">
                <span className="article-index">APERÇU</span>
                <span className="article-dot">·</span>
                <span>{draft.date || "2026"}</span>
                <span className="article-dot">·</span>
                <span>{estimateReadTime(draft.blocks)} min de lecture</span>
              </div>
              <h1 className="article-title">
                {draft.title.trim() || "Titre de ton projet"}
              </h1>
              {draft.summary ? (
                <p className="article-summary">{draft.summary}</p>
              ) : null}

              <Glass data-glisse-refraction="off" className="article-hero-card">
                <div className="article-hero-glow" aria-hidden="true" />
                <div className="article-hero-artwork">
                  <ProjectArtworkIcon type={draft.artwork} />
                </div>
                <div className="article-hero-meta">
                  <span className="article-hero-label">PROJET</span>
                  <span className="article-hero-domain">
                    {draft.subtitle || "domaine.project"}
                  </span>
                </div>
                {draft.externalUrl ? (
                  <a
                    href={draft.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="article-hero-ext"
                  >
                    {draft.externalLabel || "Visiter"} ↗
                  </a>
                ) : null}
              </Glass>
            </div>

            <ArticleBody blocks={draft.blocks} accent={draft.accent} />
          </div>
        ) : (
          /* VISUAL EDIT MODE */
          <div className="editor-workspace">
            {/* Article Metadata Card */}
            <Glass data-glisse-refraction="off" className="editor-meta-card">
              <input
                type="text"
                className="editor-title-input"
                placeholder="Titre du projet..."
                value={draft.title}
                onChange={(e) => updateField("title", e.target.value)}
              />

              <textarea
                className="editor-summary-input"
                placeholder="Résumé court ou réflexion d'introduction..."
                rows={2}
                value={draft.summary}
                onChange={(e) => updateField("summary", e.target.value)}
              />

              <div className="editor-meta-grid">
                <label className="editor-field">
                  <span>Sous-titre / Domaine (carte)</span>
                  <input
                    type="text"
                    placeholder="ex: monprojet.io"
                    value={draft.subtitle}
                    onChange={(e) => updateField("subtitle", e.target.value)}
                  />
                </label>

                <label className="editor-field">
                  <span>Date</span>
                  <input
                    type="text"
                    placeholder="2026-12"
                    value={draft.date}
                    onChange={(e) => updateField("date", e.target.value)}
                  />
                </label>

                <label className="editor-field">
                  <span>Lien principal du projet</span>
                  <input
                    type="url"
                    placeholder="https://github.com/maxdhml"
                    value={draft.externalUrl}
                    onChange={(e) => updateField("externalUrl", e.target.value)}
                  />
                </label>

                <label className="editor-field">
                  <span>Texte du bouton lien</span>
                  <input
                    type="text"
                    placeholder="Voir le projet"
                    value={draft.externalLabel}
                    onChange={(e) => updateField("externalLabel", e.target.value)}
                  />
                </label>
              </div>

              {/* Card visual customization (accent + artwork) */}
              <div className="editor-style-row">
                <div className="editor-style-group">
                  <span className="editor-style-label">Couleur d'accent</span>
                  <div className="editor-swatches">
                    {ACCENT_PRESETS.map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        className={`editor-swatch ${draft.accent === preset.value ? "is-selected" : ""}`}
                        style={{ "--swatch-color": preset.value }}
                        title={preset.label}
                        aria-label={`Couleur ${preset.label}`}
                        onClick={() => updateField("accent", preset.value)}
                      />
                    ))}
                  </div>
                </div>

                <div className="editor-style-group">
                  <span className="editor-style-label">Icône de la carte</span>
                  <div className="editor-artworks">
                    {ARTWORK_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={`editor-art-btn ${draft.artwork === opt.value ? "is-selected" : ""}`}
                        onClick={() => updateField("artwork", opt.value)}
                      >
                        <span className="editor-art-thumb">
                          <ProjectArtworkIcon type={opt.value} />
                        </span>
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </Glass>

            {/* Visual Block Stack */}
            <div className="editor-blocks">
              {draft.blocks.map((block, index) => (
                <div key={block.id} className="editor-block-card">
                  <div className="editor-block-head">
                    <span className="editor-block-type">
                      {BLOCK_LABELS[block.type] || "Bloc"}
                    </span>

                    <div className="editor-block-controls">
                      {block.type === "text" ? (
                        <div className="editor-inline-tools">
                          <button
                            type="button"
                            title="Gras"
                            onClick={() =>
                              applyInlineFormat(block.id, block.text || "", "**", "**", "texte en gras")
                            }
                          >
                            B
                          </button>
                          <button
                            type="button"
                            title="Italique"
                            onClick={() =>
                              applyInlineFormat(block.id, block.text || "", "*", "*", "italique")
                            }
                          >
                            <em>I</em>
                          </button>
                          <button
                            type="button"
                            title="Code"
                            onClick={() =>
                              applyInlineFormat(block.id, block.text || "", "`", "`", "code")
                            }
                          >
                            {"</>"}
                          </button>
                          <button
                            type="button"
                            title="Lien dans le texte"
                            onClick={() =>
                              applyInlineFormat(
                                block.id,
                                block.text || "",
                                "[",
                                "](https://)",
                                "lien"
                              )
                            }
                          >
                            Lien
                          </button>
                        </div>
                      ) : null}

                      <button
                        type="button"
                        className="editor-ctrl-btn"
                        disabled={index === 0}
                        onClick={() => moveBlock(index, -1)}
                        aria-label="Monter le bloc"
                        title="Monter"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="editor-ctrl-btn"
                        disabled={index === draft.blocks.length - 1}
                        onClick={() => moveBlock(index, 1)}
                        aria-label="Descendre le bloc"
                        title="Descendre"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className="editor-ctrl-btn is-danger"
                        onClick={() => removeBlock(block.id)}
                        aria-label="Supprimer le bloc"
                        title="Supprimer"
                      >
                        ×
                      </button>
                    </div>
                  </div>

                  {/* Block Body by Type */}
                  {block.type === "text" ? (
                    <textarea
                      ref={(node) => {
                        textareaRefs.current[block.id] = node;
                      }}
                      className="editor-textarea"
                      rows={4}
                      placeholder="Écris ton paragraphe ici... (tu peux utiliser **gras**, `code` ou [un lien](https://...))"
                      value={block.text || ""}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                    />
                  ) : null}

                  {block.type === "heading" ? (
                    <input
                      type="text"
                      className="editor-h2-input"
                      placeholder="Titre de section..."
                      value={block.text || ""}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                    />
                  ) : null}

                  {block.type === "quote" ? (
                    <textarea
                      className="editor-textarea editor-quote-input"
                      rows={3}
                      placeholder="Ta réflexion, leçon retenue ou citation clé..."
                      value={block.text || ""}
                      onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                    />
                  ) : null}

                  {block.type === "list" ? (
                    <textarea
                      className="editor-textarea"
                      rows={4}
                      placeholder={"Un élément par ligne...\nPremier point\nDeuxième point"}
                      value={(block.items || []).join("\n")}
                      onChange={(e) =>
                        updateBlock(block.id, { items: e.target.value.split("\n") })
                      }
                    />
                  ) : null}

                  {block.type === "image" ? (
                    <div className="editor-image-block">
                      <div
                        className="editor-dropzone"
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          const file = e.dataTransfer.files?.[0];
                          if (file) handleImageUpload(block.id, file);
                        }}
                      >
                        {block.src ? (
                          <img
                            src={block.src}
                            alt={block.caption || "Aperçu"}
                            className="editor-image-preview"
                          />
                        ) : (
                          <div className="editor-dropzone-placeholder">
                            Glisse une photo ici ou clique sur Importer
                          </div>
                        )}
                      </div>

                      <div className="editor-image-controls">
                        <label className="editor-upload-btn">
                          Importer une photo
                          <input
                            type="file"
                            accept="image/*"
                            hidden
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) handleImageUpload(block.id, file);
                              e.target.value = "";
                            }}
                          />
                        </label>
                        <input
                          type="text"
                          className="editor-sub-input"
                          placeholder="...ou colle une URL d'image (https://...)"
                          value={block.src?.startsWith("data:") ? "" : block.src || ""}
                          onChange={(e) => updateBlock(block.id, { src: e.target.value })}
                        />
                      </div>

                      <input
                        type="text"
                        className="editor-sub-input"
                        placeholder="Légende de la photo (optionnel)"
                        value={block.caption || ""}
                        onChange={(e) => updateBlock(block.id, { caption: e.target.value })}
                      />
                    </div>
                  ) : null}

                  {block.type === "link" ? (
                    <div className="editor-link-fields">
                      <input
                        type="text"
                        className="editor-sub-input"
                        placeholder="Titre du lien (ex: Démo live, Repo GitHub, Article de référence)"
                        value={block.title || ""}
                        onChange={(e) => updateBlock(block.id, { title: e.target.value })}
                      />
                      <input
                        type="url"
                        className="editor-sub-input"
                        placeholder="https://..."
                        value={block.url || ""}
                        onChange={(e) => updateBlock(block.id, { url: e.target.value })}
                      />
                      <input
                        type="text"
                        className="editor-sub-input"
                        placeholder="Description courte (optionnel)"
                        value={block.description || ""}
                        onChange={(e) =>
                          updateBlock(block.id, { description: e.target.value })
                        }
                      />
                    </div>
                  ) : null}
                </div>
              ))}
            </div>

            {/* Easy 1-click "+ Add Block" Bar */}
            <div className="editor-add-bar" aria-label="Ajouter un bloc">
              <span className="editor-add-label">Ajouter :</span>
              <button type="button" className="editor-add-btn" onClick={() => addBlock("text")}>
                + Texte
              </button>
              <button type="button" className="editor-add-btn" onClick={() => addBlock("heading")}>
                + Titre
              </button>
              <button type="button" className="editor-add-btn" onClick={() => addBlock("image")}>
                + Photo
              </button>
              <button type="button" className="editor-add-btn" onClick={() => addBlock("link")}>
                + Lien
              </button>
              <button type="button" className="editor-add-btn" onClick={() => addBlock("quote")}>
                + Réflexion
              </button>
              <button type="button" className="editor-add-btn" onClick={() => addBlock("list")}>
                + Liste
              </button>
            </div>

            {/* Footer Save / Delete Row */}
            <div className="editor-footer-actions">
              {editingId && articles.length > 1 ? (
                <button
                  type="button"
                  className={`editor-delete-btn ${confirmDelete ? "is-armed" : ""}`}
                  onClick={handleDelete}
                >
                  {confirmDelete ? "Cliquer encore pour confirmer" : "Supprimer cet article"}
                </button>
              ) : (
                <div />
              )}

              <Button
                size="lg"
                variant="filled"
                tint="#38bdf8"
                className="article-top-btn-primary"
                disabled={isSaving}
                onClick={handleSave}
              >
                {isSaving ? "Enregistrement..." : "Enregistrer dans le projet"}
              </Button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

const ArticleEditor = () => {
  const { slug } = useParams();
  return <ArticleEditorInner key={slug || "new"} slug={slug} />;
};

export default ArticleEditor;
