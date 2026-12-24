# Repository Guidelines

## Project Structure

The Route 201 prototype runs in a browser. Vite serves `game.html` during development. Start with `src/main.js` for input and game flow, `src/battle.js` for turn resolution, and `src/data.js` for team defaults, moves, and trainer settings. Canvas drawing lives in `src/render.js`, and `src/editor.js` handles team edits.

Unit tests live in `test/`. The `scripts/` directory contains the standalone build, browser checks, and optional asset importer. When replacing artwork, preserve its dimensions and update `public/assets/manifest.json`.

## Development Commands

Run these commands from the project root. If PowerShell blocks `npm.ps1`, use `npm.cmd` in place of `npm`.

- `npm install` installs Vite and its dependencies.
- `npm run dev` starts the local development server.
- `npm test` runs the Node.js unit tests.
- `npm run build` embeds code and assets into identical copies at `index.html` and `dist/index.html`. Edit the source files and rebuild because both copies are overwritten.
- `npm run preview` serves the latest build locally.
- `npm run test:browser` checks the encounter and team editor in Chrome. Build first, leave port 5187 free, and set `CHROME_PATH` if Chrome is outside the default Windows location.

## Coding Style

Use JavaScript ES modules, explicit `.js` import extensions, two-space indentation, double quotes, and semicolons. Use camelCase for functions and variables and uppercase names such as `WALK_MS` for fixed constants. No formatter or linter is configured.

## Testing Guidelines

Name test files `test/<feature>.test.js`. Use `node:test` and `node:assert/strict`, and describe the expected behavior in each test name. For repeatable battle tests, inject a fixed random value with `createBattle(() => 0.25)`. Add regression tests for changed behavior. No coverage threshold is configured.

## Commits and Pull Requests

This checkout has no Git history to establish a commit convention. Use short, imperative subjects such as `Fix turn order after a knockout`. In pull requests, describe the behavior change, link relevant issues, list checks run, and include screenshots for visible changes.

Keep cartridge images, extracted assets, and standalone builds local. Check `.gitignore` before staging files.
