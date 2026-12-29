// 用法：NODE_PATH=<含 playwright 的 node_modules> node test/e2e/play.cjs [url]
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:8765/?fast';
const out = __dirname + '/shots';
(async () => {
  require('fs').mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1360, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.screenshot({ path: out + '/0-start.png' });
  await page.click('#mFree'); await page.click(".hero[data-k=\"yusei\"][data-side=\"mine\"]"); await page.click("#bStart");
  const idle = async () => { for (let i = 0; i < 60; i++) {
    if (await page.$('.modal h2:has-text("胜利"), .modal h2:has-text("败北")')) return true;
    if (await page.$('.modal')) { const b = await page.$('.modal .opts button') || await page.$('.modal #mNo') || await page.$('.modal button'); if (b) await b.click(); }
    const end = await page.$('#bEnd:not([disabled])'); const over = await page.$('.modal h2:has-text("胜利"), .modal h2:has-text("败北")');
    if (end || over) return !!over; await page.waitForTimeout(100); } return false; };
  let synchros = 0, shot = 1;
  const t0 = Date.now();
  for (let t = 0; t < 40 && Date.now() - t0 < 150000; t++) {
    if (await idle()) break;
    // 召唤 / 发动：点可操作的手牌，选菜单第一项
    for (let k = 0; k < 4; k++) {
      const c = await page.$('#p0 .hand .card.can'); if (!c) break;
      await c.click(); const item = await page.$('#menu button'); if (!item) break; await item.click();
      await page.waitForTimeout(100); if (await idle()) break;
    }
    const syn = await page.$('#bSyn:not([disabled])');
    if (syn) { await syn.click(); await page.waitForSelector('.modal'); await page.click('.modal .opts button'); await page.click('#bSynOk'); synchros++;
      await page.waitForTimeout(300); await page.screenshot({ path: out + `/${shot++}-synchro.png` }); await idle(); }
    const bat = await page.$('#bBattle:not([disabled])');
    if (bat) { await bat.click(); await page.waitForTimeout(100);
      for (let k = 0; k < 3; k++) { const a = await page.$('#p0 .card.can'); if (!a) break;
        const direct = await a.evaluate((el) => el.classList.contains('direct-ready'));
        await a.click();
        if (direct) { if (await idle()) break; continue; }
        const atk = await page.$('#menu button:has-text("攻击")'); if (!atk) break; await atk.click();
        const dir = await page.$('#bDirect'); if (dir) await dir.click(); else { const tg = await page.$('#p1 .card.target'); if (tg) await tg.click(); else break; }
        if (await idle()) break; } }
    if (await page.$('.modal h2:has-text("胜利"), .modal h2:has-text("败北")')) break;
    const end = await page.$('#bEnd:not([disabled])'); if (end) await end.click();
  }
  await page.screenshot({ path: out + '/final.png' });
  const logTail = await page.$$eval('#log div', (ds) => ds.slice(-8).map((d) => d.textContent));
  const result = await page.$eval('body', (b) => (b.querySelector('.modal h2') || {}).textContent || 'unfinished');
  console.log(JSON.stringify({ result, synchros, errors, logTail }, null, 1));
  await browser.close();
})();
