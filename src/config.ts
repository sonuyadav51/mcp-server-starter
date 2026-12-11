// All settings come from environment variables, so the same build runs locally and in production.

export interface ApiKey {
  name: string; // who is calling, used in logs and rate limits
  key: string;
}

export interface Config {
  host: string;
  port: number;
  apiKeys: ApiKey[];
  allowedHosts: string[];
  rateLimitPerMinute: number;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}

function parseApiKeys(raw: string | undefined): ApiKey[] {
  // Format: "name:key,name2:key2". Keys should be long random strings (openssl rand -hex 32).
  return (raw ?? '')
    .split(',')
    .map((pair) => pair.trim())
    .filter(Boolean)
    .map((pair) => {
      const i = pair.indexOf(':');
      if (i < 1 || i === pair.length - 1) throw new Error(`MCP_API_KEYS entry "${pair.slice(0, 12)}..." must look like name:key`);
      return { name: pair.slice(0, i), key: pair.slice(i + 1) };
    });
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const level = (env.LOG_LEVEL ?? 'info') as Config['logLevel'];
  return {
    host: env.HOST ?? '127.0.0.1',
    port: Number(env.PORT ?? 3000),
    apiKeys: parseApiKeys(env.MCP_API_KEYS),
    allowedHosts: (env.ALLOWED_HOSTS ?? 'localhost,127.0.0.1').split(',').map((h) => h.trim()).filter(Boolean),
    rateLimitPerMinute: Number(env.RATE_LIMIT_PER_MINUTE ?? 60),
    logLevel: ['debug', 'info', 'warn', 'error'].includes(level) ? level : 'info',
  };
}
