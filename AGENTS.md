# Repository Guidelines

## Project Structure

The Korean Pokémon League runs in a browser. Vite serves `src/league.html.template` at `/` during development. See `PROJECT_STATUS.md` for the handoff and `CUSTOM_CONTENT_GUIDE.md` for content creation. Start with `src/main.js` for input, `src/league.js` for progression, `src/leagueData.js` for the roster and trainers, and `src/battle.js` for turns. Canvas drawing lives in `src/render.js` and `src/leaguePresentation.js`.

Unit tests live in `test/`. The `scripts/` directory contains the standalone build, browser checks, and optional asset importer. When replacing artwork, preserve its dimensions and update the relevant manifest in `public/assets/` or `public/assets/league/`.

## Development Commands

Run these commands from the project root. If PowerShell blocks `npm.ps1`, use `npm.cmd` in place of `npm`.

- `npm install` installs Vite and its dependencies.
- `npm run dev` starts the local development server.
- `npm test` runs the Node.js unit tests.
- `npm run build` embeds code and assets into identical copies at `index.html` and `dist/index.html`. Edit the source files and rebuild because both copies are overwritten.
- `npm run preview` serves the latest build locally.
- `npm run test:browser` checks the standalone League in offline Chrome. Build first and set `CHROME_PATH` if Chrome is outside the default Windows location.

## Coding Style

Use JavaScript ES modules, explicit `.js` import extensions, two-space indentation, double quotes, and semicolons. Use camelCase for functions and variables and uppercase names such as `WALK_MS` for fixed constants. No formatter or linter is configured.

## Testing Guidelines

Name test files `test/<feature>.test.js`. Use `node:test` and `node:assert/strict`, and describe the expected behavior in each test name. For repeatable battle tests, inject a fixed random value with `createBattle(() => 0.25)`. Add regression tests for changed behavior. No coverage threshold is configured.

## Commits and Pull Requests

This checkout has no Git history to establish a commit convention. Use short, imperative subjects such as `Fix turn order after a knockout`. In pull requests, describe the behavior change, link relevant issues, list checks run, and include screenshots for visible changes.

Keep cartridge images, extracted assets, and standalone builds local. Check `.gitignore` before staging files.
