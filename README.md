# AI Code Review Assistant

> Full-stack AI-powered code review tool using **Claude API** with **Server-Sent Events (SSE) streaming** and **RAG-style context injection**.

![Tech Stack](https://img.shields.io/badge/Claude-API-orange) ![Node.js](https://img.shields.io/badge/Node.js-18+-green) ![React](https://img.shields.io/badge/React-18-blue)

## Features

- **Real-time streaming** — reviews stream token-by-token via SSE (no waiting for full response)
- **RAG context injection** — team coding standards injected as retrieval context on every request
- **Multi-language support** — JavaScript, TypeScript, Python, Java, Go, Rust, C++, and more
- **Structured output** — Critical / High / Medium / Low severity categories with code fixes
- **File context** — optional filename and project context for more accurate reviews
- **Usage tracking** — token consumption displayed per review

## Architecture

```
┌─────────────────┐     POST /api/review      ┌──────────────────────┐
│   React Frontend │ ─────────────────────────► │  Express Backend      │
│   (SSE consumer) │ ◄───── SSE stream ──────── │  + RAG context inject │
└─────────────────┘                            └──────────┬───────────┘
                                                          │ Anthropic SDK stream()
                                                          ▼
                                               ┌──────────────────────┐
                                               │   Claude API         │
                                               │  (claude-sonnet-4)   │
                                               └──────────────────────┘
```

## Getting Started

### Prerequisites
- Node.js 18+
- Anthropic API key → [console.anthropic.com](https://console.anthropic.com)

### Backend

```bash
cd backend
npm install
cp .env.example .env
# Add your ANTHROPIC_API_KEY to .env
npm run dev
```

### Frontend

```bash
cd frontend
npm install
npm start
```

Open [http://localhost:3000](http://localhost:3000)

## API

### `POST /api/review`

**Request body:**
```json
{
  "code": "string (required)",
  "language": "javascript",
  "context": "Payment service handling PCI data",
  "filename": "auth.service.js"
}
```

**Response:** `text/event-stream` with events:
```
data: {"type": "text", "text": "## 🔴 Critical Issues\n..."}
data: {"type": "done", "usage": {"input_tokens": 320, "output_tokens": 890}}
data: {"type": "error", "message": "..."}
```

## Built By

**Shiva Prasad Asigalla** — [github.com/ASP-01](https://github.com/ASP-01)
