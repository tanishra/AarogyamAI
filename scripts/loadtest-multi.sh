#!/usr/bin/env bash
# loadtest-multi.sh — multi-client load test through the nginx edge.
#
# Spawns CLIENTS parallel containers on the compose edge network. Each
# container has a distinct source IP, so edge/app per-IP rate limiters see
# realistic multi-client traffic instead of shedding one loopback address.
#
# Usage: ./scripts/loadtest-multi.sh [CLIENTS] [DURATION_S] [PATH]
# Requires: prod stack up (docker compose -p aarogyam-prod -f docker-compose.prod.yml up -d)

set -euo pipefail

CLIENTS="${1:-10}"
DURATION="${2:-30}"
PATH_TARGET="${3:-/readyz}"
NETWORK="aarogyam-prod_edge"
TARGET="https://nginx:443${PATH_TARGET}"
OUT_DIR="$(mktemp -d)"

echo "==> multi-client load: $CLIENTS clients x ${DURATION}s -> $TARGET"

if ! docker network inspect "$NETWORK" >/dev/null 2>&1; then
  echo "!! network $NETWORK missing — start the prod stack first" >&2
  exit 1
fi

CLIENT_SCRIPT='
const end = Date.now() + parseInt(process.env.DUR_MS, 10);
const url = process.env.TARGET;
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
let ok = 0, limited = 0, err = 0, lat = [];
(async () => {
  while (Date.now() < end) {
    const start = performance.now();
    try {
      const res = await fetch(url);
      await res.arrayBuffer();
      if (res.status === 429) {
        limited++;
      } else {
        if (res.status < 500) ok++; else err++;
        lat.push(performance.now() - start);
      }
    } catch { err++; }
  }
  lat.sort((a, b) => a - b);
  const q = (p) => lat.length ? lat[Math.floor(lat.length * p)] : 0;
  console.log(JSON.stringify({ ok, limited, err, p50: q(0.5), p95: q(0.95), p99: q(0.99) }));
})();
'

PIDS=()
for i in $(seq 1 "$CLIENTS"); do
  docker run --rm --network "$NETWORK" \
    -e TARGET="$TARGET" -e DUR_MS="$((DURATION * 1000))" \
    node:22-alpine node -e "$CLIENT_SCRIPT" > "$OUT_DIR/client-$i.json" 2>/dev/null &
  PIDS+=($!)
done
for pid in "${PIDS[@]}"; do wait "$pid" || true; done

node -e '
const fs = require("fs");
const dir = process.argv[1];
let ok = 0, limited = 0, err = 0, clients = 0, p50 = [], p95 = [], p99 = [];
for (const f of fs.readdirSync(dir)) {
  const line = fs.readFileSync(`${dir}/${f}`, "utf8").trim().split("\n").pop();
  if (!line) continue;
  try {
    const r = JSON.parse(line);
    ok += r.ok; limited += r.limited || 0; err += r.err; clients++;
    p50.push(r.p50); p95.push(r.p95); p99.push(r.p99);
  } catch {}
}
const max = (a) => a.length ? Math.max(...a) : 0;
console.log(`clients reporting: ${clients}`);
console.log(`total admitted(2xx/4xx-non429): ${ok}  shed(429): ${limited}  err(5xx/conn): ${err}`);
console.log(`admitted-only worst-client latency ms: p50=${max(p50).toFixed(1)} p95=${max(p95).toFixed(1)} p99=${max(p99).toFixed(1)}`);
' "$OUT_DIR"

rm -rf "$OUT_DIR"
echo "==> done. Cross-check Prometheus http_requests_total by status for admitted-vs-shed split."
