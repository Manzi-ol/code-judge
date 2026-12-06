import test from "node:test";
import assert from "node:assert/strict";
import { runJavaScript } from "../lib/runner.mjs";
import { judgeResult, normalizeOutput } from "../lib/problems.mjs";
import { createJudgeServer } from "../server.mjs";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForSubmission(base, id, timeout = 8000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const res = await fetch(base + "/api/submissions/" + id);
    const body = await res.json();
    if (body.status === "done") return body;
    await sleep(50);
  }
  throw new Error("submission did not finish");
}

test("normalizeOutput trims trailing spaces and CRLF", () => {
  assert.equal(normalizeOutput("a  \r\nb\r\n"), "a\nb");
  assert.equal(normalizeOutput("x\n\n\n"), "x");
});

test("runner accepts simple program and feeds stdin", async () => {
  const result = await runJavaScript("const s=require('fs').readFileSync(0,'utf8').trim();console.log('hi '+s);", {
    input: "manzi"
  });
  assert.equal(result.exitCode, 0);
  assert.equal(result.stdout.trim(), "hi manzi");
  assert.equal(result.timedOut, false);
});

test("verdict accepted, wrong answer, runtime error", async () => {
  const ok = await runJavaScript("console.log(1+2)");
  assert.equal(judgeResult(ok, "3").verdict, "accepted");

  const wrong = await runJavaScript("console.log('nope')");
  assert.equal(judgeResult(wrong, "3").verdict, "wrong_answer");

  const crash = await runJavaScript("throw new Error('boom')");
  assert.equal(judgeResult(crash, "3").verdict, "runtime_error");
});

test("runner kills a runaway loop at the timeout", async () => {
  const result = await runJavaScript("while (true) {}", { timeoutMs: 250 });
  assert.equal(result.timedOut, true);
  assert.equal(judgeResult(result, "3").verdict, "time_limit");
  assert.ok(result.durationMs < 5000);
});

test("runner enforces the 64 MB heap limit", async () => {
  const result = await runJavaScript(
    "const a=[];while(true){a.push(new Array(100000).fill(1));}",
    { timeoutMs: 4000 }
  );
  assert.notEqual(result.exitCode, 0);
  assert.equal(judgeResult(result, "x").verdict, "runtime_error");
});

test("api queues a submission and reports accepted verdict", async (t) => {
  const app = await createJudgeServer({ port: 0 });
  t.after(async () => app.close());

  const list = await (await fetch(app.url + "/api/problems")).json();
  assert.ok(list.problems.length >= 3);

  const res = await fetch(app.url + "/api/submissions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      problemId: "sum-two",
      code: "const [a,b]=require('fs').readFileSync(0,'utf8').trim().split(/\\s+/).map(Number);console.log(a+b);"
    })
  });
  assert.equal(res.status, 202);
  const created = await res.json();
  const done = await waitForSubmission(app.url, created.id);
  assert.equal(done.verdict, "accepted");
  assert.equal(done.output.trim(), "42");
});

test("api reports wrong_answer and validates input", async (t) => {
  const app = await createJudgeServer({ port: 0 });
  t.after(async () => app.close());

  const bad = await fetch(app.url + "/api/submissions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ problemId: "nope", code: "console.log(1)" })
  });
  assert.equal(bad.status, 400);

  const empty = await fetch(app.url + "/api/submissions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ problemId: "sum-two", code: "  " })
  });
  assert.equal(empty.status, 400);

  const res = await fetch(app.url + "/api/submissions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ problemId: "sum-two", code: "console.log('wrong')" })
  });
  const created = await res.json();
  const done = await waitForSubmission(app.url, created.id);
  assert.equal(done.verdict, "wrong_answer");
  const missing = await fetch(app.url + "/api/submissions/sub_9999");
  assert.equal(missing.status, 404);
});