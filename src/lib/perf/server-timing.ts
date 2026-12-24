import { AsyncLocalStorage } from "node:async_hooks";

interface TimingMetric {
  name: string;
  durMs: number;
  desc?: string;
}

const VALID_TOKEN_RE = /^[a-z0-9_.-]+$/i;
const timerStorage = new AsyncLocalStorage<ServerTimer>();

/** Returns true only in non-Vercel dev or explicit local benchmarking runs. */
export function shouldEmitServerTiming(): boolean {
  if (process.env.VERCEL === "1") return false;
  return process.env.NODE_ENV !== "production" || process.env.ENABLE_SERVER_TIMING === "1";
}

export function runWithServerTimer<T>(timer: ServerTimer, fn: () => T): T {
  return timerStorage.run(timer, fn);
}

export function getActiveServerTimer(): ServerTimer | undefined {
  return timerStorage.getStore();
}

export class ServerTimer {
  private readonly originMs = performance.now();
  private readonly activeStarts = new Map<string, number>();
  private readonly metrics: TimingMetric[] = [];

  start(name: string): void {
    this.activeStarts.set(name, performance.now());
  }

  end(name: string, desc?: string): number {
    const started = this.activeStarts.get(name);
    if (started === undefined) return 0;
    this.activeStarts.delete(name);
    const durMs = Number(Math.max(0, performance.now() - started).toFixed(2));
    this.record(name, durMs, desc);
    return durMs;
  }

  record(name: string, durMs: number, desc?: string): void {
    if (!VALID_TOKEN_RE.test(name)) return;
    this.metrics.push({
      name,
      durMs: Number(Math.max(0, durMs).toFixed(2)),
      desc,
    });
  }

  async time<T>(name: string, fn: () => Promise<T> | T, desc?: string): Promise<T> {
    this.start(name);
    try {
      return await fn();
    } finally {
      this.end(name, desc);
    }
  }

  toHeaderValue(): string {
    const totalMs = Number(Math.max(0, performance.now() - this.originMs).toFixed(2));
    const list = [...this.metrics, { name: "total", durMs: totalMs }];
    return list
      .map((entry) =>
        entry.desc
          ? `${entry.name};dur=${entry.durMs};desc="${entry.desc.replace(/"/g, "")}"`
          : `${entry.name};dur=${entry.durMs}`
      )
      .join(", ");
  }

  applyToHeaders(headers: Headers): void {
    if (!shouldEmitServerTiming()) return;
    const value = this.toHeaderValue();
    if (value) {
      headers.set("Server-Timing", value);
    }
  }
}
