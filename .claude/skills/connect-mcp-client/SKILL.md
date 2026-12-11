---
name: connect-mcp-client
description: Use when the user wants to connect this MCP server to Claude Code, Claude Desktop, the MCP Inspector or another MCP client, locally over stdio or remotely over HTTP, or when a client cannot see the tools.
---
# Connect the server to a client

## Local (stdio)
1. `npm install && npm run build`
2. Claude Code: `claude mcp add tickets -- node "$(pwd)/dist/src/stdio.js"`, then `claude mcp list` to check it connects. In a session, `/mcp` shows its status and tools.
3. Claude Desktop: add to `claude_desktop_config.json` (Settings, Developer, Edit config):
   ```json
   { "mcpServers": { "tickets": { "command": "node", "args": ["/ABSOLUTE/PATH/dist/src/stdio.js"] } } }
   ```
   Use an absolute path, then restart Claude Desktop.
4. Inspect without a client: `npm run inspect` opens the MCP Inspector.

## Remote (HTTP)
1. Generate a key: `openssl rand -hex 32`. Start with `MCP_API_KEYS=me:<key> npm run dev:http` (or deploy, see `deploy-mcp-server`).
2. Claude Code: `claude mcp add --transport http tickets https://<host>/mcp --header "Authorization: Bearer <key>"`
3. Check health first: `curl https://<host>/health`.

## When tools do not show up
- stdio: anything printed to stdout breaks the protocol. Logs must go to stderr (the logger already does). Run `node dist/src/stdio.js` by hand to see startup errors.
- Rebuild after changes (`npm run build`), then restart the client or reconnect with `/mcp`.
- HTTP 401: missing or wrong key. 403: the Host or Origin is not in `ALLOWED_HOSTS`. 429: rate limit.
