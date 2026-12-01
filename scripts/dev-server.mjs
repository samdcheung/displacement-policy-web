import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const workspace = resolve(fileURLToPath(new URL("..", import.meta.url)));
const publicOnly = process.argv.includes("--public");
const root = publicOnly ? resolve(workspace, "public") : workspace;
const routes = publicOnly
  ? JSON.parse(readFileSync(resolve(workspace, "vercel.json"), "utf8")).routes
  : [];
const port = Number(process.env.PORT || 8000);

const contentTypes = {
  ".woff2": "font/woff2",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".webp": "image/webp"
};

function resolveRequestPath(pathname) {
  const requestedPath = pathname === "/" ? "/index.html" : pathname.replace(/\/+$/, "");
  let filePath = resolve(root, "." + requestedPath);
  const within = relative(root, filePath);
  if (within === ".." || within.startsWith("../") || within.startsWith("..\\") || isAbsolute(within)) {
    return null;
  }

  if (existsSync(filePath) && statSync(filePath).isDirectory()) {
    const indexPath = join(filePath, "index.html");
    if (existsSync(indexPath)) {
      return indexPath;
    }

    const htmlFallbackPath = `${filePath}.html`;
    if (existsSync(htmlFallbackPath)) {
      return htmlFallbackPath;
    }

    return indexPath;
  }

  if (!existsSync(filePath) && !extname(filePath)) {
    filePath = `${filePath}.html`;
  }

  return filePath;
}

const server = createServer((request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  } catch {
    response.writeHead(400).end();
    return;
  }
  if (pathname.includes("\\") || pathname.includes("\0")) {
    response.writeHead(400).end();
    return;
  }
  const route = routes.find(item => item.src === pathname);
  if (route?.status) {
    response.writeHead(route.status, route.headers).end();
    return;
  }
  const filePath = resolveRequestPath(route?.dest || pathname);

  if (!filePath || !existsSync(filePath) || !statSync(filePath).isFile()) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found");
    return;
  }

  response.writeHead(200, {
    "Content-Type": contentTypes[extname(filePath)] || "application/octet-stream"
  });
  if (request.method === "HEAD") response.end();
  else createReadStream(filePath).pipe(response);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Displacement Policy is running at http://127.0.0.1:${server.address().port}`);
});
