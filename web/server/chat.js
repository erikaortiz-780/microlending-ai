import { Router } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import { getMcpClient } from './mcpClient.js';
import { buildSystemPrompt } from '../src/lib/systemPrompt.js';
import { searchDrive, readDriveFile } from './googleDrive.js';
import { runCached } from './queryCache.js';

const router = Router();
let anthropic = null;
function getAnthropic() {
  if (!anthropic) anthropic = new Anthropic();
  return anthropic;
}

// ---------------------------------------------------------------------------
// POST /stream — Unified streaming loop. Tools available on every turn.
// Text streams live on the final turn; no redundant extra API call.
// ---------------------------------------------------------------------------
router.post('/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const send = (data) => res.write(`data: ${JSON.stringify(data)}\n\n`);

  try {
    const { messages } = req.body;
    const lastMsg = messages[messages.length - 1]?.content ?? '';
    const systemPrompt = buildSystemPrompt(lastMsg);

    const mcpClient = await getMcpClient();
    const { tools: mcpTools } = await mcpClient.listTools();
    const tools = mcpTools.map((t) => ({
      name: t.name,
      description: t.description,
      input_schema: t.inputSchema,
    }));

    // Add Google Drive tools when the user has authenticated
    const googleToken = req.session?.googleAccessToken ?? null;
    const driveTools = googleToken ? [
      {
        name: 'search_google_drive',
        description: "Search JUST's Google Drive for policy, procedure, and internal documents. Use driveId to scope to a specific shared drive. JUST Policies: 0AKcONQQJi17hUk9PVA | JUST Procedures: 0AIcqkLR903ClUk9PVA | JUST Internal: 0AC89jEc0ZXIXUk9PVA | Resources: 0AJ6_FMOMCLnMUk9PVA. NEVER use driveId 0AILoChkWtm3lUk9PVA (Loan Operations - archived).",
        input_schema: {
          type: 'object',
          properties: {
            query: { type: 'string', description: 'Search terms' },
            driveId: { type: 'string', description: 'Shared drive ID to scope the search (optional but recommended)' },
          },
          required: ['query'],
        },
      },
      {
        name: 'read_google_drive_file',
        description: 'Read the text content of a Google Drive file by its ID. Use fileId and mimeType from search results.',
        input_schema: {
          type: 'object',
          properties: {
            fileId: { type: 'string', description: 'Google Drive file ID' },
            mimeType: { type: 'string', description: 'MIME type from search results (e.g. application/vnd.google-apps.document)' },
          },
          required: ['fileId'],
        },
      },
    ] : [];

    const allTools = [...tools, ...driveTools];

    const conversationMessages = messages.map((m) => ({ role: m.role, content: m.content }));
    let rateLimitAttempts = 0;

    // Unified streaming loop — each turn uses messages.stream().
    // On tool-use turns: text is empty, tool_call events are sent to client.
    // On the final turn: text streams live, no additional API call needed.
    while (true) {
      let stopReason = null;
      const contentBlocks = {}; // indexed by content_block index

      let streamError = null;
      try {
        const stream = getAnthropic().messages.stream({
          model: 'claude-sonnet-4-6',
          max_tokens: 2048,
          system: systemPrompt,
          tools: allTools,
          messages: conversationMessages,
        });

        for await (const event of stream) {
          if (event.type === 'content_block_start') {
            const cb = event.content_block;
            if (cb.type === 'text') {
              contentBlocks[event.index] = { type: 'text', text: '' };
            } else if (cb.type === 'tool_use') {
              contentBlocks[event.index] = { type: 'tool_use', id: cb.id, name: cb.name, inputJson: '' };
              send({ type: 'tool_call', name: cb.name });
            }
          } else if (event.type === 'content_block_delta') {
            const block = contentBlocks[event.index];
            if (!block) continue;
            if (event.delta.type === 'text_delta') {
              block.text = (block.text ?? '') + event.delta.text;
              send({ type: 'text_chunk', content: event.delta.text });
            } else if (event.delta.type === 'input_json_delta') {
              block.inputJson = (block.inputJson ?? '') + event.delta.partial_json;
            }
          } else if (event.type === 'message_delta') {
            stopReason = event.delta.stop_reason;
          }
        }
      } catch (err) {
        streamError = err;
      }

      // Rate limit retry — resets block state and retries the same turn
      if (streamError?.status === 429 && rateLimitAttempts < 3) {
        rateLimitAttempts++;
        const delay = rateLimitAttempts * 10000;
        send({ type: 'rate_limit', retryIn: delay / 1000 });
        await new Promise((r) => setTimeout(r, delay));
        // Clear partial state so we retry cleanly
        Object.keys(contentBlocks).forEach((k) => delete contentBlocks[k]);
        stopReason = null;
        continue;
      }
      if (streamError) throw streamError;

      rateLimitAttempts = 0;

      // Final turn — text already streamed, we're done
      if (stopReason !== 'tool_use') break;

      // Tool-use turn — build assistant message and execute tools
      const blocks = Object.entries(contentBlocks)
        .sort(([a], [b]) => Number(a) - Number(b))
        .map(([, b]) => b);

      const assistantContent = blocks.map((b) => {
        if (b.type === 'text') return { type: 'text', text: b.text ?? '' };
        let input = {};
        try { input = JSON.parse(b.inputJson || '{}'); } catch { /* bad JSON from model */ }
        return { type: 'tool_use', id: b.id, name: b.name, input };
      });
      conversationMessages.push({ role: 'assistant', content: assistantContent });

      // Execute all tool calls in parallel — Drive tools handled locally, Salesforce via MCP
      const toolBlocks = blocks.filter((b) => b.type === 'tool_use');
      const toolResults = await Promise.all(
        toolBlocks.map(async (block) => {
          let input = {};
          try { input = JSON.parse(block.inputJson || '{}'); } catch { /* ignore */ }
          try {
            let resultText;

            if (block.name === 'search_google_drive') {
              const files = await searchDrive(googleToken, input.query, input.driveId);
              resultText = files.length === 0
                ? 'No documents found.'
                : files.map((f) => `ID: ${f.id} | Name: ${f.name} | Type: ${f.mimeType} | Modified: ${f.modifiedTime} | URL: ${f.webViewLink}`).join('\n');
            } else if (block.name === 'read_google_drive_file') {
              resultText = await readDriveFile(googleToken, input.fileId, input.mimeType ?? '');
            } else {
              // Cache run_soql_query results by their SOQL string for 5 min
              const cacheKey = block.name === 'run_soql_query'
                ? `soql:${input.query ?? ''}`
                : null;

              const callTool = () => mcpClient.callTool({ name: block.name, arguments: input })
                .then((result) => Array.isArray(result.content)
                  ? result.content.map((c) => c.text ?? JSON.stringify(c)).join('\n')
                  : JSON.stringify(result.content));

              resultText = cacheKey
                ? await runCached(cacheKey, callTool)
                : await callTool();
            }

            send({ type: 'tool_result', name: block.name });
            return { type: 'tool_result', tool_use_id: block.id, content: resultText };
          } catch (toolErr) {
            send({ type: 'tool_result', name: block.name, error: toolErr.message });
            return { type: 'tool_result', tool_use_id: block.id, content: `Error: ${toolErr.message}`, is_error: true };
          }
        })
      );

      conversationMessages.push({ role: 'user', content: toolResults });
    }

    send({ type: 'done' });
  } catch (err) {
    console.error('Chat stream error:', err);
    send({ type: 'error', message: err.message });
  } finally {
    res.end();
  }
});

// ---------------------------------------------------------------------------
// POST /summarize — Compresses long conversation history into 3 bullets.
// Uses Haiku for speed and low cost. Called by frontend when history >= 6 msgs.
// ---------------------------------------------------------------------------
router.post('/summarize', async (req, res) => {
  try {
    const { messages } = req.body;
    const conversationText = messages
      .map((m) => {
        const content = typeof m.content === 'string' ? m.content : JSON.stringify(m.content);
        return `${m.role === 'user' ? 'User' : 'Assistant'}: ${content}`;
      })
      .join('\n\n');

    const response = await getAnthropic().messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 256,
      messages: [{
        role: 'user',
        content: `Summarize this Salesforce data conversation in exactly 3 bullet points. Be specific — include numbers, object names (e.g. IvytekTestPkg__Loan__c), and field names mentioned. Format:\n• [fact]\n• [fact]\n• [fact]\n\nConversation:\n${conversationText}`,
      }],
    });

    res.json({ summary: response.content[0]?.text ?? '' });
  } catch (err) {
    console.error('Summarize error:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
