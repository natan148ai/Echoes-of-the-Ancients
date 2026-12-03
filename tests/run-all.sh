#!/bin/sh
# Build once, then run every finish test in order.
cd "$(dirname "$0")/.." && npm run build >/dev/null || exit 1
fail=0
for t in tests/t*.cjs; do
  echo "== $t"
  node "$t" || fail=1
done
exit $fail
