#!/bin/sh
set -eu

# Package installs outside a Git checkout (e.g. in a deployment image) need no hooks.
prefix=$(git rev-parse --show-prefix 2>/dev/null) || exit 0
[ -z "$prefix" ] || exit 0
[ -f .githooks/pre-commit ] || exit 0

if current=$(git config --get core.hooksPath); then
  if [ "$current" != '.githooks' ]; then
    printf '%s\n' 'Tretopp: an existing core.hooksPath was preserved; the Traits hook was not enabled.' >&2
  fi
  exit 0
else
  status=$?
  [ "$status" -eq 1 ] || exit "$status"
fi

git config --local core.hooksPath .githooks
printf '%s\n' 'Tretopp: enabled the local Traits commit hook.'
