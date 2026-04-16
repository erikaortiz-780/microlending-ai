import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

let client = null;

export async function getMcpClient() {
  if (client) return client;

  const transport = new StdioClientTransport({
    command: 'npx',
    args: ['-y', '@salesforce/mcp', '--orgs', 'microlending-prod', '--toolsets', 'data,core'],
    env: { ...process.env, PATH: process.env.PATH },
  });

  client = new Client(
    { name: 'microlending-web', version: '1.0.0' },
    { capabilities: {} }
  );

  await client.connect(transport);
  console.log('MCP client connected');
  return client;
}
