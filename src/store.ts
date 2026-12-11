// Example data: a small in-memory support ticket store. Replace this file with calls to your real
// database or API. The tools only depend on the TicketStore interface.

export type TicketStatus = 'open' | 'pending' | 'closed';

export interface Ticket {
  id: string;
  subject: string;
  customer: string;
  status: TicketStatus;
  priority: 'low' | 'normal' | 'high';
  createdAt: string;
  notes: { at: string; author: string; text: string }[];
}

export interface TicketStore {
  find(filter: { status?: TicketStatus; query?: string }, cursor: number, limit: number): { items: Ticket[]; nextCursor: number | null; total: number };
  get(id: string): Ticket | undefined;
  addNote(id: string, author: string, text: string): Ticket | undefined;
  close(id: string): Ticket | undefined;
}

export function createMemoryStore(seed: Ticket[] = sampleTickets()): TicketStore {
  const tickets = new Map(seed.map((t) => [t.id, structuredClone(t)]));
  return {
    find({ status, query }, cursor, limit) {
      const q = query?.toLowerCase();
      const all = [...tickets.values()]
        .filter((t) => !status || t.status === status)
        .filter((t) => !q || t.subject.toLowerCase().includes(q) || t.customer.toLowerCase().includes(q))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const items = all.slice(cursor, cursor + limit);
      return { items, nextCursor: cursor + limit < all.length ? cursor + limit : null, total: all.length };
    },
    get: (id) => tickets.get(id),
    addNote(id, author, text) {
      const t = tickets.get(id);
      if (t) t.notes.push({ at: new Date().toISOString(), author, text });
      return t;
    },
    close(id) {
      const t = tickets.get(id);
      if (t) t.status = 'closed';
      return t;
    },
  };
}

export function sampleTickets(): Ticket[] {
  const base = Date.parse('2026-01-10T09:00:00Z');
  const subjects = [
    ['Order arrived damaged', 'Priya Shah', 'high'],
    ['How do I change my delivery address?', 'Tom Becker', 'normal'],
    ['Refund not received after 10 days', 'Ana Lopez', 'high'],
    ['Size guide for the trail jacket', 'Kenji Mori', 'low'],
    ['Discount code not working at checkout', 'Sara Ahmed', 'normal'],
    ['Wrong colour sent', 'Liam Walsh', 'normal'],
    ['Cancel my subscription', 'Mia Rossi', 'normal'],
    ['Invoice for business purchase', 'Noah Kim', 'low'],
  ] as const;
  return subjects.map(([subject, customer, priority], i) => ({
    id: `T-${1001 + i}`,
    subject,
    customer,
    priority,
    status: i % 4 === 3 ? 'pending' : 'open',
    createdAt: new Date(base + i * 3_600_000).toISOString(),
    notes: [],
  }));
}
