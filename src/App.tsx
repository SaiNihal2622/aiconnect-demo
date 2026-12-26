import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AiConnect } from '@tensorpass/aiconnect';
import { AiConnectProvider, AiChatPanel, type AiModuleHandle } from '@tensorpass/aiconnect-react';
import '@tensorpass/aiconnect-react/styles.css';

class SdkErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(err: Error) {
    return { error: err.message };
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 14, background: '#1f2937', color: '#fca5a5', borderRadius: 8, margin: 16 }}>
          AI Connect SDK Notice: {this.state.error}
        </div>
      );
    }
    return this.props.children;
  }
}

const createClientSafe = () => {
  try {
    return new AiConnect({ appName: 'AI Connect Code & PR Reviewer' });
  } catch {
    return null;
  }
};

interface CodeFile {
  name: string;
  lang: string;
  code: string;
}

const INITIAL_FILES: Record<string, CodeFile> = {
  wcag: {
    name: 'obscuredFocus.ts',
    lang: 'TypeScript',
    code: `export interface BoxRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
}

export function isObscuredByLayer(target: BoxRect, layer: BoxRect): boolean {
  if (layer.width <= 0 || layer.height <= 0) return false;
  if (target.width <= 0 && target.height <= 0) return false;
  return (
    target.left >= layer.left &&
    target.right <= layer.right &&
    target.top >= layer.top &&
    target.bottom <= layer.bottom
  );
}`,
  },
  retry: {
    name: 'retryHandler.ts',
    lang: 'TypeScript',
    code: `export async function fetchWithBackoff(url: string, maxRetries = 3) {
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
      if (res.status < 500 && res.status !== 429) {
        throw new Error(\`HTTP \${res.status}: non-retryable\`);
      }
    } catch (err) {
      if (attempt === maxRetries - 1) throw err;
    }
    await new Promise((r) => setTimeout(r, 200 * 2 ** attempt));
  }
}`,
  },
  css: {
    name: 'conversation.css',
    lang: 'CSS',
    code: `.aic-account-name {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

@container aic-head (max-width: 300px) {
  .aic-account-lead {
    display: none;
  }
}`,
  },
};

interface ReviewLog {
  id: string;
  file: string;
  action: string;
  score: number;
  at: string;
}

function analyzeCode(src: string) {
  const lines = src.split('\n').length;
  const chars = src.length;
  const functions = (src.match(/\bfunction\b|=>/g) || []).length;
  const branches = (src.match(/\b(if|else|for|while|switch|catch)\b/g) || []).length;
  const warnings: string[] = [];
  if (/\beval\s*\(/.test(src)) warnings.push('Avoid eval() — code injection risk');
  if (/innerHTML\s*=/.test(src)) warnings.push('Direct innerHTML assignment — XSS risk');
  if (/console\.log\s*\(/.test(src)) warnings.push('Remove debug console.log statements');
  if (/TODO|FIXME/.test(src)) warnings.push('Unresolved TODO/FIXME comments');
  if (/fetch\s*\(/.test(src) && !/try\s*\{/.test(src)) warnings.push('fetch() without try/catch');
  const score = Math.max(35, 100 - warnings.length * 15);
  return { lines, chars, functions, branches, warnings, score };
}

export default function App() {
  const [client] = useState(createClientSafe);
  const chatRef = useRef<AiModuleHandle>(null);
  const [files, setFiles] = useState<Record<string, CodeFile>>(INITIAL_FILES);
  const [activeKey, setActiveKey] = useState<string>('wcag');
  const [githubUrl, setGithubUrl] = useState('https://raw.githubusercontent.com/SaiNihal2622/aiconnect-demo/master/src/App.tsx');
  const [loadingGh, setLoadingGh] = useState(false);
  const [ghError, setGhError] = useState<string | null>(null);
  const [history, setHistory] = useState<ReviewLog[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('aic_review_history') || '[]');
    } catch {
      return [];
    }
  });

  const activeFile = files[activeKey] ?? files.wcag;
  const stats = useMemo(() => analyzeCode(activeFile.code), [activeFile.code]);

  useEffect(() => {
    try {
      localStorage.setItem('aic_review_history', JSON.stringify(history.slice(0, 12)));
    } catch {
      // ignore storage errors
    }
  }, [history]);

  const updateCode = (next: string) => {
    setFiles((prev) => ({
      ...prev,
      [activeKey]: { ...prev[activeKey], code: next },
    }));
  };

  const loadFromGitHub = async () => {
    setGhError(null);
    setLoadingGh(true);
    try {
      let rawUrl = githubUrl.trim();
      if (rawUrl.includes('github.com') && rawUrl.includes('/blob/')) {
        rawUrl = rawUrl.replace('https://github.com/', 'https://raw.githubusercontent.com/').replace('/blob/', '/');
      }
      const res = await fetch(rawUrl);
      if (!res.ok) throw new Error(`HTTP ${res.status} fetching file`);
      const text = await res.text();
      const name = rawUrl.split('/').pop() || 'fetched.ts';
      const key = `gh_${Date.now()}`;
      setFiles((prev) => ({ ...prev, [key]: { name, lang: 'Fetched', code: text } }));
      setActiveKey(key);
    } catch (err) {
      setGhError(err instanceof Error ? err.message : 'Failed to fetch GitHub file');
    } finally {
      setLoadingGh(false);
    }
  };

  const runAction = (label: string, promptPrefix: string) => {
    setHistory((prev) => [
      { id: String(Date.now()), file: activeFile.name, action: label, score: stats.score, at: new Date().toLocaleTimeString() },
      ...prev,
    ]);
    chatRef.current?.ask(`${promptPrefix}\n\nFile: ${activeFile.name}\n\`\`\`\n${activeFile.code}\n\`\`\``);
  };

  const copyMarkdownReport = () => {
    const md = `# Code Review Report: ${activeFile.name}\n- **Lines:** ${stats.lines}\n- **Functions:** ${stats.functions}\n- **Branches:** ${stats.branches}\n- **Static Score:** ${stats.score}/100\n- **Warnings:** ${stats.warnings.length ? stats.warnings.join('; ') : 'None'}\n`;
    navigator.clipboard?.writeText(md);
  };

  const content = (
    <div style={{ minHeight: '100vh', background: '#0b0f17', color: '#e6edf3', fontFamily: 'system-ui, -apple-system, sans-serif', padding: '28px 24px' }}>
      <div style={{ maxWidth: 1020, margin: '0 auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
          <div>
            <span style={{ display: 'inline-block', padding: '4px 10px', borderRadius: 999, background: '#162032', color: '#58a6ff', fontSize: 12, fontWeight: 600, marginBottom: 8 }}>
              Zero-Backend BYOK • @tensorpass/aiconnect-react
            </span>
            <h1 style={{ fontSize: 28, margin: 0 }}>AI Connect Code &amp; PR Reviewer</h1>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ padding: '6px 11px', borderRadius: 8, background: '#111827', border: '1px solid #1f2937', fontSize: 12.5 }}>
              Lines: <strong>{stats.lines}</strong>
            </span>
            <span style={{ padding: '6px 11px', borderRadius: 8, background: '#111827', border: '1px solid #1f2937', fontSize: 12.5 }}>
              Funcs: <strong>{stats.functions}</strong>
            </span>
            <span style={{ padding: '6px 11px', borderRadius: 8, background: '#111827', border: '1px solid #1f2937', fontSize: 12.5 }}>
              Score: <strong style={{ color: stats.score >= 85 ? '#3fb950' : '#d29922' }}>{stats.score}/100</strong>
            </span>
            <button
              onClick={copyMarkdownReport}
              style={{ padding: '6px 12px', borderRadius: 8, border: '1px solid #30363d', background: '#161b22', color: '#c9d1d9', cursor: 'pointer', fontSize: 12.5 }}
            >
              Copy MD Report
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
          <input
            value={githubUrl}
            onChange={(e) => setGithubUrl(e.target.value)}
            placeholder="Paste any public GitHub file URL..."
            style={{
              flex: 1,
              minWidth: 260,
              padding: '8px 12px',
              borderRadius: 8,
              border: '1px solid #30363d',
              background: '#0d1117',
              color: '#e6edf3',
              fontSize: 13,
            }}
          />
          <button
            onClick={loadFromGitHub}
            disabled={loadingGh}
            style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid #30363d', background: '#21262d', color: '#e6edf3', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}
          >
            {loadingGh ? 'Fetching...' : 'Fetch GitHub File'}
          </button>
        </div>
        {ghError && <div style={{ color: '#f87171', fontSize: 12.5, marginBottom: 10 }}>{ghError}</div>}

        <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          {Object.entries(files).map(([key, file]) => (
            <button
              key={key}
              onClick={() => setActiveKey(key)}
              style={{
                padding: '7px 14px',
                borderRadius: 8,
                border: '1px solid #30363d',
                background: activeKey === key ? '#1f6feb' : '#161b22',
                color: activeKey === key ? '#fff' : '#c9d1d9',
                cursor: 'pointer',
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              {file.name}
            </button>
          ))}
        </div>

        <textarea
          value={activeFile.code}
          onChange={(e) => updateCode(e.target.value)}
          spellCheck={false}
          style={{
            width: '100%',
            minHeight: 260,
            boxSizing: 'border-box',
            background: '#0d1117',
            color: '#c9d1d9',
            border: '1px solid #30363d',
            borderRadius: 10,
            padding: 16,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 13.5,
            lineHeight: 1.5,
            marginBottom: 14,
          }}
        />

        {stats.warnings.length > 0 && (
          <div style={{ padding: '10px 14px', background: '#2b1d12', border: '1px solid #6e4219', borderRadius: 8, marginBottom: 14, fontSize: 13, color: '#f0b464' }}>
            Static Checks: {stats.warnings.join(' • ')}
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 24 }}>
          <button
            onClick={() => runAction('PR Code Review', 'Review this code for bugs, edge cases, and maintainability:')}
            style={{ padding: '10px 16px', borderRadius: 8, border: 'none', background: '#1f6feb', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
          >
            Run PR Code Review →
          </button>
          <button
            onClick={() => runAction('Security Audit', 'Perform a security and error-handling audit on this code:')}
            style={{ padding: '10px 16px', borderRadius: 8, border: '1px solid #30363d', background: '#161b22', color: '#e6edf3', fontWeight: 600, cursor: 'pointer' }}
          >
            Security &amp; Edge-Case Audit
          </button>
          <button
            onClick={() => runAction('Unit Tests', 'Write clean unit tests covering happy paths and edge cases:')}
            style={{ padding: '10px 16px', borderRadius: 8, border: '1px solid #30363d', background: '#161b22', color: '#e6edf3', fontWeight: 600, cursor: 'pointer' }}
          >
            Generate Unit Tests
          </button>
          <button
            onClick={() => runAction('Refactor', 'Refactor this code to be cleaner, modular, and well-typed:')}
            style={{ padding: '10px 16px', borderRadius: 8, border: '1px solid #30363d', background: '#161b22', color: '#e6edf3', fontWeight: 600, cursor: 'pointer' }}
          >
            Refactor &amp; Simplify
          </button>
        </div>

        {history.length > 0 && (
          <div style={{ background: '#111827', border: '1px solid #1f2937', borderRadius: 10, padding: 14 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#8b949e', textTransform: 'uppercase', marginBottom: 8 }}>
              Recent Review Runs
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {history.slice(0, 5).map((h) => (
                <div key={h.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#c9d1d9' }}>
                  <span><strong>{h.action}</strong> on <code>{h.file}</code></span>
                  <span style={{ color: '#8b949e' }}>Score {h.score}/100 • {h.at}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {content}
      {client && (
        <SdkErrorBoundary>
          <AiConnectProvider client={client}>
            <AiChatPanel
              ref={chatRef}
              title="AI Code Reviewer"
              system="You are a senior Staff Software Engineer performing concise, high-signal code reviews, security audits, and unit test generation."
            />
          </AiConnectProvider>
        </SdkErrorBoundary>
      )}
    </>
  );
}
