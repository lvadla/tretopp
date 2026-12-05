# Development

## Git pre-commit checks

Run `bun install` to set up the pre-commit hook. It checks formatting first, then runs Traits on staged files. Inconclusive Traits findings warn without blocking the commit.

To configure Traits, set `OPENROUTER_API_KEY`.
