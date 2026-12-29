// 组卡流程：新建 → 套用鬼柳 → 改卡 → 保存 → 用自定义卡组对战鬼柳
const { chromium } = require('playwright');
const out = __dirname + '/shots';
(async () => {
  require('fs').mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('http://127.0.0.1:8765/?fast');
  await page.evaluate(() => localStorage.clear()); await page.reload();
  await page.screenshot({ path: out + '/k-start.png' });
  await page.click('#mBuild');
  await page.selectOption('#dTpl', 'kiryu');
  await page.fill('#dName', '永火星尘');
  // 移除 1 张永火守护者，加入星尘龙需要先腾额外位：移除百眼龙，加星尘龙；再加 2 张废品同调士
  await page.$eval('#dList .li[data-id="infernity_guardian"]', (e) => e.click());
  await page.$eval('#dList .li[data-id="hundred_eyes"]', (e) => e.click());
  await page.selectOption('#fWho', 'yusei');
  await page.fill('#dQ', '星尘龙'); await page.waitForTimeout(400); await page.click('#pool .pc[data-id="stardust"]');
  await page.fill('#dQ', '废品同调士'); await page.waitForTimeout(400); await page.click('#pool .pc[data-id="junk_synchron"]');
  await page.hover('#pool .pc[data-id="junk_synchron"]');
  await page.screenshot({ path: out + '/k-builder.png' });
  const stat = await page.$eval('#dStat', (e) => e.innerText);
  await page.click('#dSave'); await page.click('#mFree');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('ygo-decks')));
  await page.click('[data-slot="opp"]');
  await page.click('.hero[data-k="kiryu"][data-side="opp"]');
  await page.screenshot({ path: out + '/k-start2.png' });
  await page.click('#bStart');
  for (let t = 0; t < 30; t++) {
    for (let i = 0; i < 80; i++) { if (await page.$('#bEnd:not([disabled])') || await page.$('.modal h2:has-text("胜利"), .modal h2:has-text("败北")')) break; const m = await page.$('.modal .opts button'); if (m) await m.click().catch(() => {}); else { const no = await page.$('.modal #mNo'); if (no) await no.click().catch(() => {}); } await page.waitForTimeout(60); }
    if (await page.$('.modal h2:has-text("胜利"), .modal h2:has-text("败北")')) break;
    const c = await page.$('#p0 .hand .card.can'); if (c) { await c.click(); const it = await page.$('#menu button'); if (it) await it.click(); await page.waitForTimeout(80); }
    const bat = await page.$('#bBattle:not([disabled])'); if (bat) { await bat.click(); const a = await page.$('#p0 .card.can'); if (a) { await a.click(); const atk = await page.$('#menu button:has-text("攻击")'); if (atk) { await atk.click(); const dir = await page.$('#bDirect'); if (dir) await dir.click(); else { const tg = await page.$('#p1 .card.target'); if (tg) await tg.click(); } } } }
    for (let i = 0; i < 40; i++) { if (await page.$('#bEnd:not([disabled])') || await page.$('.modal h2:has-text("胜利"), .modal h2:has-text("败北")')) break; const m = await page.$('.modal .opts button'); if (m) await m.click().catch(() => {}); await page.waitForTimeout(60); }
    const e = await page.$('#bEnd:not([disabled])'); if (e) await e.click();
  }
  await page.screenshot({ path: out + '/k-final.png' });
  const res = await page.evaluate(() => { const d = window.__ygo.duel; return { names: d.players.map((p) => p.name), turn: d.turn, winner: d.winner, apu: d.logs.filter((l) => l.includes('地缚神')).length }; });
  console.log(JSON.stringify({ errors, stat, saved: saved.map((d) => ({ name: d.name, main: d.main.length, extra: d.extra })), res }, null, 1));
  await b.close();
})();
