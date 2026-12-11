// A simple fixed-window rate limit per caller. Good enough for one process; use Redis or your
// gateway's limiter when you run several instances.

export function createRateLimiter(perMinute: number, now: () => number = Date.now) {
  const windows = new Map<string, { start: number; count: number }>();
  return {
    /** Returns true if the call is allowed, false if the caller is over the limit. */
    take(caller: string): boolean {
      const t = now();
      const w = windows.get(caller);
      if (!w || t - w.start >= 60_000) {
        windows.set(caller, { start: t, count: 1 });
        return true;
      }
      w.count += 1;
      return w.count <= perMinute;
    },
  };
}
