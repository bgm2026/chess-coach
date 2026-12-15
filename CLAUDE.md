# Chess coach

Browser chess trainer. The player picks an Elo (400 to 2400), plays a human-like engine opponent, and gets live coaching. Optional "battle mode" turns captures into animated fights. Live at https://bgm2026.github.io/chess-coach/ (GitHub Pages, deploys from `main`, repo root).

## Files

No build step, no framework. Plain files served as-is.

| File | What it holds |
|---|---|
| `index.html` | Markup, SVG piece symbols (`<symbol id="k|q|r|b|n|p">`) and gradients, setup dialog. Loads scripts in this order: chess.js (CDN), `coach.js`, `battle.js`, `app.js`. |
| `styles.css` | All styles. Light/dark via `light-dark()` and `data-theme` on the root. Board colors are `--lt` / `--dk`. |
| `coach.js` | Pure logic, globals, no DOM. Board parsing and attack maps, tactic detection (`explainMove`), game phase and tiered plans (`phaseInfo`, `planFor`), threats and opportunities (`nowItems`), opponent model (`pickMove`, `pickBook`, `depthFor`, Elo tables), opening names (`BOOK`, `BOOKT`), the fallback engine source (`LITE_SRC`). |
| `battle.js` | Battle mode, wrapped in one `{ }` block: synthesized sound (`SND`), particles, fight stage and fighters, `brawl`, finishers (`FIN`, `FIN_R`, `attack2`/`attackR`, `finisher`/`finisherR`), R-rated aftermath, checkmate finale (`mateScene`), settings (`FX`). Also owns `pcSvg`. Exposes `window.Battle = {FX, SND, battle, mateScene, pcSvg}`, which `app.js` reads at the top. Must load before `app.js`. |
| `app.js` | Everything else with the DOM, wrapped in one `{ }` block. Engine wrapper (`Eng`), state (`S`), board render and move animation, the four coach sections, game flow (`userMove`, `oppTurn`, `finish`), header buttons and setup dialog. |

## External dependencies

- chess.js 0.10.3 from jsDelivr (move legality, SAN). Old API: `in_check()`, `game_over()`, `moves({verbose:true})`.
- Stockfish 10 (asm.js) from jsDelivr, loaded with `importScripts` inside a blob Web Worker. If it fails to load within 20 s, `LITE_SRC` (a small alpha-beta engine on chess.js) runs in a worker instead.
- Manrope from Google Fonts.

## How the opponent plays like a human

`oppTurn` in `app.js`:
1. Analyze the position (MultiPV 4, depth 10) to grade the player's last move.
2. Opening: `pickBook` picks a weighted common reply from `BOOKT` for the first plies.
3. Otherwise a second shallow search at `depthFor(elo)` (MultiPV 6), then `pickMove` samples with a softmax whose temperature drops with Elo (`ELO_T`), plus a small chance of a careless move (`ELO_B`).
4. Analyze the resulting position (MultiPV 3) for the player's coaching, and a null-move search (`threatOf`) to find what the opponent threatens.
5. Think time scales with position complexity; recaptures and book moves are quick.

## Coach panel (top to bottom)

1. Their move: why they played it, their approach, what they are planning (threats, with red arrows).
2. Your options: focus headline, opportunities, top 3 candidate moves.
3. Your best move now: blue arrow, reason, expected line, link to the game plan.
4. Game plan: phase strip (Opening, Middlegame, Endgame) and three milestone tiers per phase that unlock in order.

"Your last move" review sits under the board. "Hide answers" hides sections 2 and 3's moves.

Coach on/off: the header button "Coach: on/off" and the setup dialog choice ("Always on" / "When I ask") set `S.coach`, saved in localStorage `cc-coach` (default on). Off adds `nocoach` to `<body>`, and CSS hides the four cards, "Your last move", "Hide answers", the red/green/blue hint arrows (`#ag .a-r/.a-g/.a-b`) and the hanging-piece rings. The opponent's orange move arrow and the Moves list stay. "Help with this move" (`#peek`, shown only when off) adds `peek` to show everything for the current move; `setPeek(false)` runs when the player moves or starts a game, and `finish()` sets it so the game summary always shows. The coach keeps computing in the background either way, so peeking is instant and grades are kept.

## Battle mode

Header button cycles `FX.lvl`: 2 = R (cartoon gore, paper-cutout stepped motion, mountain backdrop, tombstone and ghost aftermath), 0 = off, 1 = PG-13 (smooth, no blood). Stored in localStorage `cc-battle`. Sound is synthesized with WebAudio (`SND`), toggle stored in `cc-sound`.

All of this lives in `battle.js`. Fight flow (`battle()`): intro and taunts, `brawl()` (health bars, clash, counter, block on underdog fights, 3-hit combo), then a finisher chosen from `FIN` (PG-13) or `FIN_R` (R) by attacker type, run by `attack2`/`attackR` and `finisher`/`finisherR`. Checkmate plays `mateScene()`. Tapping the stage skips a fight. Battle dialogue is deliberately over-the-top Gen Z slang; coaching text stays plain and clear.

## Conventions

- Never use em dashes in UI text.
- No emoji in UI text.
- Keep coach explanations short, concrete, and in plain English.
- Text built from engine or game data goes through `esc()` before entering HTML.
- Keep it dependency-light: no bundler, no npm runtime packages.

## Testing locally

```
python3 -m http.server 8765
```

Open http://localhost:8765/ . Appending `#debug` exposes `window.__cc` (state) and `window.__fx` (`battle`, `mateScene`) for scripted checks, for example `__fx.battle({t:'q',c:'w'},{t:'n',c:'b'},'explode')`. Playwright with headless Chrome works for screenshots and simulated games (Stockfish loads from jsDelivr, so it needs network access).

## Regression test

`tests/regression.js` is a Playwright script. It serves the repo itself (no separate server needed), then:

- plays about 10 moves as White at 800 and at 1600 Elo, checking after every opponent reply that all four coach sections are filled in and that "Your last move" appears;
- cycles the Battles button through PG-13, off and R and runs one capture fight at each level;
- plays the checkmate finale and closes it;
- picks "When I ask" in setup and checks that the coach and hints are hidden, that "Help with this move" shows all four sections for one move only, and that the setting survives a reload.

It fails on any console error or page error, a missing coach section, or Stockfish not loading. The favicon 404 is ignored because the site has no favicon. One run takes about a minute and a half and needs network access for jsDelivr.

```
cd tests
npm install
npm test
```

It uses the installed Google Chrome. Without Chrome, run `npx playwright install chromium` once. Set `HEADED=1` to watch it and `MOVES=4` for a quicker run. Run it before every push.

## Deploy

Commit and push to `main`. GitHub Pages rebuilds in about a minute.

GitHub Pages caches files for about 10 minutes, so `index.html` loads every local asset with a version query (`styles.css?v=20261215`, `coach.js?v=...`, `battle.js?v=...`, `app.js?v=...`). When a push changes any CSS or JS file, set all four to the same new value (the date, YYYYMMDD, plus a letter if needed for a second deploy that day) so visitors never mix old and new files. The regression test fails if the four values differ or one is missing.
