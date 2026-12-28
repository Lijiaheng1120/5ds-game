const { chromium } = require('playwright');
const out = __dirname + '/shots';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://127.0.0.1:8765/?fast');
  await page.click('#mFree'); await page.click(".hero[data-k=\"jack\"][data-side=\"mine\"]"); await page.click(".hero[data-k=\"yusei\"][data-side=\"opp\"]"); await page.click("#bStart");
  for (let i = 0; i < 300; i++) { const ok = await page.$('#bEnd:not([disabled])'); if (ok) break; const b = await page.$('.modal .opts button'); if (b) await b.click().catch(()=>{}); await page.waitForTimeout(50); }
  await page.evaluate(() => { localStorage.setItem('ygo-speed', 'normal'); document.querySelector('#speed').value = 'normal'; document.querySelector('#speed').dispatchEvent(new Event('change')); });
  await page.evaluate(() => {
    const d = window.__ygo.duel, me = d.P(0), op = d.P(1);
    const grab = (pl, id) => { for (const a of ['deck', 'hand', 'extra', 'gy']) { const i = pl[a].findIndex((c) => c.id === id); if (i >= 0) return pl[a].splice(i, 1)[0]; } };
    for (const pl of [me, op]) { for (let k = 0; k < pl.monsters.length; k++) { if (pl.monsters[k]) pl.gy.push(pl.monsters[k]); pl.monsters[k] = null; pl.st[k] = null; } }
    d.turn = 3; d.current = 0; d.phase = 'main';
    const rd = grab(me, 'red_dragon'); d.place(0, rd, 'atk', 'synchro'); rd.summonTurn = 1;
    const ma = grab(me, 'mad_archfiend'); d.place(0, ma, 'atk', 'normal'); ma.summonTurn = 1;
    d.place(1, grab(op, 'quillbolt'), 'def', 'special');
    d.place(1, grab(op, 'max_warrior'), 'def', 'special');
    window.__ygo.render();
  });
  await page.click('#bBattle'); await page.waitForTimeout(1300);
  await page.click('#p0 .card.can:has(.c-name:text-is("红莲魔龙"))'); await page.click('#menu button:has-text("攻击")');
  await page.click('#p1 .card.target >> nth=0');
  const shots = [[350, 'b1-declare'], [500, 'b2-clash'], [600, 'b3-destroy'], [900, 'b4-effect'], [1200, 'b5-hellfire']];
  for (const [t, n] of shots) { await page.waitForTimeout(t); await page.screenshot({ path: out + `/${n}.png` }); }
  await page.waitForSelector('#bEnd:not([disabled])', { timeout: 20000 });
  await page.click('#p0 .card.can'); await page.click('#menu button:has-text("攻击")'); await page.click('#bDirect');
  await page.waitForTimeout(1100); await page.screenshot({ path: out + '/b6-direct-damage.png' });
  await page.waitForSelector('#bEnd:not([disabled])', { timeout: 20000 });
  await page.screenshot({ path: out + '/b7-after.png' });
  console.log(JSON.stringify({ errors, lp: await page.evaluate(() => window.__ygo.duel.P(1).lp) }));
  await browser.close();
})();
