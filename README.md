# Code Judge

> Project #93 - [Manzi's 100 GitHub Projects Roadmap](https://github.com/Manzi-ol)

A tiny online judge for JavaScript exercises. Submit code, it runs in a separate
Node.js process with a 2 second wall-clock limit and a 64 MB old-space cap, and
the output is compared with the problem's expected output.

## Features

- `POST /api/submissions` queues a submission, `GET /api/submissions/:id` polls it
- In-memory FIFO queue processed one submission at a time
- Verdicts: `accepted`, `wrong_answer`, `time_limit`, `runtime_error`
- Hard timeout with process kill, plus `--max-old-space-size=64`
- Input is passed on stdin, output is captured from stdout
- Three built-in problems with a minimal browser UI
- Untrusted code is never `eval`ed in the server process
- Tests call the runner directly and also exercise the HTTP API

## Security notes

This is a teaching-sized judge, not a hardened sandbox. It uses a separate
`child_process` with a memory ceiling, a timeout, no shell, and a scratch working
directory, but it does not use containers, seccomp, or CPU accounting. Do not
expose it to the public internet with untrusted users. The server process itself
never evaluates submitted code.

## Install and run

```bash
npm start
```

Open http://localhost:3000. No dependencies are required.

## API

| Method | Path | Purpose |
|--------|------|---------|
| `GET` | `/api/problems` | List built-in problems |
| `GET` | `/api/problems/:id` | Problem statement and starter code |
| `POST` | `/api/submissions` | Body `{ "problemId": "sum-two", "code": "..." }` |
| `GET` | `/api/submissions/:id` | Status, verdict, output |

```bash
curl -X POST http://localhost:3000/api/submissions ^
  -H "Content-Type: application/json" ^
  -d "{\"problemId\":\"sum-two\",\"code\":\"const [a,b]=require('fs').readFileSync(0,'utf8').split(' ').map(Number);console.log(a+b);\"}"
```

## Test

```bash
npm test
```

The timeout test runs a short-lived child process with a reduced limit so the
suite stays fast.

## Layout

| File | Purpose |
|------|---------|
| `server.mjs` | HTTP server, queue and API |
| `lib/problems.mjs` | Built-in problems and output comparison |
| `lib/runner.mjs` | Child-process execution with timeout |
| `lib/queue.mjs` | In-memory submission store and worker |
| `public/index.html` | Editor-style UI |
| `tests/judge.test.mjs` | Runner, verdict and API tests |

## Configuration

| Variable | Default | Purpose |
|----------|---------|---------|
| `PORT` | `3000` | HTTP port |
| `JUDGE_TIMEOUT_MS` | `2000` | Wall-clock limit per submission |

## Roadmap

Project #93 of [Manzi's 100 Projects](https://github.com/Manzi-ol) - Phase 5: Flagship.

## Deploy

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/Manzi-ol/code-judge)

The repo ships a `render.yaml` blueprint, a `Procfile`, and a `Dockerfile`, so it can run on any container host:

```bash
docker build -t code-judge .
docker run -p 3000:3000 -e PORT=3000 code-judge
```
