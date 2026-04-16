import { useState, useCallback, useEffect } from 'react';
import ChatInterface from './components/ChatInterface.jsx';
import Dashboard from './components/Dashboard.jsx';
import { streamChat, streamCommand } from './hooks/useStreamChat.js';
import { prefetchDashboard } from './hooks/useDashboard.js';

export default function App() {
  const [tab, setTab] = useState('chat');
  const [displayMessages, setDisplayMessages] = useState([]);
  const [conversationHistory, setConversationHistory] = useState([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [currentToolCall, setCurrentToolCall] = useState(null);
  const [googleConnected, setGoogleConnected] = useState(null); // null = loading

  useEffect(() => {
    fetch('/auth/status', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => setGoogleConnected(d.googleConnected))
      .catch(() => setGoogleConnected(false));

    // Warm dashboard cache immediately — so switching to dashboard tab is instant
    prefetchDashboard();
  }, []);

  const sendMessage = useCallback(
    async (displayText, apiPrompt = null) => {
      if (isStreaming) return;

      // Compress history with Haiku when it gets long (every 6+ messages)
      let history = conversationHistory;
      if (history.length >= 6) {
        try {
          const r = await fetch('/api/chat/summarize', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ messages: history }),
          });
          if (r.ok) {
            const { summary } = await r.json();
            history = [
              { role: 'user', content: `[Previous conversation summary]\n${summary}` },
              { role: 'assistant', content: 'Understood, I have context from our earlier conversation.' },
              ...history.slice(-2),
            ];
            setConversationHistory(history);
          }
        } catch {
          // Summarization failed — proceed with full history
        }
      }

      const promptToSend = apiPrompt ?? displayText;
      const newHistory = [...history, { role: 'user', content: promptToSend }];
      const msgId = Date.now();

      setDisplayMessages((prev) => [
        ...prev,
        { role: 'user', content: displayText },
        { role: 'assistant', content: '', id: msgId, isStreaming: true },
      ]);
      setConversationHistory(newHistory);
      setIsStreaming(true);
      setCurrentToolCall(null);

      let fullText = '';

      await streamChat(newHistory, (event) => {
        if (event.type === 'rate_limit') {
          setCurrentToolCall(`Rate limit hit — retrying in ${event.retryIn}s…`);
        } else if (event.type === 'tool_call') {
          setCurrentToolCall(event.name);
        } else if (event.type === 'tool_result') {
          setCurrentToolCall(null);
        } else if (event.type === 'text_chunk') {
          fullText += event.content;
          setDisplayMessages((prev) =>
            prev.map((m) => (m.id === msgId ? { ...m, content: fullText } : m))
          );
        } else if (event.type === 'done') {
          setDisplayMessages((prev) =>
            prev.map((m) => (m.id === msgId ? { ...m, isStreaming: false } : m))
          );
          setConversationHistory((prev) => [
            ...prev,
            { role: 'assistant', content: fullText },
          ]);
          setIsStreaming(false);
          setCurrentToolCall(null);
        } else if (event.type === 'error') {
          setDisplayMessages((prev) =>
            prev.map((m) =>
              m.id === msgId
                ? { ...m, content: `Error: ${event.message}`, isStreaming: false, isError: true }
                : m
            )
          );
          setIsStreaming(false);
          setCurrentToolCall(null);
        }
      });
    },
    [isStreaming, conversationHistory]
  );

  // Fast path for slash commands: runs SOQL in parallel on backend, then one Claude format call.
  // Eliminates the tool-use round-trip that made commands slow (~7-9s → ~3-5s).
  const sendCommand = useCallback(
    async (cmd) => {
      if (isStreaming) return;

      const msgId = Date.now();
      setDisplayMessages((prev) => [
        ...prev,
        { role: 'user', content: cmd.name },
        { role: 'assistant', content: '', id: msgId, isStreaming: true },
      ]);
      setIsStreaming(true);
      setCurrentToolCall('Querying Salesforce…');

      let fullText = '';

      await streamCommand(cmd.queries, cmd.format, (event) => {
        if (event.type === 'querying') {
          setCurrentToolCall(`Querying Salesforce… (${event.count} queries)`);
        } else if (event.type === 'formatting') {
          setCurrentToolCall('Formatting results…');
        } else if (event.type === 'text_chunk') {
          setCurrentToolCall(null);
          fullText += event.content;
          setDisplayMessages((prev) =>
            prev.map((m) => (m.id === msgId ? { ...m, content: fullText } : m))
          );
        } else if (event.type === 'done') {
          setDisplayMessages((prev) =>
            prev.map((m) => (m.id === msgId ? { ...m, isStreaming: false } : m))
          );
          setConversationHistory((prev) => [
            ...prev,
            { role: 'user', content: cmd.name },
            { role: 'assistant', content: fullText },
          ]);
          setIsStreaming(false);
          setCurrentToolCall(null);
        } else if (event.type === 'error') {
          setDisplayMessages((prev) =>
            prev.map((m) =>
              m.id === msgId
                ? { ...m, content: `Error: ${event.message}`, isStreaming: false, isError: true }
                : m
            )
          );
          setIsStreaming(false);
          setCurrentToolCall(null);
        }
      });
    },
    [isStreaming]
  );

  const isDash = tab === 'dashboard';

  return (
    <div
      className="flex flex-col h-screen"
      style={{ background: isDash ? '#0A0A0F' : '#F9FAFB' }}
    >
      <header
        className="shrink-0 px-4 py-3 flex items-center justify-between"
        style={{
          background: isDash ? '#0D0D14' : 'white',
          borderBottom: isDash ? '1px solid #FFFFFF0A' : '1px solid #E5E7EB',
        }}
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: '#1B4F8A' }}>
            <span className="text-white text-sm font-bold">J</span>
          </div>
          <h1
            className="text-base font-semibold"
            style={{ color: isDash ? '#F5F5F7' : '#111827' }}
          >
            JUST Community AI Assistant
          </h1>
        </div>

        {/* Tab switcher */}
        <div
          className="flex items-center rounded-xl p-1 gap-1"
          style={{
            background: isDash ? '#13131A' : '#F3F4F6',
            border: isDash ? '1px solid #FFFFFF10' : '1px solid transparent',
          }}
        >
          {[
            { id: 'chat', label: '💬 Chat' },
            { id: 'dashboard', label: '📊 Dashboard' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className="px-4 py-1.5 rounded-lg text-sm font-medium transition-colors"
              style={{
                background: tab === t.id
                  ? isDash ? '#1B4F8A' : '#1B4F8A'
                  : 'transparent',
                color: tab === t.id
                  ? '#F5F5F7'
                  : isDash ? '#86868B' : '#6B7280',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {/* Google Drive connection banner */}
      {googleConnected === false && (
        <div
          className="shrink-0 flex items-center justify-between px-4 py-2 text-xs"
          style={{
            background: isDash ? '#1A1A24' : '#FFFBEB',
            borderBottom: isDash ? '1px solid #FFFFFF0A' : '1px solid #FDE68A',
            color: isDash ? '#86868B' : '#92400E',
          }}
        >
          <span>Connect Google Drive to enable policy lookups from JUST's P&P documents.</span>
          <a
            href="/auth/google"
            className="ml-4 shrink-0 font-medium px-3 py-1 rounded-lg transition-colors"
            style={{
              background: isDash ? '#1B4F8A22' : '#FEF3C7',
              color: isDash ? '#1B4F8A' : '#92400E',
              border: isDash ? '1px solid #1B4F8A44' : '1px solid #FDE68A',
              textDecoration: 'none',
            }}
          >
            Connect →
          </a>
        </div>
      )}

      {tab === 'chat' ? (
        <ChatInterface
          messages={displayMessages}
          isStreaming={isStreaming}
          currentToolCall={currentToolCall}
          onSendMessage={sendMessage}
          onSendCommand={sendCommand}
        />
      ) : (
        <Dashboard />
      )}
    </div>
  );
}
