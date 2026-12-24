import argparse
import asyncio
import statistics
import time
import httpx


async def worker(
    client: httpx.AsyncClient,
    url: str,
    semaphore: asyncio.Semaphore,
    headers: dict[str, str],
) -> tuple[int, float]:
    async with semaphore:
        start = time.perf_counter()
        try:
            response = await client.get(url, headers=headers)
            latency_ms = (time.perf_counter() - start) * 1000
            return response.status_code, latency_ms
        except httpx.HTTPError:
            latency_ms = (time.perf_counter() - start) * 1000
            return 0, latency_ms


def percentile(values: list[float], p: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    index = min(len(ordered) - 1, max(0, int(round((p / 100) * (len(ordered) - 1)))))
    return ordered[index]


async def run_load_test(url: str, total_requests: int, concurrency: int, api_key: str) -> None:
    semaphore = asyncio.Semaphore(concurrency)
    headers = {"X-API-Key": api_key} if api_key else {}

    limits = httpx.Limits(max_connections=concurrency, max_keepalive_connections=concurrency)
    async with httpx.AsyncClient(limits=limits, timeout=10.0) as client:
        start_all = time.perf_counter()
        results = await asyncio.gather(
            *(worker(client, url, semaphore, headers) for _ in range(total_requests))
        )
        duration = time.perf_counter() - start_all

    statuses = [status for status, _ in results]
    latencies = [latency for _, latency in results]

    allowed = sum(1 for code in statuses if 200 <= code < 300)
    blocked = sum(1 for code in statuses if code == 429)
    errors = len(statuses) - allowed - blocked
    rps = total_requests / duration if duration > 0 else 0.0

    print("\n=== SentinelGate Load Test Summary ===")
    print(f"Target URL      : {url}")
    print(f"Total Requests  : {total_requests}")
    print(f"Concurrency     : {concurrency}")
    print(f"Duration        : {duration:.3f} s")
    print(f"Throughput      : {rps:.1f} req/s")
    print(f"Allowed (2xx)   : {allowed}")
    print(f"Blocked (429)   : {blocked}")
    print(f"Errors/Other    : {errors}")
    print(f"Latency Avg     : {statistics.mean(latencies):.2f} ms")
    print(f"Latency p50     : {percentile(latencies, 50):.2f} ms")
    print(f"Latency p95     : {percentile(latencies, 95):.2f} ms")
    print(f"Latency p99     : {percentile(latencies, 99):.2f} ms")
    print("======================================\n")


def main() -> None:
    parser = argparse.ArgumentParser(description="Async load test for SentinelGate API Gateway")
    parser.add_argument("--url", default="http://127.0.0.1:8000/proxy/hello")
    parser.add_argument("--requests", type=int, default=200)
    parser.add_argument("--concurrency", type=int, default=25)
    parser.add_argument("--api-key", default="load-test-client")
    args = parser.parse_args()

    asyncio.run(run_load_test(args.url, args.requests, args.concurrency, args.api_key))


if __name__ == "__main__":
    main()
