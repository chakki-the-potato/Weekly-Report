<div align="center">

# Weekly-Report

**A squishy merge game that looks like a weekly work report.**

**English** | [한국어](README.ko.md)

[![Play now](https://img.shields.io/badge/Play_now-weekmemo.com-1f4e96?style=for-the-badge)](https://weekmemo.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-5b6fd6?style=for-the-badge)](LICENSE)

<a href="https://weekmemo.com">
  <img src="docs/images/en-demo.gif" alt="Playing the fruit merge game beside a report document, switching to a bar chart with one key, then switching back and playing on" width="860" />
</a>

</div>

The page opens as an ordinary report document. The game sits in a small panel beside it, so at a glance the screen reads as plain office work.

## One key hides it

Press the space bar and the game turns into a bar chart. Press it again and you are back where you left off.

## How to play

1. Press a spot on the board to pick up the nearest fruit.
2. Let go and it drops right there. Two of the same fruit merge into the next one when they touch.
3. The run ends when the pile spills over the line under the tray.
4. Press the space bar, or the blue bar at the top, to cover the game with a chart. On a phone it turns into the report document.

## Play together

- **Challenge**: send your score as a link and your friend plays the same fruit in the same order.
- **Play a friend**: one invite link starts a live match for two.
- **Weekly leaderboard**: starts over every Monday, Korea time. Only scores with a nickname are posted.

## Make it yours

Rename the game, set a background image, and put your own photos on the pieces. You can swap the report for your own Word file or PDF too. Everything is saved in your browser. When you play a friend, only the photos you pick for that match go to the room, and they are deleted when the room closes.

<div align="center">
  <img src="docs/images/en-settings.png" alt="The settings screen with name, language, background and photo options" width="860" />
</div>

## Features

| | |
| --- | --- |
| **Soft-body physics** | Squishy pieces drawn on a canvas, with no game engine. |
| **Twelve original fruits** | From blueberry up to durian. |
| **Hide mode** | One key turns the game into a chart. |
| **Resume** | Close the tab and your game is still there when you come back. |
| **Your name on it** | Rename the game and the browser tab title changes with it. |
| **Your photos** | Put your own pictures on the pieces, with a built-in cropper. |
| **English and Korean** | Follows your system language. You can switch in settings. |
| **Saved in your browser** | Settings, photos, documents and your current game are kept in your browser. |

## Run it locally

Requires Node.js.

```bash
npm install
```

```bash
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run build` | Type-check and build into `dist/` |
| `npm run preview` | Serve the built files |
| `npm test` | Run the tests |
| `npm run typecheck` | Type-check only |

## Project layout

```
src/
  game/         rules: board, merging, levels, photo assignment
  physics/      soft-body simulation
  render/       canvas drawing for pieces, fruits and effects
  input/        pointer handling
  i18n/         language detection and the English and Korean text
  settings/     saved settings and image files
  document/     Word and PDF import
  solo/         starting, saving and resuming a solo game
  versus/       connection and sync for 1:1 matches
  leaderboard/  reading and posting scores
  links/        shared link rules
  ui/           screens: start, game, settings, hide mode
  about/        styles and screenshots for the about pages
ko/, en/        about pages
worker/         server: match rooms, score posting, link previews
tests/          tests
```

## Tech

TypeScript, Vite and Vitest. The game itself uses no libraries. Only document import uses mammoth (Word) and pdfjs-dist (PDF). The site and the match rooms run on Cloudflare Workers, and the leaderboard runs on Supabase.

## License

[MIT](LICENSE)
