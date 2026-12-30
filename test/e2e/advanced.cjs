'use strict';
const assert = require('node:assert/strict');

module.exports = async function advanced(browser, baseURL) {
  const page = await browser.newPage({ viewport: { width: 360, height: 780 }, hasTouch: true, reducedMotion: 'reduce' });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('response', res => { if (res.status() >= 400) errors.push(res.url()); });
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  const fits = async () => assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  const play = async (name, action) => {
    await page.waitForSelector('#bEnd:enabled');
    await page.locator(`#p0 .hand .card.can:has(.c-name:text-is("${name}"))`).first().tap();
    await page.tap(`#menu button:has(span:text-is("${action}"))`);
  };
  const checkLesson = async () => {
    await page.waitForSelector('#goBack');
    assert.match(await page.innerText('.modal'), /胜利.*练习对局/s);
    await page.tap('#goBack');
    assert.match(await page.innerText('.jr-notice'), /练习完成/);
    assert.deepEqual(await page.evaluate(() => [YGOProgress.stat('duels'), YGOProgress.stat('rituals'),
      YGOProgress.stat('xyzs'), YGOProgress.replays().length, YGOReview.statistics().rows.length]), [0,0,0,0,0]);
  };
  const bridge = async () => {
    await play('星轨架桥机', '通常召唤');
    await page.locator('.modal .opt button:has-text("星轨中继机")').first().tap();
    await page.waitForSelector('#bXyz:enabled');
    await fits();
    await page.tap('#bXyz');
    assert.equal(await page.locator('.modal .card.xyz').count(), 2);
    assert.match(await page.innerText('.modal .rank'), /4 阶/);
  };
  try {
    await page.goto(baseURL + '/?fast&world=advanced');
    await page.tap('[data-lesson=tideRitual]');
    await fits();
    await page.tap('#jrLesson');
    await play('潮汐之仪', '发动');
    await page.tap('.modal .opts button:has-text("深潮王冠鲸")');
    await page.waitForSelector('#goBack');
    assert.deepEqual(await page.evaluate(() => __ygo.duel.stats[0].rituals), ['tide_archon']);
    assert.equal(await page.locator('#p0 .field-card.ritual').count(), 1);
    await checkLesson();
    await page.tap('[data-lesson=starXyz]');
    await page.tap('#jrLesson');
    await bridge();
    await page.tap('#mNo');
    assert.equal(await page.locator('#p0 .field-card.effect').count(), 2);
    await page.tap('#bXyz:enabled');
    await page.tap('.modal .opt button:has-text("星轨蚀日炮")');
    await page.tap('.modal .opts button:has-text("星轨架桥机")');
    await page.waitForSelector('#goBack');
    assert.deepEqual(await page.evaluate(() => __ygo.duel.stats[0].xyzs), ['star_eclipse']);
    assert.match(await page.innerText('#p0 .field-card.xyz .c-tag'), /素材 2/);
    await checkLesson();

    // 真实结算走另一条超量路线。只固定开局种子，实际召唤、取除与抽牌都通过触控完成。
    await page.evaluate(() => { Date.now = () => 1; });
    await page.tap('#jrStart');
    await bridge();
    await page.tap('.modal .opt button:has-text("星轨罗盘")');
    await page.tap('.modal .opts button:has-text("星轨架桥机")');
    await page.waitForSelector('#bEnd:enabled');
    const hand = await page.locator('#p0 .hand .card').count();
    await page.tap('#p0 .field-card.xyz');
    await page.tap('#menu button:has-text("取除")');
    await page.tap('.modal .opt button:has-text("星轨中继机")');
    await page.waitForSelector('#bEnd:enabled');
    assert.match(await page.innerText('#p0 .field-card.xyz .c-tag'), /素材 1/);
    assert.equal(await page.locator('#p0 .hand .card').count(), hand + 1);
    await page.evaluate(() => __ygo.run(() => __ygo.duel.lose(1, '卡组抽空')));
    await page.waitForSelector('#viewReport');
    assert.deepEqual(await page.evaluate(() => [YGOProgress.stat('duels'), YGOProgress.stat('xyzs'),
      YGOProgress.replays().length, YGOReview.statistics().rows.length]), [1,1,1,1]);
    await page.tap('#viewReport');
    assert.match(await page.innerText('.turn-stream'), /超量召唤.*星轨罗盘/s);
    assert.equal(await page.evaluate(() => YGOReviewSchema.validReport(YGOProgress.replays()[0])), true);
    await page.tap('#replaySteps');
    await page.tap('.rv-notes button:has-text("完成超量")');
    assert.match(await page.innerText('#rvBoard'), /4 阶 · 素材 2/);
    await page.locator('[data-step]').last().tap();
    assert.match(await page.innerText('#rvBoard'), /4 阶 · 素材 1/);
    await fits();
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
};
