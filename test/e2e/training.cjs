'use strict';
const assert = require('node:assert/strict');

module.exports = async function training(browser, baseURL) {
  const page = await browser.newPage({ viewport: { width: 320, height: 720 }, hasTouch:true, reducedMotion:'reduce' });
  page.setDefaultTimeout(8000);
  const issues = [];
  page.on('pageerror', e => issues.push(e.stack));
  page.on('response', r => { if (r.status() >= 400) issues.push(r.url()); });
  page.on('dialog', d => d.accept());
  const saved = () => page.evaluate(() => ['ygo-progress-v1','ygo-review-v1','ygo-decks'].map(key => localStorage.getItem(key)));
  const hand = () => page.locator('#trCards button').evaluateAll(nodes => nodes.map(n => n.getAttribute('aria-label')));
  const fits = async () => {
    const failed = await page.evaluate(() => [...document.querySelectorAll('.tr-page button,.tr-page select,.tr-page input')].filter(el => {
      const r = el.getBoundingClientRect();
      return r.x < -1 || r.right > innerWidth + 1 || r.width < 30;
    }).map(el => el.id || el.outerHTML.slice(0,60)));
    assert.deepEqual(failed, []);
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  };
  try {
    await page.goto(baseURL + '/?fast&training');
    const snapshot = await saved();
    assert.equal((await hand()).length,5);
    await fits();
    await page.selectOption('#trDeck',{ label:'真红眼龙骑兵 · 强化' });
    await page.fill('#trSeed','48');
    await page.tap('#trForm button');
    const natural = await hand();
    await page.selectOption('#trA','p6172122');
    await page.selectOption('#trB','p6172122');
    await page.tap('#trSet');
    assert.deepEqual((await hand()).slice(0,2), ['真红眼结合','真红眼结合']);
    assert.match(await page.innerText('#trNotes'),/可直接融合.*龙骑兵/s);
    await page.tap('#trDraw');
    assert.deepEqual((await hand()).slice(0,2), ['真红眼结合','真红眼结合']);
    assert.equal(await page.inputValue('#trSeed'),'49');
    await page.tap('#trFind');
    await page.locator('#trStatus:has-text("已找到")').waitFor();
    assert.equal(await page.inputValue('#trSeed'),'50');
    assert.deepEqual((await hand()).slice(0,2), ['真红眼结合','真红眼结合']);
    await page.tap('#trCards button[data-slot="4"]');
    assert.equal(await page.inputValue('#trSlot'),'4');
    await page.selectOption('#trSwap',{ index:1 });
    assert.equal(await page.locator('#trCards [aria-pressed=true]').count(),3);
    await page.tap('#trUnlock');
    await page.fill('#trSeed','48');
    await page.tap('#trForm button');
    assert.deepEqual(await hand(),natural);
    await page.tap('#trSwitch');
    assert.match(await page.innerText('#trDeck option:checked'),/真红眼龙骑兵.*竞技/);
    assert.equal(await page.inputValue('#trB'),'p6172122');
    await page.selectOption('#trA','p46986414');
    await page.tap('#trSet');
    await page.selectOption('#trOpponent','blueEyes');
    const fixed = await hand();
    assert.deepEqual(fixed.slice(0,2), ['黑魔导','真红眼结合']);
    await fits();
    const actual = () => page.evaluate(() => __ygo.duel.players.map(p => ({
      hand:p.hand.map(c=>c.def.name),deck:p.deck.map(c=>c.id)
    })));
    await page.tap('#trStart');
    await page.waitForSelector('#bEnd:enabled');
    const first = await actual();
    assert.deepEqual(first[0].hand,fixed);
    await page.tap('#bQuit');
    assert.deepEqual(await hand(),fixed);
    assert.equal(await page.inputValue('#trOpponent'),'blueEyes');
    await page.tap('#trStart');
    await page.waitForSelector('#bEnd:enabled');
    assert.deepEqual(await actual(),first);
    await page.evaluate(() => __ygo.run(() => __ygo.duel.lose(1,'卡组抽空')));
    await page.waitForSelector('#goBack');
    assert.match(await page.innerText('.modal'),/本次训练 1 胜 \/ 1 局/);
    await page.tap('#goBack');
    assert.deepEqual(await hand(),fixed);
    assert.deepEqual(await saved(),snapshot);

    await page.setViewportSize({ width:1060,height:840 });
    await page.selectOption('#trDeck',{ label:'进阶 · 星轨超量' });
    await page.selectOption('#trA','star_frame');
    await page.tap('#trSet');
    await page.locator('#trNotes:has-text("超量示例")').waitFor();
    await fits();
    await page.goto(baseURL + '/?fast&build');
    await page.tap('#dTrain');
    assert.match(await page.innerText('.tr-page'),/补齐卡组/);
    await page.tap('#trBack');
    await page.selectOption('#dTpl','competitive-flameWingman');
    await page.fill('#dName','未保存的训练稿');
    await page.fill('#dQ','羽毛人');
    await page.tap('#dTrain');
    assert.match(await page.innerText('#trDeck option:checked'),/未保存的训练稿/);
    await page.tap('#trBack');
    assert.equal(await page.inputValue('#dName'),'未保存的训练稿');
    assert.equal(await page.inputValue('#dQ'),'羽毛人');
    assert.deepEqual(await saved(),snapshot);
    await page.goto(baseURL + '/?fast&lab');
    await page.tap('#labTrain');
    assert.match(await page.innerText('#trDeck option:checked'),/不动游星/);
    await page.tap('#trBack');
    await page.waitForSelector('#labTrain');
    assert.deepEqual(issues,[]);
  } finally {
    await page.close();
  }
};
