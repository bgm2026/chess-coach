# Chess coach

A browser chess trainer: pick your Elo, play a human-like engine opponent (Stockfish), and get live coaching on threats, opportunities, best moves and a phase-by-phase game plan. Includes an optional battle mode for captures.

Live: https://bgm2026.github.io/chess-coach/

Plain HTML, CSS and JavaScript with no build step: `index.html`, `styles.css`, `coach.js` (chess logic and coaching), `battle.js` (battle mode and checkmate finale) and `app.js` (UI, engine, game flow). Loads chess.js and Stockfish 10 from jsDelivr. See `CLAUDE.md` for architecture notes.

Run locally: `python3 -m http.server 8765` and open http://localhost:8765/
