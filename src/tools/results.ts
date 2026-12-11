// Helpers for tool results. Every result has a short human-readable text and, where useful,
// structuredContent that clients and models can rely on.
import type { CallToolResult } from '@modelcontextprotocol/server';

export function ok(text: string, data?: Record<string, unknown>): CallToolResult {
  return { content: [{ type: 'text', text }], ...(data ? { structuredContent: data } : {}) };
}

/**
 * An error the model can fix. Say what was wrong and exactly how to call the tool correctly,
 * because the model reads this message and retries.
 */
export function fixable(problem: string, howToFix: string): CallToolResult {
  return { isError: true, content: [{ type: 'text', text: `${problem} ${howToFix}` }] };
}
