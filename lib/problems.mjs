// Built-in problems and output comparison. Project #93.
export const PROBLEMS = [
  {
    id: "sum-two",
    title: "Sum two integers",
    difficulty: "easy",
    statement:
      "Read two integers separated by a space from stdin and print their sum.\n\nInput: 12 30\nOutput: 42",
    input: "12 30\n",
    expected: "42",
    starter:
      "const fs = require('fs');\nconst [a, b] = fs.readFileSync(0, 'utf8').trim().split(/\\s+/).map(Number);\nconsole.log(a + b);\n"
  },
  {
    id: "reverse-words",
    title: "Reverse word order",
    difficulty: "easy",
    statement:
      "Read a sentence from stdin and print the words in reverse order, single-spaced.\n\nInput: the quick brown fox\nOutput: fox brown quick the",
    input: "the quick brown fox\n",
    expected: "fox brown quick the",
    starter:
      "const fs = require('fs');\nconst words = fs.readFileSync(0, 'utf8').trim().split(/\\s+/);\nconsole.log(words.reverse().join(' '));\n"
  },
  {
    id: "fizzbuzz",
    title: "FizzBuzz to N",
    difficulty: "medium",
    statement:
      "Read N from stdin. Print the numbers 1..N, one per line, replacing multiples of 3 with Fizz, multiples of 5 with Buzz and multiples of both with FizzBuzz.\n\nInput: 5\nOutput:\n1\n2\nFizz\n4\nBuzz",
    input: "5\n",
    expected: "1\n2\nFizz\n4\nBuzz",
    starter:
      "const n = Number(require('fs').readFileSync(0, 'utf8').trim());\nfor (let i = 1; i <= n; i += 1) {\n  if (i % 15 === 0) console.log('FizzBuzz');\n  else if (i % 3 === 0) console.log('Fizz');\n  else if (i % 5 === 0) console.log('Buzz');\n  else console.log(i);\n}\n"
  }
];

export function getProblem(id) {
  return PROBLEMS.find((problem) => problem.id === id) || null;
}

export function normalizeOutput(text) {
  return String(text || "")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.replace(/\s+$/g, ""))
    .join("\n")
    .replace(/\n+$/g, "")
    .trim();
}

export function judgeResult({ timedOut, exitCode, stdout, stderr }, expected) {
  if (timedOut) return { verdict: "time_limit", detail: "Execution exceeded the time limit." };
  if (exitCode !== 0) {
    return {
      verdict: "runtime_error",
      detail: (stderr || "Process exited with code " + exitCode).trim().slice(0, 400)
    };
  }
  if (normalizeOutput(stdout) === normalizeOutput(expected)) {
    return { verdict: "accepted", detail: "Output matches." };
  }
  return {
    verdict: "wrong_answer",
    detail: "Expected different output.",
    expected: normalizeOutput(expected),
    actual: normalizeOutput(stdout).slice(0, 400)
  };
}