# Development

## Git trait check

Run `bun install` after cloning. Its `prepare` script enables the versioned hook for this checkout without replacing an existing hook path. To rerun just the setup, use `bun run prepare`. Cloning alone or installing with scripts disabled does not enable the hook.

Git runs the pre-commit check independently of Pi. `git commit --no-verify` skips it, as it does other pre-commit hooks. It checks staged source, selected config files, and documentation against the saved Markdown traits. It refuses to review partially staged files because Traits reads the working-tree copy. Violations and check failures block the commit. Inconclusive findings are reported as warnings. With no saved traits or eligible files, no model request is made.

The hook takes `OPENROUTER_API_KEY` from the environment or the `app=tretopp service=openrouter` desktop keyring entry. To run it manually, use `bun scripts/check-staged-traits.ts`.
