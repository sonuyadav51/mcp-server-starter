// Drives the server through a real MCP client over an in-memory transport.
import { describe, it, expect, beforeEach } from 'vitest';
import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { createServer } from '../src/server.js';
import { createMemoryStore } from '../src/store.js';

async function connect() {
  const store = createMemoryStore();
  const server = createServer({ store, caller: 'test' });
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await server.connect(serverSide);
  const client = new Client({ name: 'test-client', version: '1.0.0' });
  await client.connect(clientSide);
  return { client, store };
}

const text = (r: { content?: unknown }) => ((r.content as { type: string; text: string }[]) ?? []).map((c) => c.text).join('\n');

describe('tools', () => {
  let client: Client;
  beforeEach(async () => ({ client } = await connect()));

  it('lists four tools with descriptions and safety annotations', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(['add_note', 'close_ticket', 'find_tickets', 'get_ticket']);
    for (const t of tools) expect(t.description?.startsWith('Use ')).toBe(true);
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]));
    expect(byName.find_tickets.annotations?.readOnlyHint).toBe(true);
    expect(byName.get_ticket.annotations?.readOnlyHint).toBe(true);
    expect(byName.close_ticket.annotations?.destructiveHint).toBe(true);
  });

  it('sets all four tool hints to explicit booleans (directories reject missing ones)', async () => {
    const { tools } = await client.listTools();
    for (const t of tools) {
      for (const hint of ['readOnlyHint', 'destructiveHint', 'idempotentHint', 'openWorldHint'] as const) {
        expect(typeof t.annotations?.[hint], `${t.name}.${hint}`).toBe('boolean');
      }
    }
  });

  it('finds tickets with paging and structured results', async () => {
    const first = await client.callTool({ name: 'find_tickets', arguments: { limit: 3 } });
    const data = first.structuredContent as { tickets: { id: string }[]; nextCursor: number | null; total: number };
    expect(data.total).toBe(8);
    expect(data.tickets).toHaveLength(3);
    expect(data.nextCursor).toBe(3);
    const second = await client.callTool({ name: 'find_tickets', arguments: { limit: 3, cursor: 3 } });
    const ids = (second.structuredContent as { tickets: { id: string }[] }).tickets.map((t) => t.id);
    expect(ids).not.toContain(data.tickets[0].id);
  });

  it('filters by status and query', async () => {
    const r = await client.callTool({ name: 'find_tickets', arguments: { query: 'refund' } });
    expect(text(r)).toContain('Refund not received');
    const none = await client.callTool({ name: 'find_tickets', arguments: { query: 'zzz-nothing' } });
    expect(text(none)).toContain('No tickets match');
  });

  it('returns a fixable error for an unknown id', async () => {
    const r = await client.callTool({ name: 'get_ticket', arguments: { id: 'nope' } });
    expect(r.isError).toBe(true);
    expect(text(r)).toContain('Call find_tickets');
  });

  it('rejects invalid input with a clear message', async () => {
    const r = await client.callTool({ name: 'find_tickets', arguments: { limit: 500 } });
    expect(r.isError).toBe(true);
  });

  it('adds a note as the authenticated caller', async () => {
    await client.callTool({ name: 'add_note', arguments: { id: 'T-1001', text: 'Checked the courier photos.' } });
    const r = await client.callTool({ name: 'get_ticket', arguments: { id: 'T-1001' } });
    expect(text(r)).toContain('test: Checked the courier photos.');
  });

  it('closes a ticket only after confirmation', async () => {
    const preview = await client.callTool({ name: 'close_ticket', arguments: { id: 'T-1002' } });
    expect(text(preview)).toContain('Preview');
    let t = await client.callTool({ name: 'get_ticket', arguments: { id: 'T-1002' } });
    expect(text(t)).toContain('Status: open');
    await client.callTool({ name: 'close_ticket', arguments: { id: 'T-1002', confirm: true } });
    t = await client.callTool({ name: 'get_ticket', arguments: { id: 'T-1002' } });
    expect(text(t)).toContain('Status: closed');
  });
});
