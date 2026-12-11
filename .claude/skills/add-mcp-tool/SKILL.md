---
name: add-mcp-tool
description: Use when the user wants the MCP server to do something new (a new tool, a new capability, a new data source) or to replace the example ticket tools with their own. Designs the tool around a job, writes it with zod schema, annotations and fixable errors, registers it and adds tests.
---
# Add an MCP tool

## Steps
1. **Name the job.** Ask what the user wants an AI client to be able to do, in one sentence. Name the tool after it in snake_case (`find_orders`, `refund_order`). If two tools would always be called together, make one.
2. **Decide the risk.** Read-only, a reversible write, or destructive (deletes, pays, sends, bulk changes). Destructive tools use the preview-then-confirm pattern of `close_ticket` in `src/tools/tickets.ts`.
3. **Connect the data.** Add the methods the tool needs to an interface like `TicketStore` in `src/store.ts` (or a new file), so the tool never talks to a database or API directly and tests can use an in-memory version.
4. **Write the tool** in `src/tools/<area>.ts` with `server.registerTool(name, { title, description, inputSchema: z.object({...}), annotations }, handler)`:
   - description: "Use to/when...", what it returns, what to call next
   - every field: type, limits, `.describe('... for example "T-1003"')`
   - results via `ok(text, structuredContent)`; problems via `fixable(problem, howToFix)`
   - lists: at most 20 items, return `nextCursor`
   - annotations: `readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`
5. **Register** the function in `src/server.ts` (`createServer`) and pass the `caller` through if the tool records who acted.
6. **Test** in `tests/tools.test.ts` with the in-memory client: listTools shows it with annotations; happy path; invalid input returns `isError`; for destructive tools, the first call only previews and nothing changes until `confirm: true`.
7. Run `npm test` and `npm run build`. If the server is connected to Claude Code, restart it so the new tool shows up.

## Pitfalls
- Returning whole database rows fills the client's context; return summaries and ids.
- Do not trust ids from the model for ownership in multi-user setups: scope by the authenticated caller.
- Tool descriptions are read in every session; keep them tight.
