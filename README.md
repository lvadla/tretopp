# Tretopp

A plain-text view of your Elvia capacity tier. Bun runs Hono, which renders the page as HTML. There is no CSS build step, and JavaScript is used only for progressive enhancements.

![Tretopp showing the monthly capacity tier, daily peaks chart, and peak hours table](docs/screenshot.png)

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

## Fetch readings from Elvia

Set `ELVIA_API_TOKEN` in your environment or the Git-ignored `.env` before starting the app. Use a MeterValue token for one meter. Tretopp fetches a month when you open it. It caches current readings for 15 minutes and completed months for 24 hours. If Elvia cannot be reached, the app keeps the last successful result in memory or falls back to the export.

## Preview an Elvia export

Download hourly JSON from **Last ned historikk** in Elvia Min side. Set `ELVIA_EXPORT` to the download's absolute path:

```sh
ELVIA_EXPORT=/absolute/path/to/export.json bun run dev
```

The app reads the export at startup and uses it when API readings aren’t available. Restart to use a newer file. Keep exports and API tokens out of Git.
