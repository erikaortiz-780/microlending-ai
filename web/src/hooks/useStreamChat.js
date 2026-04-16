async function consumeSSE(res, onEvent) {
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop();

    for (const part of parts) {
      if (part.startsWith('data: ')) {
        try {
          onEvent(JSON.parse(part.slice(6)));
        } catch {
          console.error('Failed to parse SSE event:', part);
        }
      }
    }
  }
}

export async function streamChat(messages, onEvent) {
  let res;
  try {
    res = await fetch('/api/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ messages }),
    });
  } catch (err) {
    onEvent({ type: 'error', message: `Network error: ${err.message}` });
    return;
  }

  if (!res.ok) {
    onEvent({ type: 'error', message: `Server error: ${res.status} ${res.statusText}` });
    return;
  }

  await consumeSSE(res, onEvent);
}

// Slash command fast path: runs SOQL queries in parallel on the backend,
// then streams Claude to format the pre-fetched data. No tool-use round-trip.
export async function streamCommand(queries, format, onEvent) {
  let res;
  try {
    res = await fetch('/api/chat/command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ queries, format }),
    });
  } catch (err) {
    onEvent({ type: 'error', message: `Network error: ${err.message}` });
    return;
  }

  if (!res.ok) {
    onEvent({ type: 'error', message: `Server error: ${res.status} ${res.statusText}` });
    return;
  }

  await consumeSSE(res, onEvent);
}
