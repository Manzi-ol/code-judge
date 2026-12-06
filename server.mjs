// HTTP judge. Project #93 - Manzi's 100 GitHub Projects Roadmap.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { PROBLEMS, getProblem } from "./lib/problems.mjs";
import { SubmissionQueue } from "./lib/queue.mjs";

const PUBLIC_DIR = fileURLToPath(new URL("./public/", import.meta.url));
const MAX_CODE_BYTES = 100 * 1024;
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8" };

function json(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Content-Length": Buffer.byteLength(data) });
  res.end(data);
}

async function readBody(req, limit = MAX_CODE_BYTES + 4096) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error("request body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

async function serveStatic(req, res) {
  let pathname = new URL(req.url, "http://localhost").pathname;
  if (pathname === "/") pathname = "/index.html";
  const safe = normalize(pathname).replace(/^(\.\.[/\\])+/, "");
  const file = join(PUBLIC_DIR, safe);
  if (!file.startsWith(PUBLIC_DIR)) {
    res.writeHead(403).end("Forbidden");
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": MIME[extname(file)] || "text/plain" });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain" }).end("Not found");
  }
}

export async function createJudgeServer({ port = 0, host = "127.0.0.1", timeoutMs } = {}) {
  const queue = new SubmissionQueue({ timeoutMs: timeoutMs || Number(process.env.JUDGE_TIMEOUT_MS) || 2000 });

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const parts = url.pathname.split("/").filter(Boolean);

    if (url.pathname === "/health") {
      json(res, 200, { ok: true, queued: queue.pending.length });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/problems") {
      json(res, 200, {
        problems: PROBLEMS.map(({ id, title, difficulty }) => ({ id, title, difficulty }))
      });
      return;
    }

    if (req.method === "GET" && parts[0] === "api" && parts[1] === "problems" && parts[2]) {
      const problem = getProblem(parts[2]);
      if (!problem) return json(res, 404, { error: "problem not found" });
      return json(res, 200, problem);
    }

    if (req.method === "POST" && url.pathname === "/api/submissions") {
      let body;
      try {
        body = JSON.parse(await readBody(req));
      } catch (error) {
        return json(res, 400, { error: error.message === "request body too large" ? error.message : "invalid json" });
      }
      const problem = getProblem(body.problemId);
      if (!problem) return json(res, 400, { error: "unknown problemId" });
      if (typeof body.code !== "string" || !body.code.trim()) return json(res, 400, { error: "code is required" });
      if (Buffer.byteLength(body.code) > MAX_CODE_BYTES) return json(res, 413, { error: "code too large" });
      const submission = queue.create(problem, body.code);
      return json(res, 202, { id: submission.id, status: submission.status });
    }

    if (req.method === "GET" && parts[0] === "api" && parts[1] === "submissions" && parts[2]) {
      const submission = queue.get(parts[2]);
      if (!submission) return json(res, 404, { error: "submission not found" });
      return json(res, 200, submission);
    }

    if (url.pathname.startsWith("/api/")) return json(res, 404, { error: "not found" });
    serveStatic(req, res);
  });

  await new Promise((resolve) => server.listen(port, host, resolve));
  return {
    server,
    queue,
    port: server.address().port,
    url: "http://" + host + ":" + server.address().port,
    close: () => new Promise((resolve) => server.close(resolve))
  };
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const app = await createJudgeServer({ port: Number(process.env.PORT) || 3000, host: "0.0.0.0" });
  console.log("Code Judge on http://localhost:" + app.port);
}