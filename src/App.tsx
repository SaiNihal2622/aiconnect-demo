import { AiConnectProvider, AiChatPanel } from '@tensorpass/aiconnect-react';
import '@tensorpass/aiconnect-react/styles.css';

export default function App() {
  return (
    <AiConnectProvider
      appName="DevDocs Assistant"
      instructions="You are a concise developer documentation assistant. Answer questions clearly with code examples when helpful."
    >
      <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 720, margin: '48px auto', padding: '0 20px' }}>
        <h1>AI Connect Demo — Developer Docs Assistant</h1>
        <p>
          Built with <code>@tensorpass/aiconnect-react</code>. Visitors can connect their own ChatGPT, Claude,
          Gemini, or OpenRouter account via AI Wallet and ask questions in the side panel.
        </p>
      </main>
      <AiChatPanel title="Ask DevDocs AI" />
    </AiConnectProvider>
  );
}
