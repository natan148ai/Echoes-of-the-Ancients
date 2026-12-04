#!/bin/sh
# POSIX wrapper for the cross-platform Node runner.
cd "$(dirname "$0")/.." && exec node tests/run-all.cjs "$@"
