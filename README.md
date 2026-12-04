# Tretopp

A plain-text-style scoreboard for the Elvia capacity fee. Bun runs Hono, which renders the page as HTML. There is no client JavaScript or CSS build step.

## Run locally

With Bun installed:

```sh
bun install
bun run dev
```

Open <http://127.0.0.1:3000>. Use `bun run start` to run without watch mode.

The initial page is a scaffold and does not fetch meter readings. Keep real Elvia exports and API tokens out of Git.
