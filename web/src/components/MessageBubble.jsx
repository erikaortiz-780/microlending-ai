import { useState } from 'react';

function FeedbackForm({ messageContent, onDismiss }) {
  const [text, setText] = useState('');
  const [status, setStatus] = useState('idle'); // idle | sending | done

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setStatus('sending');
    try {
      await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: messageContent, feedback: text }),
      });
      setStatus('done');
      setTimeout(onDismiss, 1200);
    } catch {
      setStatus('idle');
    }
  };

  if (status === 'done') {
    return <p className="text-xs text-gray-400 mt-2 italic">Thanks — feedback saved.</p>;
  }

  return (
    <form onSubmit={handleSubmit} className="mt-2 flex flex-col gap-1.5">
      <input
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="What was wrong?"
        className="w-full text-xs border border-gray-200 rounded-lg px-2.5 py-1.5 outline-none focus:border-indigo-400 text-gray-700 bg-gray-50"
      />
      <div className="flex gap-1.5">
        <button
          type="submit"
          disabled={!text.trim() || status === 'sending'}
          className="text-xs px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-medium disabled:opacity-40"
        >
          {status === 'sending' ? 'Saving…' : 'Submit'}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs px-2.5 py-1 rounded-lg text-gray-400 hover:text-gray-600"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function MessageBubble({ message }) {
  const isUser = message.role === 'user';
  const isEmpty = !message.content && message.isStreaming;
  const [showFeedback, setShowFeedback] = useState(false);

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      {!isUser && (
        <div className="w-7 h-7 rounded-full bg-indigo-600 flex items-center justify-center text-white text-xs font-bold mr-2 mt-1 shrink-0">
          J
        </div>
      )}

      <div className="flex flex-col max-w-[75%]">
        <div
          className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
            isUser
              ? 'bg-indigo-600 text-white rounded-br-sm'
              : message.isError
              ? 'bg-red-50 text-red-700 border border-red-200 rounded-bl-sm'
              : 'bg-white text-gray-800 shadow-sm border border-gray-100 rounded-bl-sm'
          }`}
        >
          {isEmpty ? (
            <span className="flex gap-1 items-center h-4">
              <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:0ms]" />
              <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:150ms]" />
              <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce [animation-delay:300ms]" />
            </span>
          ) : (
            <span className="whitespace-pre-wrap">{message.content}</span>
          )}
          {message.isStreaming && message.content && (
            <span className="inline-block w-0.5 h-4 bg-gray-400 animate-pulse ml-0.5 align-text-bottom" />
          )}
        </div>

        {/* Thumbs down — only on completed assistant messages */}
        {!isUser && !message.isStreaming && message.content && (
          <div className="mt-1 ml-1">
            {!showFeedback ? (
              <button
                onClick={() => setShowFeedback(true)}
                title="Flag this response"
                className="text-gray-300 hover:text-gray-500 transition-colors text-sm leading-none"
              >
                👎
              </button>
            ) : (
              <FeedbackForm
                messageContent={message.content}
                onDismiss={() => setShowFeedback(false)}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
