import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARTICLES_FILE = path.resolve(__dirname, "src/data/articles.json");
const PUBLIC_ARTICLES_DIR = path.resolve(__dirname, "public/articles");

const MIME_TO_EXT = {
  webp: "webp",
  jpeg: "jpg",
  png: "png",
};

function isLoopbackAddress(address = "") {
  return (
    address === "127.0.0.1" ||
    address === "::1" ||
    address === "::ffff:127.0.0.1"
  );
}

function isAllowedLocalOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const url = new URL(origin);
    return (
      url.protocol === "http:" &&
      (url.hostname === "127.0.0.1" || url.hostname === "localhost")
    );
  } catch {
    return false;
  }
}

function readJsonBody(req, maxBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;

    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(Object.assign(new Error("Fichier trop volumineux."), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(JSON.parse(text));
      } catch {
        reject(Object.assign(new Error("Corps JSON invalide."), { status: 400 }));
      }
    });

    req.on("error", (err) => reject(err));
  });
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function localEditorApiPlugin() {
  return {
    name: "portfolio-local-editor-api",
    apply: "serve",
    configureServer(server) {
      server.httpServer?.once("listening", () => {
        const addr = server.httpServer.address();
        const port = typeof addr === "object" && addr ? addr.port : 5174;
        console.log(
          `\n  ✎ Éditeur d'articles local : http://127.0.0.1:${port}/#/editor\n`
        );
      });

      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith("/__local-editor/")) {
          next();
          return;
        }

        if (
          !isLoopbackAddress(req.socket?.remoteAddress) ||
          !isAllowedLocalOrigin(req)
        ) {
          sendJson(res, 403, { ok: false, error: "Accès refusé (localhost uniquement)." });
          return;
        }

        if (req.method === "POST" && req.url === "/__local-editor/articles") {
          try {
            const body = await readJsonBody(req, 5 * 1024 * 1024);
            const list = body?.articles;
            if (
              !Array.isArray(list) ||
              list.length === 0 ||
              list.some(
                (item) =>
                  !item ||
                  typeof item !== "object" ||
                  typeof item.id !== "string" ||
                  !item.id.trim() ||
                  typeof item.title !== "string" ||
                  !item.title.trim()
              )
            ) {
              sendJson(res, 400, { ok: false, error: "Liste d'articles invalide." });
              return;
            }

            await fs.promises.writeFile(
              ARTICLES_FILE,
              `${JSON.stringify(list, null, 2)}\n`,
              "utf8"
            );
            sendJson(res, 200, { ok: true });
          } catch (err) {
            sendJson(res, err.status || 500, {
              ok: false,
              error: err.message || "Erreur d'écriture sur disque.",
            });
          }
          return;
        }

        if (req.method === "POST" && req.url === "/__local-editor/upload-image") {
          try {
            const body = await readJsonBody(req, 10 * 1024 * 1024);
            const dataUrl = String(body?.dataUrl || "");
            const match = dataUrl.match(
              /^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/=]+)$/
            );
            if (!match) {
              sendJson(res, 400, {
                ok: false,
                error: "Format d'image non pris en charge (WebP, JPEG ou PNG requis).",
              });
              return;
            }

            const ext = MIME_TO_EXT[match[1]];
            const rawBase = path.basename(String(body?.fileName || "photo"));
            const cleanBase =
              rawBase
                .replace(/\.[^.]+$/, "")
                .toLowerCase()
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .replace(/[^a-z0-9]+/g, "-")
                .replace(/^-+|-+$/g, "")
                .slice(0, 32) || "photo";

            const finalName = `${cleanBase}-${Date.now().toString(36)}.${ext}`;
            const targetPath = path.resolve(PUBLIC_ARTICLES_DIR, finalName);
            if (!targetPath.startsWith(PUBLIC_ARTICLES_DIR + path.sep)) {
              sendJson(res, 400, { ok: false, error: "Nom de fichier invalide." });
              return;
            }

            await fs.promises.mkdir(PUBLIC_ARTICLES_DIR, { recursive: true });
            await fs.promises.writeFile(targetPath, Buffer.from(match[2], "base64"));
            sendJson(res, 200, { ok: true, src: `./articles/${finalName}` });
          } catch (err) {
            sendJson(res, err.status || 500, {
              ok: false,
              error: err.message || "Erreur d'enregistrement de l'image.",
            });
          }
          return;
        }

        sendJson(res, 404, { ok: false, error: "Endpoint inconnu." });
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  // Strictly local dev server with `npm run editor` — NEVER enabled in production builds
  const isLocalEditor = command === "serve" && mode === "editor";

  return {
    base: "./",
    define: {
      __LOCAL_EDITOR__: JSON.stringify(isLocalEditor),
    },
    plugins: isLocalEditor ? [react(), localEditorApiPlugin()] : [react()],
    server: isLocalEditor
      ? {
          host: "127.0.0.1",
          port: 5174,
        }
      : {
          host: true,
          port: 5173,
        },
  };
});
