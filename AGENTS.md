# AGENTS.md

## Package manager

This is an npm project: `package-lock.json` is the lockfile and `npm ci` is the install command. Use `npm` for every dependency and script command, including verification commands written into specs under `docs/specs/`.

Reason: a stray `pnpm install` once left a mixed `node_modules` and `pnpm` commands in the specs.
