// Local entry point: Claude Code, Claude Desktop and other clients start this process and talk to
// it over stdin/stdout. No network, no API keys: the person running it is the caller.
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { loadConfig } from './config.js';
import { createLogger } from './logger.js';
import { createMemoryStore } from './store.js';
import { createServer } from './server.js';

const config = loadConfig();
const log = createLogger(config.logLevel);
const store = createMemoryStore();

serveStdio(() => createServer({ store, caller: 'local' }));
log.info('mcp server ready on stdio');
