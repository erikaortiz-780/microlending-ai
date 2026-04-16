import { useState, useEffect, useRef } from 'react';
import MessageBubble from './MessageBubble.jsx';
import ToolCallIndicator from './ToolCallIndicator.jsx';
import SlashCommandMenu from './SlashCommandMenu.jsx';
import { COMMANDS } from '../commands.js';

export default function ChatInterface({ messages, isStreaming, currentToolCall, onSendMessage, onSendCommand }) {
  const [input, setInput] = useState('');
  const [showCommandMenu, setShowCommandMenu] = useState(false);
  const [selectedCommandIdx, setSelectedCommandIdx] = useState(0);
  const bottomRef = useRef(null);
  const textareaRef = useRef(null);

  const filteredCommands = input.startsWith('/')
    ? COMMANDS.filter((c) => c.name.startsWith(input.toLowerCase()))
    : [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, currentToolCall]);

  const handleCommandSelect = (cmd) => {
    setInput('');
    setShowCommandMenu(false);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
    onSendCommand(cmd);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    onSendMessage(trimmed);
    setInput('');
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  };

  const handleKeyDown = (e) => {
    if (showCommandMenu) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedCommandIdx((i) => (i + 1) % filteredCommands.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedCommandIdx((i) => (i - 1 + filteredCommands.length) % filteredCommands.length);
      } else if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        if (filteredCommands[selectedCommandIdx]) {
          handleCommandSelect(filteredCommands[selectedCommandIdx]);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setShowCommandMenu(false);
      }
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleInputChange = (e) => {
    const value = e.target.value;
    setInput(value);
    // Auto-resize textarea
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;

    if (value.startsWith('/')) {
      setShowCommandMenu(true);
      setSelectedCommandIdx(0);
    } else {
      setShowCommandMenu(false);
    }
  };

  return (
    <div className="flex flex-col flex-1 overflow-hidden">
      {/* Message list */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center text-gray-400 gap-3 mt-8">
            <div className="w-12 h-12 bg-indigo-100 rounded-2xl flex items-center justify-center">
              <span className="text-indigo-600 text-xl font-bold">J</span>
            </div>
            <div>
              <p className="font-medium text-gray-500">Ask about your Salesforce data</p>
              <p className="text-sm mt-1">Type <span className="font-mono text-indigo-600">/</span> to browse commands, or ask a question</p>
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <MessageBubble key={msg.id ?? i} message={msg} />
        ))}

        {currentToolCall && (
          <div className="flex justify-start">
            <div className="ml-9">
              <ToolCallIndicator toolName={currentToolCall} />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input area */}
      <div className="border-t border-gray-200 bg-white p-4 shrink-0">
        <div className="relative">
          {showCommandMenu && (
            <SlashCommandMenu
              commands={filteredCommands}
              selectedIdx={selectedCommandIdx}
              onSelect={handleCommandSelect}
            />
          )}
          <form onSubmit={handleSubmit} className="flex items-end gap-3">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="Type / for commands, or ask a question... (Enter to send)"
              className="flex-1 resize-none rounded-xl border border-gray-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent placeholder-gray-400 min-h-[44px]"
              rows={1}
              disabled={isStreaming}
            />
            <button
              type="submit"
              disabled={isStreaming || !input.trim()}
              className="px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
            >
              {isStreaming ? (
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Wait
                </span>
              ) : (
                'Send'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
