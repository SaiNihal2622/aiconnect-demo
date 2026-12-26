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
        <div style={{ padding: 16, background: '#1f2937', color: '#fca5a5', borderRadius: 8, marginTop: 16 }}>
          AI Connect SDK Notice: {this.state.error}
        </div>
      );
    }
    return this.props.children;
  }
}

const createClientSafe = () => {
  try {
    return new AiConnect({ appName: 'AI Connect Developer Studio' });
  } catch {
    return null;
  }
};

const PRESETS = [
  {
    title: 'Explain BYOK Architecture',
    tag: 'Architecture',
    prompt: 'Explain how AI Connect lets a web app run AI chat using the visitor’s own ChatGPT, Claude, Gemini, or OpenRouter account without backend API keys.',
  },
  {
    title: 'Generate MCP Integration',
    tag: 'MCP + SDK',
    prompt: 'Show a concise TypeScript example of wiring an MCP tool server into @tensorpass/aiconnect-react.',
  },
  {
    title: 'Audit Security & Privacy',
    tag: 'Security',
    prompt: 'What are the security boundaries between the host page, the AI Wallet extension, and the model provider?',
  },
];

export default function App() {
  const [client] = useState(createClientSafe);
  const chatRef = useRef<AiModuleHandle>(null);
  const [activeTab, setActiveTab] = useState<'react' | 'node' | 'mcp'>('react');

  const snippets = {
    react: `import { AiConnectProvider, AiChatPanel } from '@tensorpass/aiconnect-react';\n\n<AiConnectProvider appName="DevWorkspace">\n  <AiChatPanel ref={chatRef} title="Ask AI" />\n</AiConnectProvider>`,
    node: `import { createAnthropic } from '@ai-sdk/anthropic';\nimport { AiConnect } from '@tensorpass/aiconnect';\n\nconst model = createAnthropic({ apiKey: 'aiwallet', fetch: AiConnect.fetch })('claude-sonnet-4-5');`,
    mcp: `// Connect any local or remote MCP server to expose tools\n// directly inside the visitor's AI Connect chat session.`,
  };

  const content = (
    <div style={{ minHeight: '100vh', background: '#0b0f17', color: '#e6edf3', fontFamily: 'system-ui, -apple-system, sans-serif', padding: '40px 24px' }}>
        <div style={{ maxWidth: 880, margin: '0 auto' }}>
          <div style={{ display: 'inline-block', padding: '4px 12px', borderRadius: 999, background: '#162032', color: '#58a6ff', fontSize: 12, fontWeight: 600, marginBottom: 14 }}>
            Built with @tensorpass/aiconnect-react
          </div>
          <h1 style={{ fontSize: 34, margin: '0 0 10px', letterSpacing: '-0.5px' }}>
            AI Connect Developer Studio
          </h1>
          <p style={{ color: '#8b949e', fontSize: 16, lineHeight: 1.6, margin: '0 0 28px' }}>
            A zero-backend BYOK (Bring Your Own Key) AI workspace. Visitors connect their own ChatGPT, Claude, Gemini, or OpenRouter account via AI Wallet—no server-side API keys required.
          </p>

          <h2 style={{ fontSize: 14, textTransform: 'uppercase', letterSpacing: 1, color: '#8b949e', marginBottom: 12 }}>
            One-Click Interactive Prompts
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 14, marginBottom: 32 }}>
            {PRESETS.map((p) => (
              <button
                key={p.title}
                onClick={() => chatRef.current?.ask(p.prompt)}
                style={{
                  textAlign: 'left',
                  background: '#111827',
                  border: '1px solid #1f2937',
                  borderRadius: 12,
                  padding: 16,
                  color: '#e6edf3',
                  cursor: 'pointer',
                }}
              >
                <div style={{ fontSize: 11, color: '#58a6ff', fontWeight: 600, marginBottom: 6 }}>{p.tag}</div>
                <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>{p.title}</div>
                <div style={{ fontSize: 12.5, color: '#8b949e', lineHeight: 1.45 }}>Click to run in AI Connect →</div>
              </button>
            ))}
          </div>

          <div style={{ background: '#111827', border: '1px solid #1f2937', borderRadius: 12, overflow: 'hidden' }}>
            <div style={{ display: 'flex', gap: 8, padding: '10px 14px', borderBottom: '1px solid #1f2937', background: '#0d1320' }}>
              {(['react', 'node', 'mcp'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 6,
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: 12.5,
                    fontWeight: 600,
                    background: activeTab === tab ? '#1f6feb' : 'transparent',
                    color: activeTab === tab ? '#fff' : '#8b949e',
                  }}
                >
                  {tab === 'react' ? 'React SDK' : tab === 'node' ? 'Vercel AI SDK' : 'MCP Tools'}
                </button>
              ))}
            </div>
            <pre style={{ margin: 0, padding: 18, fontSize: 13, lineHeight: 1.55, overflowX: 'auto', color: '#c9d1d9' }}>
              <code>{snippets[activeTab]}</code>
            </pre>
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
              title="AI Connect Studio"
              system="You are a senior SDK & AI Systems architect helping developers integrate @tensorpass/aiconnect. Be concise, technical, and provide copy-ready code."
            />
          </AiConnectProvider>
        </SdkErrorBoundary>
      )}
    </>
  );
}
