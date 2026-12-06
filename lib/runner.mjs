// Run untrusted JavaScript in a separate process. Project #93.
import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const DEFAULT_TIMEOUT_MS = 2000;
export const MEMORY_LIMIT_MB = 64;

export async function runJavaScript(code, options = {}) {
  const timeoutMs = Number(options.timeoutMs) || DEFAULT_TIMEOUT_MS;
  const input = options.input || "";
  const maxOutput = options.maxOutput || 64 * 1024;
  if (typeof code !== "string" || !code.trim()) {
    throw new Error("code is required");
  }
  const dir = await mkdtemp(join(tmpdir(), "code-judge-"));
  const file = join(dir, "main.js");
  await writeFile(file, code, "utf8");

  const started = Date.now();
  try {
    return await new Promise((resolve) => {
      const child = spawn(
        process.execPath,
        ["--max-old-space-size=" + MEMORY_LIMIT_MB, "--no-warnings", file],
        {
          cwd: dir,
          shell: false,
          windowsHide: true,
          stdio: ["pipe", "pipe", "pipe"],
          env: {
            PATH: process.env.PATH || "",
            SystemRoot: process.env.SystemRoot || "",
            TEMP: process.env.TEMP || "",
            TMP: process.env.TMP || "",
            NODE_ENV: "production"
          }
        }
      );

      let stdout = "";
      let stderr = "";
      let timedOut = false;
      let settled = false;

      const timer = setTimeout(() => {
        timedOut = true;
        child.kill("SIGKILL");
      }, timeoutMs);

      const finish = (exitCode) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve({
          stdout: stdout.slice(0, maxOutput),
          stderr: stderr.slice(0, 4000),
          exitCode: timedOut ? null : exitCode,
          timedOut,
          durationMs: Date.now() - started
        });
      };

      child.stdout.on("data", (chunk) => {
        if (stdout.length < maxOutput) stdout += chunk.toString("utf8");
      });
      child.stderr.on("data", (chunk) => {
        if (stderr.length < 4000) stderr += chunk.toString("utf8");
      });
      child.on("error", (error) => {
        stderr += error.message;
        finish(1);
      });
      child.on("close", (code) => finish(code));
      child.stdin.on("error", () => {});
      child.stdin.end(input);
    });
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}