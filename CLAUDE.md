# MCP server starter

A TypeScript MCP server on the official SDK v2 (`@modelcontextprotocol/server`). The example domain is support tickets; real projects replace `src/store.ts` and the tools in `src/tools/`.

## Commands
- Install: `npm install`
- Tests: `npm test` (vitest; a real MCP client in memory and over HTTP)
- Type check: `npm run typecheck` (a hook runs this after every .ts edit)
- Build: `npm run build` (output in `dist/src`)
- Local server for Claude: `npm run build` then `claude mcp add tickets -- node "$(pwd)/dist/src/stdio.js"`
- HTTP server: `MCP_API_KEYS=me:<long-random-key> npm run dev:http`

## Where things live
- `src/tools/*.ts`: one file per group of tools, registered in `src/server.ts`.
- `src/tools/results.ts`: `ok()` and `fixable()`; every tool returns one of these.
- `src/http.ts`: auth, rate limit, Host and Origin checks, health; `src/stdio.ts`: local entry.

## Rules for tools
- Name tools after jobs (`find_orders`, not `get_orders_endpoint`) and keep the list short. Every tool definition costs context in every client session.
- Descriptions start with "Use to/when", say what comes back and which tool to call next.
- Every input is a zod schema with `.describe()` and an example value.
- Results are compact: ids and one-line summaries in text, machine-readable data in `structuredContent`, a `nextCursor` for paging.
- Read-only tools set `readOnlyHint: true`. Anything that deletes, pays, sends or changes many records sets `destructiveHint: true` and needs the preview-then-`confirm: true` pattern from `close_ticket`. Every tool sets all four hints (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`) to explicit booleans; a test checks it.
- Errors use `fixable(problem, howToFix)` so the model can retry correctly.
- Never log secrets; logs go to stderr only (stdout is the stdio protocol).
- Every new tool gets tests in `tests/tools.test.ts`: happy path, bad input, and for writes the confirmation path.

## Skills in this repo
- `add-mcp-tool`: add a tool the right way, with tests.
- `connect-mcp-client`: connect the server to Claude Code, Claude Desktop or another client.
- `deploy-mcp-server`: run it remotely with Docker, keys and a domain.
- Agent `mcp-tool-reviewer`: review tools against the rules above.
