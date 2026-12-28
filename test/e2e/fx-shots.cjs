// 截取各类动画的关键帧：NODE_PATH=... node test/e2e/fx-shots.cjs
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:8765/';
const out = __dirname + '/shots';
(async () => {
  require('fs').mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.evaluate(() => localStorage.setItem('ygo-speed', 'normal'));
  await page.reload();
  await page.screenshot({ path: out + '/fx-0-start.png' });
  await page.click('#mFree'); await page.click(".hero[data-k=\"yusei\"][data-side=\"mine\"]"); await page.click("#bStart");
  // 等到轮到我
  for (let i = 0; i < 400; i++) {
    const ok = await page.evaluate(() => { const d = window.__ygo.duel; return d && d.current === 0 && !document.querySelector('#bEnd[disabled]') && !!document.querySelector('#bEnd'); });
    if (ok) break;
    if (await page.$('.modal .opts button')) await page.click('.modal .opts button').catch(() => {});
    await page.waitForTimeout(100);
  }
  await page.screenshot({ path: out + '/fx-1-board.png' });
  // 布置：手牌加入废品同调士，墓地放疾行战士
  await page.evaluate(() => {
    const d = window.__ygo.duel, pl = d.P(0);
    const take = (id) => { let i = pl.deck.findIndex((c) => c.id === id); if (i < 0) { i = pl.hand.findIndex((c) => c.id === id); return pl.hand[i]; } const c = pl.deck.splice(i, 1)[0]; pl.hand.push(c); return c; };
    const sw = take('speed_warrior'); pl.hand.splice(pl.hand.indexOf(sw), 1); pl.gy.push(sw);
    take('junk_synchron'); take('tuning');
    pl.summonsLeft = 1; d.phase = 'main';
    for (let k = 0; k < pl.monsters.length; k++) pl.monsters[k] = null;
    window.__ygo.render();
  });
  await page.hover('.hand .card:has(.c-name:text-is("废品同调士"))');
  await page.waitForTimeout(200);
  await page.screenshot({ path: out + '/fx-2-hover-preview.png' });
  await page.click('.hand .card:has(.c-name:text-is("废品同调士"))');
  await page.waitForTimeout(150);
  await page.screenshot({ path: out + '/fx-3-menu.png' });
  await page.click('#menu button');
  await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/fx-4-summon.png' });
  // 复活选择弹窗
  await page.waitForSelector('.modal .opts button', { timeout: 5000 });
  await page.screenshot({ path: out + '/fx-5-choose.png' });
  await page.click('.modal .opts button');
  await page.waitForTimeout(700);
  await page.screenshot({ path: out + '/fx-6-effect.png' });
  await page.waitForSelector('#bSyn:not([disabled])', { timeout: 15000 });
  await page.click('#bSyn');
  await page.waitForSelector('.modal');
  await page.click('.modal .opts button');
  await page.click('#bSynOk');
  for (const [t, n] of [[700, 'a-gather'], [1500, 'b-rings'], [2300, 'c-stars'], [3300, 'd-reveal'], [4400, 'e-chant']]) {
    await page.waitForTimeout(t - (n === 'a-gather' ? 0 : 0));
    await page.screenshot({ path: out + `/fx-7${n}.png` });
  }
  await page.waitForSelector('#bEnd:not([disabled])', { timeout: 20000 });
  await page.screenshot({ path: out + '/fx-8-after.png' });
  // 发动调律（魔法动画）
  const tun = await page.$('.hand .card:has(.c-name:text-is("调律"))');
  if (tun) { await tun.click(); await page.click('#menu button:has-text("发动")'); await page.waitForTimeout(800); await page.screenshot({ path: out + '/fx-9-activate.png' }); }
  await page.waitForSelector('#bEnd:not([disabled])', { timeout: 20000 });
  // 攻击
  const bat = await page.$('#bBattle:not([disabled])');
  if (bat) {
    await bat.click(); await page.waitForTimeout(1300);
    const a = await page.$('#p0 .card.can');
    if (a) { await a.click(); await page.click('#menu button:has-text("攻击")');
      const dir = await page.$('#bDirect'); if (dir) await dir.click(); else await page.click('#p1 .card.target');
      await page.waitForTimeout(450); await page.screenshot({ path: out + '/fx-10-declare.png' });
      await page.waitForTimeout(500); await page.screenshot({ path: out + '/fx-11-clash.png' });
      await page.waitForTimeout(500); await page.screenshot({ path: out + '/fx-12-damage.png' }); }
  }
  await page.click('#bDex').catch(() => {});
  await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/fx-13-dex.png' });
  console.log(JSON.stringify({ errors }, null, 1));
  await browser.close();
})();
