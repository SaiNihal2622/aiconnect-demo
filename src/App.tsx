import { Component, useRef, useState, type ReactNode } from 'react';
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
        <div style={{ padding: 16, background: '#1f2937', color: '#fca5a5', borderRadius: 8, margin: 16 }}>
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

const SAMPLE_SNIPPETS: Record<string, { label: string; code: string }> = {
  wcag: {
    label: 'WCAG Focus Guard (PR #1561)',
    code: `export function isObscuredByLayer(target: BoxRect, layer: BoxRect): boolean {
  if (layer.width <= 0 || layer.height <= 0) return false;
  return (
    target.left >= layer.left &&
    target.right <= layer.right &&
    target.top >= layer.top &&
    target.bottom <= layer.bottom
  );
}`,
  },
  api: {
    label: 'Node.js Retry Handler',
    code: `async function fetchWithRetry(url: string, retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch (err) {
      if (i === retries - 1) throw err;
    }
  }
}`,
  },
};

export default function App() {
  const [client] = useState(createClientSafe);
  const chatRef = useRef<AiModuleHandle>(null);
  const [code, setCode] = useState(SAMPLE_SNIPPETS.wcag.code);

  const runAction = (action: string) => {
    chatRef.current?.ask(`${action}\n\n\`\`\`ts\n${code}\n\`\`\``);
  };

  const content = (
    <div style={{ minHeight: '100vh', background: '#0b0f17', color: '#e6edf3', fontFamily: 'system-ui, -apple-system, sans-serif', padding: '36px 24px' }}>
      <div style={{ maxWidth: 920, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
          <div>
            <span style={{ display: 'inline-block', padding: '4px 10px', borderRadius: 999, background: '#162032', color: '#58a6ff', fontSize: 12, fontWeight: 600, marginBottom: 8 }}>
              Zero-Backend BYOK • Powered by @tensorpass/aiconnect-react
            </span>
            <h1 style={{ fontSize: 30, margin: 0, letterSpacing: '-0.4px' }}>AI Connect Code &amp; PR Reviewer</h1>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {Object.entries(SAMPLE_SNIPPETS).map(([key, item]) => (
              <button
                key={key}
                onClick={() => setCode(item.code)}
                style={{ padding: '7px 12px', borderRadius: 8, border: '1px solid #30363d', background: '#161b22', color: '#c9d1d9', cursor: 'pointer', fontSize: 12.5 }}
              >
                Load: {item.label}
              </button>
            ))}
          </div>
        </div>

        <p style={{ color: '#8b949e', fontSize: 15, lineHeight: 1.55, margin: '0 0 20px' }}>
          Paste any TypeScript, JavaScript, or Python snippet below and run an instant AI Code Review, Security Audit, or Unit Test generation using your own connected ChatGPT, Claude, Gemini, or OpenRouter account.
        </p>

        <textarea
          value={code}
          onChange={(e) => setCode(e.target.value)}
          spellCheck={false}
          style={{
            width: '100%',
            minHeight: 220,
            boxSizing: 'border-box',
            background: '#0d1117',
            color: '#c9d1d9',
            border: '1px solid #30363d',
            borderRadius: 10,
            padding: 16,
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 13.5,
            lineHeight: 1.5,
            marginBottom: 16,
          }}
        />

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button
            onClick={() => runAction('Review this code for bugs, edge cases, and maintainability. Be concise and actionable:')}
            style={{ padding: '10px 16px', borderRadius: 8, border: 'none', background: '#1f6feb', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
          >
            Run PR Code Review →
          </button>
          <button
            onClick={() => runAction('Perform a security and error-handling audit on this code:')}
            style={{ padding: '10px 16px', borderRadius: 8, border: '1px solid #30363d', background: '#161b22', color: '#e6edf3', fontWeight: 600, cursor: 'pointer' }}
          >
            Security &amp; Edge-Case Audit
          </button>
          <button
            onClick={() => runAction('Write clean unit tests covering happy paths and edge cases for this code:')}
            style={{ padding: '10px 16px', borderRadius: 8, border: '1px solid #30363d', background: '#161b22', color: '#e6edf3', fontWeight: 600, cursor: 'pointer' }}
          >
            Generate Unit Tests
          </button>
        </div>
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
