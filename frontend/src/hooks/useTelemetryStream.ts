import { useCallback, useEffect, useRef, useState } from "react";
import type { GatewayStats, TelemetryEvent, TrafficBucket } from "../types/telemetry";

const MAX_EVENTS = 80;
const MAX_BUCKETS = 30;

function formatTime(epochSeconds: number): string {
  const date = new Date(epochSeconds * 1000);
  return date.toLocaleTimeString([], {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function createEmptyBuckets(): TrafficBucket[] {
  const nowSec = Math.floor(Date.now() / 1000);
  const items: TrafficBucket[] = [];
  for (let i = MAX_BUCKETS - 1; i >= 0; i--) {
    const ts = nowSec - i;
    items.push({ time: formatTime(ts), timestamp: ts, allowed: 0, blocked: 0, rps: 0 });
  }
  return items;
}

export function useTelemetryStream(streamUrl: string) {
  const [connected, setConnected] = useState(false);
  const [stats, setStats] = useState<GatewayStats>({
    total_requests: 0,
    allowed_requests: 0,
    blocked_requests: 0,
  });
  const [events, setEvents] = useState<TelemetryEvent[]>([]);
  const [buckets, setBuckets] = useState<TrafficBucket[]>(() => createEmptyBuckets());
  const [currentRps, setCurrentRps] = useState(0);
  const pendingRef = useRef<{ allowed: number; blocked: number }>({ allowed: 0, blocked: 0 });
  const listenersRef = useRef<Set<(event: TelemetryEvent) => void>>(new Set());

  const subscribe = useCallback((listener: (event: TelemetryEvent) => void) => {
    listenersRef.current.add(listener);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  useEffect(() => {
    const source = new EventSource(streamUrl);

    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);

    source.addEventListener("stats", (msg: MessageEvent<string>) => {
      try {
        const parsed = JSON.parse(msg.data) as GatewayStats;
        setStats(parsed);
      } catch {
        // Ignore malformed snapshot payloads
      }
    });

    source.addEventListener("traffic", (msg: MessageEvent<string>) => {
      try {
        const event = JSON.parse(msg.data) as TelemetryEvent;
        if (event.allowed) {
          pendingRef.current.allowed += 1;
        } else {
          pendingRef.current.blocked += 1;
        }
        setStats((prev) => ({
          total_requests: prev.total_requests + 1,
          allowed_requests: prev.allowed_requests + (event.allowed ? 1 : 0),
          blocked_requests: prev.blocked_requests + (event.allowed ? 0 : 1),
        }));
        setEvents((prev) => [event, ...prev].slice(0, MAX_EVENTS));
        listenersRef.current.forEach((listener) => listener(event));
      } catch {
        // Ignore malformed traffic payloads
      }
    });

    return () => {
      source.close();
      setConnected(false);
    };
  }, [streamUrl]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const { allowed, blocked } = pendingRef.current;
      pendingRef.current = { allowed: 0, blocked: 0 };
      const rps = allowed + blocked;
      const ts = Math.floor(Date.now() / 1000);
      setCurrentRps(rps);
      setBuckets((prev) => {
        const next: TrafficBucket = {
          time: formatTime(ts),
          timestamp: ts,
          allowed,
          blocked,
          rps,
        };
        return [...prev.slice(-(MAX_BUCKETS - 1)), next];
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  const clearLocalFeed = useCallback(() => {
    setEvents([]);
    setStats({ total_requests: 0, allowed_requests: 0, blocked_requests: 0 });
    setBuckets(createEmptyBuckets());
    setCurrentRps(0);
  }, []);

  return {
    connected,
    stats,
    events,
    buckets,
    currentRps,
    clearLocalFeed,
    subscribe,
  };
}
