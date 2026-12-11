// Starts the HTTP server on a random port and checks the guards in front of the MCP endpoint.
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
import { createHttpApp } from '../src/http.js';
import { loadConfig } from '../src/config.js';
import { createLogger } from '../src/logger.js';
import { createMemoryStore } from '../src/store.js';
import { authenticate } from '../src/auth.js';
import { createRateLimiter } from '../src/ratelimit.js';
import { redact } from '../src/logger.js';

const KEY = 'test-key-0123456789abcdef';
let server: Server;
let base: string;

beforeAll(async () => {
  const config = loadConfig({ MCP_API_KEYS: `ci:${KEY}`, RATE_LIMIT_PER_MINUTE: '1000', LOG_LEVEL: 'error' } as NodeJS.ProcessEnv);
  server = createHttpApp(config, createMemoryStore(), createLogger('error'));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

describe('http', () => {
  it('answers the health check', async () => {
    const res = await fetch(`${base}/health`);
    expect(res.status).toBe(200);
  });

  it('rejects requests without a valid key', async () => {
    const res = await fetch(`${base}/mcp`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
    expect(res.status).toBe(401);
    const bad = await fetch(`${base}/mcp`, { method: 'POST', headers: { authorization: 'Bearer wrong', 'content-type': 'application/json' }, body: '{}' });
    expect(bad.status).toBe(401);
  });

  it('serves MCP to a real client with a valid key', async () => {
    const transport = new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { requestInit: { headers: { authorization: `Bearer ${KEY}` } } });
    const client = new Client({ name: 'http-test', version: '1.0.0' });
    await client.connect(transport);
    const { tools } = await client.listTools();
    expect(tools).toHaveLength(4);
    const r = await client.callTool({ name: 'find_tickets', arguments: { status: 'pending' } });
    expect((r.structuredContent as { total: number }).total).toBe(2);
    await client.close();
  });

  it('rejects other origins', async () => {
    const res = await fetch(`${base}/mcp`, { method: 'POST', headers: { authorization: `Bearer ${KEY}`, origin: 'https://evil.example', 'content-type': 'application/json' }, body: '{}' });
    expect(res.status).toBe(403);
  });
});

describe('building blocks', () => {
  it('authenticates only exact bearer keys', () => {
    const keys = [{ name: 'a', key: 'k1' }, { name: 'b', key: 'k2' }];
    expect(authenticate('Bearer k2', keys)).toBe('b');
    expect(authenticate('Bearer k3', keys)).toBeNull();
    expect(authenticate(undefined, keys)).toBeNull();
    expect(authenticate('k1', keys)).toBeNull();
  });

  it('rate limits per caller per minute', () => {
    let t = 0;
    const rl = createRateLimiter(2, () => t);
    expect([rl.take('x'), rl.take('x'), rl.take('x')]).toEqual([true, true, false]);
    expect(rl.take('y')).toBe(true);
    t = 61_000;
    expect(rl.take('x')).toBe(true);
  });

  it('redacts secrets in logs', () => {
    expect(redact({ user: 'a', apiKey: 'x', nested: { Authorization: 'Bearer y' } })).toEqual({ user: 'a', apiKey: '[redacted]', nested: { Authorization: '[redacted]' } });
  });
});
