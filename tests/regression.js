// Regression test: plays about 10 moves at 800 and 1600 Elo, checks the four coach
// sections after every opponent reply, runs one battle at each intensity (off, PG-13, R),
// the checkmate finale and the Coach on/off toggle, and fails on any console error or page error.
//
// Run:  cd tests && npm install && npm test
// Env:  HEADED=1 to watch, MOVES=n to change the number of moves per game.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const MOVES = +process.env.MOVES || 10;
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const failures = [];
const fail = msg => { failures.push(msg); console.log('  FAIL ' + msg); };
const ok = msg => console.log('  ok   ' + msg);

// Minimal static server for the repo root (the same files GitHub Pages serves).
function serve() {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split(/[?#]/)[0]);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}

async function launch() {
  const headless = !process.env.HEADED;
  try { return await chromium.launch({ channel: 'chrome', headless }); }
  catch (e) { return chromium.launch({ headless }); } // bundled Chromium: npx playwright install chromium
}

// Attach error listeners. The site has no favicon, so the browser's own favicon 404 is ignored.
function watch(page, label) {
  page.on('console', m => {
    if (m.type() !== 'error') return;
    if (/favicon\.ico$/.test((m.location() || {}).url || '')) return;
    fail(`${label}: console error: ${m.text()}`);
  });
  page.on('pageerror', e => fail(`${label}: page error: ${e.message}`));
}

async function checkCoach(page, label, oppMoved) {
  const c = await page.evaluate(() => {
    const g = id => document.getElementById(id), t = id => g(id).innerText;
    return {
      theirs: /Why:/.test(t('theirs')) && /What they are planning/.test(t('theirs')),
      theirsWaiting: /You move first|Waiting for their first move/.test(t('theirs')),
      opts: !!g('opts').querySelector('h3') && /Opportunities/.test(t('opts')),
      cands: g('opts').querySelectorAll('.cands li').length,
      best: !!g('best').querySelector('h3') && /Expected line/.test(t('best')),
      plan: g('plan').querySelectorAll('.tier').length,
      over: window.__cc.over,
    };
  });
  const miss = [];
  if (oppMoved ? !c.theirs : !(c.theirs || c.theirsWaiting)) miss.push('1 Their move');
  if (!c.opts || c.cands < 1) miss.push('2 Your options');
  if (!c.best) miss.push('3 Your best move');
  if (c.plan < 1) miss.push('4 Game plan');
  if (miss.length) fail(`${label}: missing coach section(s): ${miss.join(', ')}`);
  return !miss.length;
}

async function playGame(browser, base, elo) {
  const label = `elo ${elo}`;
  console.log(`\nGame at ${elo}`);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  watch(page, label);
  await page.goto(base + '#debug');
  await page.evaluate(e => { const r = document.getElementById('eloR'); r.value = e; r.dispatchEvent(new Event('input')); }, elo);
  await page.click('#go');
  await page.waitForFunction(() => /Stockfish 10|lighter/.test(document.getElementById('engSt').textContent), null, { timeout: 30000 });
  const eng = await page.textContent('#engSt');
  if (/Stockfish 10/.test(eng)) ok('Stockfish loaded'); else fail(`${label}: Stockfish did not load (${eng})`);
  const opp = await page.textContent('#oppName');
  if (opp.includes(String(elo))) ok(`opponent set to ${elo}`); else fail(`${label}: opponent label is "${opp}"`);

  // Skip any capture fight that appears during play by tapping the stage (a real user action).
  const skipper = setInterval(() => page.click('.bx .stage', { timeout: 200 }).catch(() => {}), 300);
  let played = 0, sectionsOk = 0;
  try {
    for (; played < MOVES; played++) {
      await page.waitForFunction(() => { const S = window.__cc; return S.over || (!S.busy && S.game.turn() === S.me && S.U.length > 0); }, null, { timeout: 90000 });
      if (await page.evaluate(() => window.__cc.over)) { ok(`game ended after ${played} moves`); break; }
      if (await checkCoach(page, `${label} move ${played + 1}`, played > 0)) sectionsOk++;
      if (played > 0 && await page.evaluate(() => document.getElementById('last').classList.contains('hide'))) fail(`${label}: "Your last move" review missing at move ${played + 1}`);
      // Pick one of the top 3 engine moves so games vary and captures happen.
      const uci = await page.evaluate(() => { const U = window.__cc.U; return U[Math.floor(Math.random() * Math.min(3, U.length))].uci; });
      await page.click(`#board [data-s="${uci.slice(0, 2)}"]`);
      await page.click(`#board [data-s="${uci.slice(2, 4)}"]`);
      if (uci.length > 4) await page.click(`#promoBtns [data-p="${uci[4]}"]`);
    }
  } finally { clearInterval(skipper); }
  const hist = await page.evaluate(() => window.__cc.hist.map(m => m.san).join(' '));
  ok(`played ${played} moves, coach sections complete on ${sectionsOk}: ${hist}`);
  if (played < Math.min(3, MOVES)) fail(`${label}: only ${played} moves played`);
  await ctx.close();
}

async function battles(browser, base) {
  console.log('\nBattles');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  watch(page, 'battles');
  await page.goto(base + '#debug');
  await page.click('#go');
  await page.waitForFunction(() => { const S = window.__cc; return !S.busy && S.U.length > 0; }, null, { timeout: 60000 });
  // Header button cycles R (2) -> PG-13 (1) -> off (0) -> R. Default is R.
  const fights = [['PG-13', 1, { t: 'r', c: 'w' }, { t: 'b', c: 'b' }], ['off', 0, { t: 'q', c: 'w' }, { t: 'n', c: 'b' }], ['R', 2, { t: 'n', c: 'b' }, { t: 'q', c: 'w' }]];
  for (const [name, lvl, A, D] of fights) {
    await page.click('#fxb');
    const btn = await page.textContent('#fxb');
    if (btn !== 'Battles: ' + name) fail(`battle button shows "${btn}", expected "Battles: ${name}"`);
    if (await page.evaluate(() => __fx.FX.lvl) !== lvl) fail(`FX.lvl is not ${lvl} after cycling to ${name}`);
    const t0 = Date.now();
    const seen = page.evaluate(([A, D]) => { const p = __fx.battle(A, D); const had = !!document.querySelector('.bx .stage'); return p.then(() => ({ had, left: !!document.querySelector('.bx .stage') })); }, [A, D]);
    const r = await Promise.race([seen, sleep(30000).then(() => null)]);
    const ms = Date.now() - t0;
    if (!r) { fail(`${name} battle did not finish within 30 s`); continue; }
    if (lvl === 0 ? r.had : !r.had) fail(`${name} battle: stage ${r.had ? 'shown' : 'not shown'}`);
    if (r.left) fail(`${name} battle: stage not removed afterwards`);
    ok(`${name} battle ${A.t} takes ${D.t}: ${lvl ? 'played' : 'skipped'} in ${(ms / 1000).toFixed(1)} s`);
  }
  // Checkmate finale (R), then close it with "Review the game".
  await page.evaluate(() => { window.__mp = __fx.mateScene(true, { t: 'q', c: 'w' }, 'Qxf7#'); });
  try {
    await page.waitForFunction(() => { const b = document.querySelector('.mate .mbtns'); return b && b.style.visibility === 'visible'; }, null, { timeout: 25000 });
    await page.click('.mate .mb1');
    await page.evaluate(() => window.__mp);
    if (await page.$('.mate')) fail('checkmate overlay not removed'); else ok('checkmate finale played and closed');
  } catch (e) { fail('checkmate finale: ' + e.message.split('\n')[0]); }
  await ctx.close();
}

// Coach toggle: "When I ask" hides the coaching and hint arrows, "Help with this move" shows them
// for one move, and the choice is saved across reloads.
async function coachToggle(browser, base) {
  console.log('\nCoach toggle');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  watch(page, 'coach toggle');
  await page.goto(base + '#debug');
  await page.evaluate(() => localStorage.setItem('cc-battle', '0'));
  await page.reload();
  await page.click('#coachSeg [data-v="0"]');
  await page.click('#go');
  const myTurn = () => page.waitForFunction(() => { const S = window.__cc; return !S.over && !S.busy && S.game.turn() === S.me && S.U.length > 0; }, null, { timeout: 90000 });
  const state = () => page.evaluate(() => {
    const shown = id => { const e = document.getElementById(id); return getComputedStyle(e).display !== 'none' && !e.classList.contains('hide'); };
    return { btn: document.getElementById('coachb').textContent, cards: ['theirs', 'opts', 'best', 'plan', 'last'].filter(shown), peekBtn: shown('peek'),
      hints: [...document.querySelectorAll('#ag line')].filter(l => getComputedStyle(l).display !== 'none' && l.getAttribute('class') !== 'a-o').length,
      rings: [...document.querySelectorAll('.sq.hang')].filter(e => getComputedStyle(e, '::after').display !== 'none').length };
  });
  for (const [f, t] of [['e2', 'e4'], ['d2', 'd4']]) { await myTurn(); await page.click(`#board [data-s="${f}"]`); await page.click(`#board [data-s="${t}"]`); }
  await myTurn();
  let st = await state();
  if (st.btn !== 'Coach: off' || st.cards.length || !st.peekBtn || st.hints || st.rings) fail(`coach off: expected everything hidden, got ${JSON.stringify(st)}`); else ok('coach off hides cards, review and hint arrows');
  await page.click('#peek');
  st = await state();
  if (st.cards.length < 5 || !st.hints) fail(`help with this move: expected coach shown, got ${JSON.stringify(st)}`);
  else if (await checkCoach(page, 'help with this move', true)) ok('help with this move shows all four sections and hints');
  const uci = await page.evaluate(() => window.__cc.U[0].uci);
  await page.click(`#board [data-s="${uci.slice(0, 2)}"]`); await page.click(`#board [data-s="${uci.slice(2, 4)}"]`);
  await myTurn();
  st = await state();
  if (st.cards.length) fail(`help did not switch off after moving: ${JSON.stringify(st)}`); else ok('help switches off after the move');
  await page.reload();
  if (await page.textContent('#coachb') !== 'Coach: off' || await page.getAttribute('#coachSeg [data-v="0"]', 'aria-pressed') !== 'true') fail('coach setting not saved across reload'); else ok('coach setting saved');
  await page.click('#coachSeg [data-v="1"]');
  if (await page.evaluate(() => document.body.classList.contains('nocoach'))) fail('Always on did not turn the coach back on'); else ok('Always on restores the coach');
  await ctx.close();
}

(async () => {
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}/`;
  // Every local CSS/JS tag in index.html must carry the same ?v= cache-busting value.
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const tags = [...html.matchAll(/(?:src|href)="((?!https?:)[^"]+\.(?:js|css)(?:\?[^"]*)?)"/g)].map(m => m[1]);
  const vers = new Set(tags.map(t => (t.match(/\?v=([\w.-]+)$/) || [])[1]));
  if (!tags.length || vers.size !== 1 || vers.has(undefined)) fail(`index.html asset versions must match and be present: ${tags.join(', ')}`);
  else ok(`asset version ${[...vers][0]} on ${tags.length} files`);
  const browser = await launch();
  console.log(`Serving ${ROOT} at ${base} (${browser.version()})`);
  try {
    await playGame(browser, base, 800);
    await playGame(browser, base, 1600);
    await battles(browser, base);
    await coachToggle(browser, base);
  } catch (e) { fail('unexpected: ' + e.message.split('\n')[0]); }
  await browser.close();
  srv.close();
  console.log(failures.length ? `\nFAILED (${failures.length})\n- ${failures.join('\n- ')}` : '\nPASSED');
  process.exit(failures.length ? 1 : 0);
})();
