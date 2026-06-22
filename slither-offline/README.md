# Slither (Offline)

A lightweight, offline JavaScript clone of Slither-style gameplay. Player controls one snake and multiple bots are spawned. All runs client-side in the browser — no server or external dependencies required.

Files
- index.html — launcher and UI
- style.css — basic styling
- game.js — game implementation (canvas, player, bots, food, collisions)

How to run
1. Download/clone this repository.
2. Open slither-offline/index.html in your browser (double-click or open file://). For best results open in a modern desktop browser.

Notes
- This is intentionally simple and designed to run offline (no external libraries).
- Bots use a simple steering behavior: seek food, avoid much-larger snakes, occasional random steering.
- You can change the bot count and difficulty before starting the game.

License
MIT
