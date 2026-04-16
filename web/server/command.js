import { Router } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import { getMcpClient } from './mcpClient.js';
import { systemPrompts } from './systemPrompts.js';

const router = Router();
let anthropic = null;
function getAnthropic() {
  if (!anthropic) anthropic = new Anthropic();
  return anthropic;
}

async function runQuery(client, soql) {
  try {
    const result = await client.callTool({
      name: 'run_soql_query',
      arguments: { query: soql, usernameOrAlias: 'microlending-prod', directory: process.cwd() },
    });
    const text = Array.isArray(result.content)
      ? result.content.map((c) => c.text ?? '').join('')
      : String(result.content ?? '');
    const jsonStart = text.indexOf('{');
    if (jsonStart === -1) return { records: [] };
    return JSON.parse(text.slice(jsonStart));
  } catch {
    return { records: [] };
  }
}

// POST /api/chat/command
// Body: { queries: [{label, soql}], format: string }
// Runs all queries in parallel, embeds results, streams Claude to format.
// No tool-use round-trip — 1 MCP batch + 1 Claude streaming call.
router.post('/', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const sendEvent = (data) => res.write(`data: ${JSON.stringify(data)}\n\n`);

  try {
    const { queries, format } = req.body;
    if (!Array.isArray(queries) || !queries.length || !format) {
      sendEvent({ type: 'error', message: 'Missing queries or format' });
      return;
    }

    const client = await getMcpClient();

    // Run all queries in parallel — this is the key speedup vs the old sequential tool-use loop
    sendEvent({ type: 'querying', count: queries.length });
    const results = await Promise.all(
      queries.map(async ({ label, soql }) => {
        const result = await runQuery(client, soql);
        return { label, records: result.records ?? [] };
      })
    );
    sendEvent({ type: 'formatting' });

    // Embed raw results in the user message so Claude just formats, never queries
    const dataBlock = results
      .map(({ label, records }) => `### ${label}\n${JSON.stringify(records, null, 2)}`)
      .join('\n\n');

    const userMessage = `Salesforce data (live query results):\n\n${dataBlock}\n\n---\n${format}`;

    // Single streaming Claude call — no tools param so no tool-use is possible
    const stream = getAnthropic().messages.stream({
      model: 'claude-sonnet-4-6',
      max_tokens: 2048,
      system: systemPrompts.commandFormat,
      messages: [{ role: 'user', content: userMessage }],
    });

    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta?.type === 'text_delta') {
        sendEvent({ type: 'text_chunk', content: event.delta.text });
      }
    }

    sendEvent({ type: 'done' });
  } catch (err) {
    console.error('Command error:', err);
    sendEvent({ type: 'error', message: err.message });
  } finally {
    res.end();
  }
});

export default router;
