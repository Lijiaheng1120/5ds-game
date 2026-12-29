'use strict';
const assert = require('node:assert/strict');

module.exports = async function career(browser, baseURL) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  const tap = (q) => page.locator(q).first().tap();
  const fit = async (screen) => {
    const fits = await page.evaluate(() => document.body.scrollWidth <= innerWidth + 1 &&
      [...document.querySelectorAll('.cr-page button, .cr-page select')].every((e) => {
        const r = e.getBoundingClientRect();
        return !r.width || r.left >= -1 && r.right <= innerWidth + 1;
      }));
    assert.ok(fits, screen + ' 页面横向溢出');
  };
  try {
    await page.goto(baseURL + '/?fast');
    await tap('#mCareer');
    await fit('生涯');
    assert.equal(await page.locator('[data-claim]:disabled').count(), 3);
    await tap('[data-career="forge"]');
    await fit('合成');
    await page.fill('#crQuery', 'no results for this card');
    assert.equal(await page.locator('[data-forge]').count(), 0);
    await page.fill('#crQuery', '');
    const first = page.locator('[data-forge]').first();
    const id = await first.getAttribute('data-forge');
    await first.tap();
    await fit('确认合成');
    await tap('#crConfirm');
    assert.equal(await page.textContent('#crShards'), '20');
    assert.equal(await page.evaluate((id) => YGOProgress.get().coll[id], id), 1);
    await tap('#tbHome');
    await tap('#mCampaign');
    await fit('分支剧情');
    await tap('[data-episode="shore"]');
    assert.ok(await page.isDisabled('#voyStart'));
    await tap('[data-episode="dock"]');
    await page.selectOption('#voyDeck', 'jack');
    await tap('#voyStart');
    await page.waitForSelector('#bEnd:enabled');
    assert.ok((await page.textContent('.duel-goal')).includes('停航通知'));
    await page.evaluate(() => __ygo.run(() => __ygo.duel.lose(1, '测试首通')));
    await page.waitForSelector('#goBack');
    assert.equal(await page.evaluate(() => YGOProgress.get().campaign.cleared.dock), true);
    await tap('#goBack');
    assert.equal(await page.inputValue('#voyDeck'), 'jack');
    assert.equal(await page.locator('.voy-outro [data-episode]').count(), 2);
    await tap('.voy-outro [data-episode="shore"]');
    assert.ok(await page.isEnabled('#voyStart'));
    await tap('#tbHome');
    await tap('#mCareer');
    await tap('[data-claim="duels"]');
    assert.equal(await page.textContent('[data-claim="duels"]'), '已领取');
    assert.equal(await page.textContent('#crShards'), '53');
    await tap('[data-career="badges"]');
    await fit('成就');
    await tap('[data-title="first"]');
    await page.reload();
    await tap('#mCareer');
    assert.equal(await page.textContent('.cr-identity h1'), '初露锋芒');
    assert.equal(await page.textContent('[data-claim="duels"]'), '已领取');
    await page.selectOption('#crDifficulty', 'hard');
    await tap('#crPlay');
    await page.waitForSelector('#bEnd:enabled');
    await page.evaluate(() => __ygo.run(() => __ygo.duel.lose(1, '测试每日对手')));
    await tap('#goBack');
    assert.equal(await page.textContent('#crShards'), '65');
    await tap('[data-claim="featured"]');
    assert.equal(await page.textContent('#crShards'), '90');
    await tap('#tbHome');

    // 快进前置章节，再通过游戏自身的行动检查验证两个终章的特殊判定。
    await page.evaluate(() => {
      for (const id of ['shore', 'radio', 'junction']) {
        YGOCampaign.complete(id, { win: true, stats: { spells: 1, traps: 0, synchros: ['stardust'], best: 2500 } });
      }
    });
    await tap('#mCampaign');
    for (const ending of ['signal', 'beacon']) {
      await tap('.voy-list [data-episode="' + ending + '"]');
      await tap('#voyStart');
      await page.waitForSelector('#bEnd:enabled');
      await page.evaluate((ending) => __ygo.run(() => {
        if (ending === 'signal') __ygo.duel.turn = 15;
        else __ygo.duel.stats[0].synchros.push('stardust', 'goyo', 'brionac');
      }), ending);
      await page.waitForSelector('#goBack');
      assert.equal(await page.evaluate(() => __ygo.duel.winner), ending === 'signal' ? 1 : 0);
      assert.equal(await page.evaluate((id) => !!YGOProgress.get().campaign.cleared[id], ending), ending === 'beacon');
      await tap('#goBack');
    }
    await page.setViewportSize({ width: 320, height: 700 });
    await fit('手机结局');
    await page.setViewportSize({ width: 1280, height: 900 });
    await fit('桌面结局');
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
};
