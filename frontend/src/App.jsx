import { useState, useRef } from "react";
import ReactMarkdown from "react-markdown";
import "./App.css";

const LANGUAGES = [
  "javascript","typescript","python","java","go",
  "rust","c++","ruby","php","swift","kotlin","c#"
];

const SAMPLE_CODE = `// ⚠️ This code has several issues — try reviewing it!
async function loginUser(email, password) {
  const query = "SELECT * FROM users WHERE email = '" + email + "'";
  const user = await db.query(query);

  if (user && user.password === password) {
    const token = jwt.sign({ id: user.id }, "mysecretkey123");
    console.log("User logged in: " + email);
    return { token, user };
  }
  return null;
}

async function getAllUsers() {
  const users = await db.query("SELECT * FROM users");
  return users;
}`;

const API_BASE = process.env.REACT_APP_API_URL || "http://localhost:3001";

export default function App() {
  const [code, setCode]         = useState(SAMPLE_CODE);
  const [language, setLanguage] = useState("javascript");
  const [context, setContext]   = useState("");
  const [filename, setFilename] = useState("");
  const [review, setReview]     = useState("");
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState("");
  const [usage, setUsage]       = useState(null);
  const abortRef                = useRef(null);

  const startReview = async () => {
    if (!code.trim()) return;
    setReview(""); setError(""); setUsage(null); setLoading(true);
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();

    try {
      const res = await fetch(`${API_BASE}/api/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, language, context, filename }),
        signal: abortRef.current.signal,
      });

      if (!res.ok) throw new Error(`Server error ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const lines = decoder.decode(value).split("\n");
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const evt = JSON.parse(line.slice(6));
            if (evt.type === "text")  setReview(p => p + evt.text);
            if (evt.type === "done")  { setLoading(false); setUsage(evt.usage); }
            if (evt.type === "error") { setError(evt.message); setLoading(false); }
          } catch {}
        }
      }
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const stopReview = () => {
    abortRef.current?.abort();
    setLoading(false);
  };

  const clearAll = () => {
    setReview(""); setError(""); setUsage(null);
  };

  return (
    <div className="app">
      {/* ── HEADER ── */}
      <header className="header">
        <div className="logo">
          <span className="logo-icon">⚙</span>
          <span className="logo-text">AI Code Reviewer</span>
          <span className="logo-badge">Claude + RAG + SSE</span>
        </div>
        <div className="header-right">
          {usage && (
            <span className="usage-pill">
              {usage.input_tokens} in · {usage.output_tokens} out
            </span>
          )}
        </div>
      </header>

      {/* ── TOOLBAR ── */}
      <div className="toolbar">
        <input
          className="toolbar-input"
          value={filename}
          onChange={e => setFilename(e.target.value)}
          placeholder="filename.js (optional)"
        />
        <select className="select" value={language} onChange={e => setLanguage(e.target.value)}>
          {LANGUAGES.map(l => <option key={l} value={l}>{l}</option>)}
        </select>
        <input
          className="toolbar-input context"
          value={context}
          onChange={e => setContext(e.target.value)}
          placeholder="Context: e.g. 'Payment service handling PCI data'"
        />
        <div className="toolbar-actions">
          {loading
            ? <button className="btn btn-stop" onClick={stopReview}>⏹ Stop</button>
            : <button className="btn btn-review" onClick={startReview} disabled={!code.trim()}>▶ Review Code</button>
          }
          {review && <button className="btn btn-ghost" onClick={clearAll}>Clear</button>}
        </div>
      </div>

      {/* ── PANELS ── */}
      <main className="panels">
        {/* Code Input */}
        <div className="panel">
          <div className="panel-label">CODE INPUT</div>
          <textarea
            className="code-editor"
            value={code}
            onChange={e => setCode(e.target.value)}
            placeholder="Paste your code here..."
            spellCheck={false}
          />
        </div>

        {/* Review Output */}
        <div className="panel">
          <div className="panel-label">REVIEW OUTPUT {loading && <span className="live-dot">● LIVE</span>}</div>
          <div className="review-output">
            {!review && !loading && !error && (
              <div className="empty-state">
                <div className="empty-icon">🔍</div>
                <h3>Ready to review</h3>
                <p>Paste your code on the left, set the language and optional context, then click <strong>Review Code</strong>.</p>
                <p className="sub">The AI checks for security flaws, performance issues, code quality, and best-practice violations — streamed live token by token.</p>
              </div>
            )}
            {loading && !review && (
              <div className="loading-state">
                <div className="spinner" />
                <span>Analyzing your code with Claude...</span>
              </div>
            )}
            {error && <div className="error-box">❌ {error}</div>}
            {review && (
              <div className="markdown-body">
                <ReactMarkdown>{review}</ReactMarkdown>
                {loading && <span className="cursor-blink">▋</span>}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
