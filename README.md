# Weekly-Report

**English** | [한국어](README.ko.md)

A soft-body merge game that looks like a weekly work report.

Play it at [weekmemo.com](https://weekmemo.com).

The page opens as an ordinary report document. The game sits in a small panel beside it, and one key press swaps that panel for a bar chart.

## How to play

1. Grab one of the three fruits in the tray and move it where you want.
2. Let go and it drops. Two of the same fruit merge into the next one when they touch.
3. The run ends when the pile spills over the line under the tray.
4. Press the space bar, or tap the blue bar at the top, to cover the game with a chart. Do it again to come back.

## Features

- Squishy soft-body physics, drawn on a canvas with no game engine.
- Twelve original fruits, from blueberry up to durian.
- Hide mode: one key turns the game into a chart.
- Rename the game. The browser tab title changes with it.
- Set your own background image.
- Put your own photos on the pieces, with a built-in cropper.
- English and Korean. It follows your system language, and you can switch in settings.
- Settings and best score stay in your browser. Nothing is uploaded.

## Run it locally

Requires Node.js.

```bash
npm install
```

```bash
npm run dev
```

Other scripts:

| Command | What it does |
| --- | --- |
| `npm run build` | Type-check and build into `dist/` |
| `npm run preview` | Serve the built files |
| `npm test` | Run the tests |
| `npm run typecheck` | Type-check only |

## Project layout

```
src/
  game/      rules: board, merging, levels, photo assignment
  physics/   soft-body simulation
  render/    canvas drawing for pieces, fruits and effects
  input/     pointer handling
  settings/  saved settings and image files
  ui/        screens: start, game, settings, hide mode
tests/       tests for the game rules
```

## Tech

TypeScript, Vite and Vitest. No runtime dependencies. The site is served as static files on Cloudflare Workers.

## License

[MIT](LICENSE)
