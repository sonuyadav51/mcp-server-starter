// Remote entry point: Streamable HTTP on /mcp, stateless (a fresh server per request), with
// Host and Origin checks, bearer API keys, a per-key rate limit, a health check and access logs.
import { createServer as createHttpServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { hostHeaderValidation, originValidation, NodeStreamableHTTPServerTransport } from '@modelcontextprotocol/node';
import { loadConfig, type Config } from './config.js';
import { createLogger, type Logger } from './logger.js';
import { createMemoryStore, type TicketStore } from './store.js';
import { createServer } from './server.js';
import { authenticate } from './auth.js';
import { createRateLimiter } from './ratelimit.js';

function json(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}) {
  res.writeHead(status, { 'content-type': 'application/json', ...headers });
  res.end(JSON.stringify(body));
}

export function createHttpApp(config: Config, store: TicketStore, log: Logger) {
  if (config.apiKeys.length === 0) throw new Error('Set MCP_API_KEYS (name:key,...) before starting the HTTP server.');
  const validateHost = hostHeaderValidation(config.allowedHosts);
  const validateOrigin = originValidation(config.allowedHosts);
  const limiter = createRateLimiter(config.rateLimitPerMinute);

  return createHttpServer(async (req: IncomingMessage, res: ServerResponse) => {
    const started = Date.now();
    const url = new URL(req.url ?? '/', 'http://localhost');
    let caller = 'anonymous';
    res.on('finish', () => log.info('request', { method: req.method, path: url.pathname, status: res.statusCode, caller, ms: Date.now() - started }));

    if (url.pathname === '/health') return json(res, 200, { ok: true });
    if (url.pathname !== '/mcp') return json(res, 404, { error: 'Not found. The MCP endpoint is /mcp.' });

    // The guards answer rejected requests themselves (403) and return false.
    if (!validateHost(req, res) || !validateOrigin(req, res)) return;

    const who = authenticate(req.headers.authorization, config.apiKeys);
    if (!who) return json(res, 401, { error: 'Missing or invalid API key. Send Authorization: Bearer <key>.' }, { 'www-authenticate': 'Bearer' });
    caller = who;

    if (!limiter.take(caller)) return json(res, 429, { error: `Rate limit of ${config.rateLimitPerMinute} requests per minute reached. Try again shortly.` }, { 'retry-after': '60' });

    try {
      const server = createServer({ store, caller });
      const transport = new NodeStreamableHTTPServerTransport({ sessionIdGenerator: undefined });
      res.on('close', () => {
        void transport.close();
        void server.close();
      });
      await server.connect(transport);
      await transport.handleRequest(req, res);
    } catch (err) {
      log.error('mcp request failed', { caller, error: err instanceof Error ? err.message : String(err) });
      if (!res.headersSent) json(res, 500, { error: 'Internal error.' });
    }
  });
}

// Start when run directly (not when imported by tests).
if (import.meta.url === `file://${process.argv[1]}`) {
  const config = loadConfig();
  const log = createLogger(config.logLevel);
  createHttpApp(config, createMemoryStore(), log).listen(config.port, config.host, () =>
    log.info('mcp server listening', { url: `http://${config.host}:${config.port}/mcp`, keys: config.apiKeys.map((k) => k.name) }),
  );
}
