// v5：主菜单 / 剧情对话 / 任务 / 卡包 / 图鉴分页 / 用克罗卡组完整打一局
const { chromium } = require('playwright');
const out = __dirname + '/shots';
(async () => {
  require('fs').mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  await page.goto('http://127.0.0.1:8765/?fast');
  await page.evaluate(() => localStorage.clear()); await page.reload();
  await page.screenshot({ path: out + '/v5-menu.png' });
  // 图鉴
  await page.click('#mDex'); await page.waitForTimeout(800);
  await page.selectOption('#fImpl', 'full'); await page.waitForTimeout(300);
  await page.hover('#pool .pc >> nth=3'); await page.waitForTimeout(500);
  await page.screenshot({ path: out + '/v5-dex.png' });
  await page.fill('#dQ', '黑羽'); await page.waitForTimeout(600);
  await page.hover('#pool .pc >> nth=0'); await page.waitForTimeout(400);
  await page.screenshot({ path: out + '/v5-dex-bw.png' });
  const pages = await page.$eval('#pageBar', (e) => e.innerText);
  await page.click('#dBack');
  // 剧情
  await page.click('#mStory'); await page.waitForTimeout(300);
  await page.screenshot({ path: out + '/v5-story.png' });
  await page.click('.chap >> nth=0'); await page.waitForTimeout(700);
  await page.screenshot({ path: out + '/v5-dialog.png' });
  await page.click('.dlg-skip');
  const playOut = async () => {
    const t0 = Date.now();
    while (Date.now() - t0 < 150000) {
      if (await page.$('.dlg')) { await page.click('.dlg-skip').catch(() => {}); continue; }
      if (await page.$('#goBack')) return true;
      const m = await page.$('.modal .opts button'); if (m) { await m.click().catch(() => {}); continue; }
      const no = await page.$('.modal #mNo'); if (no) { await no.click().catch(() => {}); continue; }
      const end = await page.$('#bEnd:not([disabled])');
      if (end) {
        const c = await page.$('#p0 .hand .card.can'); if (c) { await c.click(); const it = await page.$('#menu button'); if (it) { await it.click(); await page.waitForTimeout(80); continue; } }
        const syn = await page.$('#bSyn:not([disabled])'); if (syn) { await syn.click(); await page.waitForSelector('.modal'); await page.click('.modal .opts button'); const ok = await page.$('#bSynOk:not([disabled])'); if (ok) await ok.click(); else await page.click('#bCancel'); continue; }
        const bat = await page.$('#bBattle:not([disabled])'); if (bat) { await bat.click(); await page.waitForTimeout(150); continue; }
        const a = await page.$('#p0 .card.can');
        if (a && await page.evaluate(() => window.__ygo.duel.phase === 'battle')) { await a.click(); const atk = await page.$('#menu button:has-text("攻击")'); if (atk) { await atk.click(); const dir = await page.$('#bDirect'); if (dir) await dir.click(); else { const tg = await page.$('#p1 .card.target'); if (tg) await tg.click(); else await page.click('#bCancel'); } continue; } }
        await end.click();
      }
      await page.waitForTimeout(80);
    }
    return false;
  };
  const fin = await playOut();
  await page.screenshot({ path: out + '/v5-result.png' });
  const res = await page.evaluate(() => { const d = window.__ygo.duel; return { winner: d.winner, turn: d.turn, opp: d.P(1).name, myLog: d.logs.slice(-4) }; });
  await page.click('#goBack').catch(() => {});
  // 任务 & 商店
  await page.click('#tbHome').catch(() => {});
  await page.click('#mMission'); await page.waitForTimeout(200);
  await page.screenshot({ path: out + '/v5-missions.png' });
  const claim = await page.$('#bClaimAll:not([disabled])'); if (claim) await claim.click();
  await page.click('#tbHome'); await page.click('#mShop'); await page.waitForTimeout(200);
  await page.click('#bOpen'); await page.waitForTimeout(1500);
  await page.screenshot({ path: out + '/v5-pack.png' });
  // 自由对战：克罗 vs 十六夜秋，截对局画面
  await page.click('#tbHome'); await page.click('#mFree');
  await page.click('.hero[data-k="crow"][data-side="mine"]'); await page.click('.hero[data-k="aki"][data-side="opp"]');
  await page.click('#bStart'); await page.waitForTimeout(1500);
  for (let i = 0; i < 60; i++) { if (await page.$('#bEnd:not([disabled])')) break; const m = await page.$('.modal .opts button'); if (m) await m.click().catch(() => {}); await page.waitForTimeout(100); }
  await page.hover('#p0 .hand .card >> nth=0').catch(() => {}); await page.waitForTimeout(400);
  await page.screenshot({ path: out + '/v5-board.png' });
  console.log(JSON.stringify({ errors: errors.slice(0, 10), pages, fin, res }, null, 1));
  await b.close();
})();
