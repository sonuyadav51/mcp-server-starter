---
name: deploy-mcp-server
description: Use when the user wants to run this MCP server remotely (a VPS, a container platform or behind a domain) so others or cloud clients can use it. Builds the Docker image, sets keys and allowed hosts, adds HTTPS and checks health.
---
# Deploy the MCP server

## Steps
1. **Build and test locally**: `npm test && docker build -t mcp-server .`
2. **Create a key per caller**: `openssl rand -hex 32`. Callers are named so logs and rate limits show who did what: `MCP_API_KEYS=claude-team:<key1>,ci:<key2>`. Store keys in the platform's secret store, never in the repo.
3. **Run the container** with `HOST=0.0.0.0`, `PORT=3000`, `ALLOWED_HOSTS=<your domain>`, `RATE_LIMIT_PER_MINUTE`, `LOG_LEVEL=info`:
   ```bash
   docker run -d --restart unless-stopped -p 127.0.0.1:3000:3000 \
     -e MCP_API_KEYS=... -e ALLOWED_HOSTS=mcp.example.com mcp-server
   ```
4. **Put HTTPS in front** with a reverse proxy (Caddy is simplest: `mcp.example.com { reverse_proxy 127.0.0.1:3000 }`). Never expose the plain HTTP port publicly.
5. **Check**: `curl https://mcp.example.com/health` returns `{"ok":true}`; a request without a key returns 401; connect a client with the `connect-mcp-client` skill.
6. **Operate**: ship stderr logs to your log store with a retention limit, alert on 5xx and 429 spikes, and rotate keys by adding the new one, moving clients, then removing the old one.

## Pitfalls
- One process keeps rate limits in memory; with several instances, move the limiter to Redis.
- Replace the in-memory store with your database before going live, or data resets on restart.
- For per-user access to your product, replace API keys with OAuth (README, "Going further").
