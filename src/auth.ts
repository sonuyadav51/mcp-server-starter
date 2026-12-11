// Bearer API keys for the HTTP transport. Compares in constant time so the key cannot be guessed
// byte by byte from response timing. For user-level access to your product, replace this with
// OAuth (see README, "Going further").
import { createHash, timingSafeEqual } from 'node:crypto';
import type { ApiKey } from './config.js';

const digest = (s: string) => createHash('sha256').update(s).digest();

export function authenticate(header: string | undefined, keys: ApiKey[]): string | null {
  const match = /^Bearer\s+(.+)$/i.exec(header ?? '');
  if (!match) return null;
  const given = digest(match[1].trim());
  for (const k of keys) {
    if (timingSafeEqual(given, digest(k.key))) return k.name;
  }
  return null;
}
