// The example tools. They follow the rules from the README:
// - named after jobs, not endpoints; few of them
// - descriptions say when to use the tool and what comes back
// - typed inputs with examples; validation errors the model can act on
// - compact results with ids and paging
// - read tools are marked readOnly; the destructive tool needs an explicit confirmation step
import * as z from 'zod/v4';
import type { McpServer } from '@modelcontextprotocol/server';
import type { TicketStore, Ticket } from '../store.js';
import { ok, fixable } from './results.js';

const PAGE_MAX = 20;

const summary = (t: Ticket) => ({ id: t.id, subject: t.subject, customer: t.customer, status: t.status, priority: t.priority });

export function registerTicketTools(server: McpServer, store: TicketStore, caller: string): void {
  server.registerTool(
    'find_tickets',
    {
      title: 'Find support tickets',
      description:
        'Use to look up support tickets by status or by words in the subject or customer name. Returns up to 20 short summaries (id, subject, customer, status, priority) and a nextCursor for the next page. Call get_ticket for full details of one ticket.',
      inputSchema: z.object({
        status: z.enum(['open', 'pending', 'closed']).optional().describe('Only tickets with this status, for example "open".'),
        query: z.string().max(100).optional().describe('Words to match in the subject or customer name, for example "refund".'),
        limit: z.number().int().min(1).max(PAGE_MAX).default(10).describe('How many to return, 1 to 20. Default 10.'),
        cursor: z.number().int().min(0).default(0).describe('Pass nextCursor from the previous call to get the next page.'),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ status, query, limit, cursor }) => {
      const page = store.find({ status, query }, cursor, limit);
      if (page.total === 0) return ok('No tickets match. Try a different status or fewer words in the query.', { tickets: [], nextCursor: null, total: 0 });
      const lines = page.items.map((t) => `${t.id} [${t.status}, ${t.priority}] ${t.subject} (${t.customer})`);
      const more = page.nextCursor !== null ? `\nMore results: call again with cursor ${page.nextCursor}.` : '';
      return ok(`${page.total} matching, showing ${page.items.length}:\n${lines.join('\n')}${more}`, {
        tickets: page.items.map(summary),
        nextCursor: page.nextCursor,
        total: page.total,
      });
    },
  );

  server.registerTool(
    'get_ticket',
    {
      title: 'Get one support ticket',
      description: 'Use to read one ticket in full, including its notes. Needs the ticket id, for example "T-1003", which find_tickets returns.',
      inputSchema: z.object({ id: z.string().describe('Ticket id, for example "T-1003".') }),
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
    },
    async ({ id }) => {
      const t = store.get(id);
      if (!t) return fixable(`No ticket with id "${id}".`, 'Ids look like "T-1003". Call find_tickets to get valid ids.');
      const notes = t.notes.length ? t.notes.map((n) => `- ${n.at} ${n.author}: ${n.text}`).join('\n') : '(no notes yet)';
      return ok(`${t.id}: ${t.subject}\nCustomer: ${t.customer}\nStatus: ${t.status}, priority ${t.priority}\nNotes:\n${notes}`, { ticket: t });
    },
  );

  server.registerTool(
    'add_note',
    {
      title: 'Add an internal note to a ticket',
      description:
        'Use to record something on a ticket for the support team, for example what you checked or what the customer said. Internal only, the customer does not see it. Returns the updated note count.',
      inputSchema: z.object({
        id: z.string().describe('Ticket id, for example "T-1003".'),
        text: z.string().min(3).max(1000).describe('The note, 3 to 1000 characters.'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({ id, text }) => {
      const t = store.addNote(id, caller, text.trim());
      if (!t) return fixable(`No ticket with id "${id}".`, 'Call find_tickets to get valid ids.');
      return ok(`Note added to ${t.id}. It now has ${t.notes.length} note(s).`, { id: t.id, notes: t.notes.length });
    },
  );

  server.registerTool(
    'close_ticket',
    {
      title: 'Close a support ticket',
      description:
        'Use to close a ticket once the issue is resolved. Two steps: call it first WITHOUT confirm to get a preview of what will happen, show that to the user, and only after they agree call it again with confirm: true.',
      inputSchema: z.object({
        id: z.string().describe('Ticket id, for example "T-1003".'),
        confirm: z.boolean().default(false).describe('Leave false to get a preview. Set true only after the user agreed to close it.'),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false },
    },
    async ({ id, confirm }) => {
      const t = store.get(id);
      if (!t) return fixable(`No ticket with id "${id}".`, 'Call find_tickets to get valid ids.');
      if (t.status === 'closed') return ok(`${t.id} is already closed. Nothing to do.`, { id: t.id, status: t.status });
      if (!confirm) {
        return ok(
          `Preview: closing ${t.id} "${t.subject}" for ${t.customer} will mark it closed and remove it from the open queue. Ask the user to confirm, then call close_ticket again with confirm: true.`,
          { id: t.id, preview: true, willChange: { status: { from: t.status, to: 'closed' } } },
        );
      }
      store.close(id);
      return ok(`${t.id} is now closed.`, { id: t.id, status: 'closed' });
    },
  );
}
