// In-memory submission queue. Project #93.
import { judgeResult } from "./problems.mjs";
import { runJavaScript } from "./runner.mjs";

export class SubmissionQueue {
  constructor({ timeoutMs = 2000, runner = runJavaScript } = {}) {
    this.timeoutMs = timeoutMs;
    this.runner = runner;
    this.items = new Map();
    this.pending = [];
    this.running = false;
    this.nextId = 1;
  }

  create(problem, code) {
    const id = "sub_" + String(this.nextId++).padStart(4, "0");
    const submission = {
      id,
      problemId: problem.id,
      code,
      input: problem.input,
      expected: problem.expected,
      status: "queued",
      verdict: null,
      detail: null,
      output: null,
      createdAt: new Date().toISOString()
    };
    this.items.set(id, submission);
    this.pending.push(id);
    this.drain();
    return submission;
  }

  get(id) {
    const item = this.items.get(id);
    if (!item) return null;
    return { ...item, code: undefined };
  }

  async drain() {
    if (this.running) return;
    this.running = true;
    try {
      while (this.pending.length > 0) {
        const id = this.pending.shift();
        const submission = this.items.get(id);
        if (!submission) continue;
        submission.status = "running";
        const result = await this.runner(submission.code, {
          input: submission.input,
          timeoutMs: this.timeoutMs
        });
        const judged = judgeResult(result, submission.expected);
        submission.status = "done";
        submission.verdict = judged.verdict;
        submission.detail = judged.detail;
        submission.output = result.stdout.slice(0, 2000);
        submission.expected = judged.expected || null;
        submission.durationMs = result.durationMs;
      }
    } finally {
      this.running = false;
    }
  }
}