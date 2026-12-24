# MCP server starter (TypeScript)

[![Claude Code ready](https://img.shields.io/badge/Claude%20Code-ready-F0B43C?labelColor=1A2233)](#claude-code-ready) ![CI](https://github.com/sonuyadav51/mcp-server-starter/actions/workflows/ci.yml/badge.svg) [![M8ven Score](https://m8ven.ai/badge/mcp/sonuyadav51-mcp-server-starter-sftymn?v=e69fb3e45eaf3d7b050d224de1f6439c)](https://m8ven.ai/mcp/sonuyadav51-mcp-server-starter-sftymn?s=readme)

A small, production-minded starting point for your own [Model Context Protocol](https://modelcontextprotocol.io) server, on the official MCP TypeScript SDK v2. Clone it, replace the example support-ticket tools with your product's jobs, and deploy.

What you get beyond "hello world":

- **Job-shaped tools with good descriptions**: four example tools that show the patterns that make models use tools well (search with paging, read one, a reversible write, a destructive write).
- **Safe writes**: the destructive tool returns a preview first and acts only when called again with `confirm: true`. Every tool sets all four annotations (`readOnlyHint`, `destructiveHint`, `idempotentHint`, `openWorldHint`) to explicit true/false, which tool directories such as OpenAI's require.
- **Errors the model can fix**: every error says what was wrong and how to call the tool correctly.
- **Two transports**: stdio for Claude Code, Claude Desktop and other local clients; Streamable HTTP for remote use.
- **HTTP hardening**: bearer API keys compared in constant time, per-key rate limits, Host and Origin checks, a `/health` endpoint, and stateless request handling.
- **Structured logs** on stderr with secrets redacted (stdout stays clean for stdio).
- **Tests** that drive the server through a real MCP client, in memory and over HTTP. CI type-checks, tests, builds and builds the Docker image.

Tested end to end: Claude Code connected to the built server, searched tickets, added a note, got the close preview and stopped to ask for confirmation instead of closing.

## Quick start

```bash
git clone https://github.com/sonuyadav51/mcp-server-starter.git
cd mcp-server-starter
npm install
npm test
```

### Use it locally from Claude Code

```bash
npm run build
claude mcp add tickets -- node "$(pwd)/dist/src/stdio.js"
```

Then ask Claude: "find the open high priority tickets".

### Claude Desktop

Add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "tickets": { "command": "node", "args": ["/absolute/path/to/mcp-server-starter/dist/src/stdio.js"] }
  }
}
```

### Run it as a remote server

```bash
cp .env.example .env   # set MCP_API_KEYS to name:long-random-key
export $(grep -v '^#' .env | xargs)
npm run dev:http       # http://127.0.0.1:3000/mcp
```

Connect from Claude Code:

```bash
claude mcp add --transport http tickets http://127.0.0.1:3000/mcp --header "Authorization: Bearer <your key>"
```

Or with Docker:

```bash
docker build -t mcp-server-starter .
docker run -p 3000:3000 -e MCP_API_KEYS=me:$(openssl rand -hex 32) -e ALLOWED_HOSTS=localhost mcp-server-starter
```

Inspect the tools interactively with `npm run inspect` (MCP Inspector).

## Claude Code ready

Open the repo in Claude Code and ask in plain words: "replace the ticket tools with tools for my orders API", "connect this to Claude Desktop", "deploy it with Docker". Everything Claude needs is in the repo:

- `CLAUDE.md`: the commands, where things live and the rules every tool follows.
- Skills: `add-mcp-tool`, `connect-mcp-client`, `deploy-mcp-server`.
- Agent: `mcp-tool-reviewer` checks new tools against the rules.
- Hooks: block dangerous commands and secret leaks, protect `.env` and lock files, and type-check every `.ts` file Claude edits.

## Project layout

```
src/
  server.ts          builds one MCP server for one caller
  tools/tickets.ts   the example tools: replace these with your own
  tools/results.ts   ok() and fixable() result helpers
  store.ts           example in-memory data: replace with your database or API
  stdio.ts           local entry point
  http.ts            remote entry point (auth, rate limit, guards, health)
  auth.ts            bearer API keys
  ratelimit.ts       per-caller limit
  config.ts          environment variables
  logger.ts          JSON logs with redaction
tests/               in-memory and HTTP tests with a real MCP client
```

## Writing your own tools

1. **Name tools after jobs**, not endpoints: `find_orders`, `refund_order`, not `GET /orders`. Keep the list short.
2. **Write the description as instructions**: when to use it, what it returns, which tool to call next.
3. **Type every input** with zod and give an example in each `describe()`.
4. **Return compact results**: ids and one-line summaries, a `nextCursor` for more. Put machine-readable data in `structuredContent`.
5. **Mark read-only tools** with `readOnlyHint: true`. Put anything that deletes, pays, sends or affects many records behind a preview and `confirm: true`.
6. **Return `fixable()` errors** that tell the model exactly how to succeed next time.
7. **Add a test** for the happy path, the bad-input path and, for writes, the confirmation path.

## Going further

- **OAuth instead of API keys** when each user should act as themselves in your product: the SDK supports the MCP authorization spec (protected resource metadata, token verification). Keep the same tools; replace `auth.ts`.
- **Several instances**: move the rate limiter to Redis and the store to your database.
- **Log retention**: ship logs to your log store and delete them on a schedule.
- More on designing tools: [Designing MCP servers](https://sonuyadav.in/playbook/designing-mcp-servers/), a chapter of the free LLM engineering playbook.

## License

MIT. Made by [Sonu Yadav](https://sonuyadav.in).
