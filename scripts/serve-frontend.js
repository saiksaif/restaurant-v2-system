require("dotenv").config({ quiet: true });

const fs = require("fs");
const http = require("http");
const path = require("path");

const root = path.resolve(__dirname, "..");
const dist = path.join(root, "dist");
const host = process.env.POS_FRONTEND_HOST || "127.0.0.1";
const port = Number(process.env.POS_FRONTEND_PORT || 4829);

const types = {
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".html": "text/html; charset=utf-8"
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, headers);
  res.end(body);
}

function resolveFile(urlPath) {
  const pathname = decodeURIComponent(new URL(urlPath, `http://${host}:${port}`).pathname);
  const requested = pathname === "/" ? path.join(dist, "index.html") : path.join(dist, pathname);
  if (!requested.startsWith(dist)) return null;
  if (fs.existsSync(requested) && fs.statSync(requested).isFile()) return requested;
  if (!path.extname(pathname)) return path.join(dist, "index.html");
  return null;
}

if (!fs.existsSync(path.join(dist, "index.html"))) {
  console.error("Missing dist/index.html. Run npm run build before starting the POS frontend.");
  process.exit(1);
}

http.createServer((req, res) => {
  const file = resolveFile(req.url || "/");
  if (!file || !fs.existsSync(file)) return send(res, 404, "Not found", { "Content-Type": "text/plain; charset=utf-8" });
  const ext = path.extname(file);
  res.writeHead(200, {
    "Content-Type": types[ext] || "application/octet-stream",
    "Cache-Control": file.endsWith("index.html") ? "no-cache" : "public, max-age=31536000, immutable"
  });
  return fs.createReadStream(file).pipe(res);
}).listen(port, host, () => {
  console.log(`Restaurant POS frontend running at http://${host}:${port}`);
});
