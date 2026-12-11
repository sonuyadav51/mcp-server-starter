// Builds one MCP server instance for one caller. The HTTP entry point creates one per request
// (stateless), the stdio entry point creates one per connection.
import { McpServer } from '@modelcontextprotocol/server';
import type { TicketStore } from './store.js';
import { registerTicketTools } from './tools/tickets.js';

export const SERVER_INFO = { name: 'mcp-server-starter', version: '0.1.0' };

export function createServer(opts: { store: TicketStore; caller: string }): McpServer {
  const server = new McpServer(SERVER_INFO, {
    capabilities: { tools: {} },
    instructions:
      'Support ticket tools. Use find_tickets to search, get_ticket for details, add_note to record work, and close_ticket (preview first, then confirm) to close.',
  });
  registerTicketTools(server, opts.store, opts.caller);
  return server;
}
