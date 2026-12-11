// Structured JSON logs on stderr. Never stdout: in stdio mode, stdout carries the MCP protocol itself.
// Anything that looks like a secret is redacted before it is written.

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 } as const;
type Level = keyof typeof LEVELS;

const SECRET_KEYS = /(authorization|api[_-]?key|token|secret|password|cookie)/i;

export function redact(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => redact(v, depth + 1));
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, SECRET_KEYS.test(k) ? '[redacted]' : redact(v, depth + 1)]),
  );
}

export function createLogger(minLevel: Level = 'info') {
  const write = (level: Level, msg: string, fields: Record<string, unknown> = {}) => {
    if (LEVELS[level] < LEVELS[minLevel]) return;
    process.stderr.write(JSON.stringify({ time: new Date().toISOString(), level, msg, ...(redact(fields) as object) }) + '\n');
  };
  return {
    debug: (msg: string, f?: Record<string, unknown>) => write('debug', msg, f),
    info: (msg: string, f?: Record<string, unknown>) => write('info', msg, f),
    warn: (msg: string, f?: Record<string, unknown>) => write('warn', msg, f),
    error: (msg: string, f?: Record<string, unknown>) => write('error', msg, f),
  };
}

export type Logger = ReturnType<typeof createLogger>;
