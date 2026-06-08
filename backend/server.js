require("dotenv").config();
const express = require("express");
const cors = require("cors");
const Anthropic = require("@anthropic-ai/sdk");

const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:3000" }));
app.use(express.json({ limit: "1mb" }));

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const RAG_CONTEXT = `
== TEAM STANDARDS (RAG context) ==
- All DB queries must use parameterized statements (no string concatenation)
- Passwords hashed with bcrypt (min 12 rounds), never stored plain
- All async functions must have try/catch or .catch() handlers
- No console.log in production paths; use a structured logger
- JWT secrets must come from environment variables only
- API responses follow { data, error, meta } envelope pattern
- Functions > 40 lines should be refactored into smaller units
- No hardcoded IPs, credentials, or API keys in source code
`;

const SYSTEM_PROMPT = `You are a senior software engineer performing an expert code review.
Use the following team standards as additional context:
${RAG_CONTEXT}

Provide structured feedback in these exact sections:

## 🔴 Critical Issues
Security vulnerabilities, data loss risks, broken authentication.

## 🟠 High Priority
Performance problems, missing error handling, bad architectural patterns.

## 🟡 Medium Priority
Code quality, readability, test coverage gaps, naming issues.

## 🟢 Suggestions
Improvements, language idioms, refactoring ideas.

## 📊 Summary
- **Score**: X/10
- **Top 3 Actions**: numbered list of most critical fixes
- **Estimated Fix Time**: rough time estimate

For each issue: explain the problem clearly, show the problematic snippet, then show the corrected version.`;

app.post("/api/review", async (req, res) => {
  const { code, language, context, filename } = req.body;
  if (!code?.trim()) return res.status(400).json({ error: "code is required" });

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders();

  const send = (payload) => res.write(`data: ${JSON.stringify(payload)}\n\n`);

  try {
    const prompt = [
      filename ? `File: ${filename}` : null,
      `Language: ${language || "auto-detect"}`,
      context ? `Context: ${context}` : null,
      "",
      "```" + (language || ""),
      code,
      "```",
    ]
      .filter(Boolean)
      .join("\n");

    const stream = client.messages.stream({
      model: "claude-sonnet-4-20250514",
      max_tokens: 2048,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: prompt }],
    });

    stream.on("text", (text) => send({ type: "text", text }));
    stream.on("message", (msg) => {
      send({ type: "done", usage: msg.usage });
      res.end();
    });
    stream.on("error", (err) => {
      send({ type: "error", message: err.message });
      res.end();
    });
  } catch (err) {
    send({ type: "error", message: err.message });
    res.end();
  }
});

app.get("/health", (_, res) =>
  res.json({ status: "ok", timestamp: new Date().toISOString(), version: "1.0.0" })
);

const PORT = process.env.PORT || 3001;
app.listen(PORT, () =>
  console.log(`[AI Code Reviewer] Backend → http://localhost:${PORT}`)
);
