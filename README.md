# Tretopp

A plain-text-style scoreboard for the Elvia capacity fee. Bun runs Hono, which renders the page as HTML. There is no client JavaScript or CSS build step.

## Run locally

With Bun installed:

```sh
bun install
bun run dev
```

Open <http://127.0.0.1:3000>. Use `bun run start` to run without watch mode.

## Development commands

```sh
bun run format        # Format files in place
bun run check:format  # Check formatting without changing files
bun run check:types   # Check TypeScript types
```

## Preview an Elvia export

Download hourly JSON from **Last ned historikk** in Elvia Min side. Set `ELVIA_EXPORT` to the download's absolute path:

```sh
ELVIA_EXPORT=/absolute/path/to/export.json bun run dev
```

The app reads the export at startup. It shows the current month and links to previous months; the timestamp reflects the export, not live readings. Restart to use a newer file. Keep exports and API tokens out of Git.
