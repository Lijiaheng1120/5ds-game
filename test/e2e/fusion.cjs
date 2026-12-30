'use strict';
const assert = require('node:assert/strict');

module.exports = async function checkFusion(browser, baseURL) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
  const errors = [];
  page.setDefaultTimeout(10000);
  page.on('pageerror', err => errors.push(err.message));
  page.on('response', res => { if (res.status() >= 400) errors.push(res.status() + ' ' + res.url()); });
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  const basic = '.lesson[data-i="10"]', advanced = '.lesson[data-i="11"]';
  const spells = page.locator('#p0 .hand .card.can.tutorial-focus:has(.c-name:text-is("融合"))');
  const progress = () => page.evaluate(() => {
    const s = YGOProgress.get();
    return [s.gems, s.tutorial['fusion-basic'] || 0, s.tutorial['puzzle-fusion'] || 0,
      s.stats.duels || 0, s.stats.fusions || 0, s.replays.length];
  });
  const cast = async () => {
    await spells.first().tap();
    await page.tap('#menu button:has(span:text-is("发动"))');
  };
  const train = async () => {
    await page.tap('#bSkill.tutorial-focus-btn:enabled');
    assert.match(await page.innerText('.modal .opts'), /爆炎女郎.*融合/);
    await page.tap('.modal .opts .opt button');
    await spells.first().waitFor();
    assert.equal(await spells.count(), 1);
    assert.ok(await page.isDisabled('#bSkill'));
    await cast();
    await page.waitForSelector('.tutorial-result #tNext');
    assert.match(await page.innerText('#p0 .zone .card.fusion'), /火焰翼人/);
    assert.deepEqual(await page.evaluate(() => __ygo.duel.stats[0].fusions), ['p35809262']);
  };
  try {
    await page.goto(baseURL + '/?fast');
    await page.tap('#mTutorial');
    assert.ok(await page.isEnabled(basic));
    assert.ok(await page.isDisabled(advanced));
    const [gems] = await progress();
    await page.tap(basic);
    await train();
    assert.match(await page.innerText('.tutorial-reward'), /首通.*120/);
    assert.deepEqual(await progress(), [gems + 120, 1, 0, 0, 0, 0]);

    // 第一次只完成一段融合就结束回合，重试应恢复全部素材与两张魔法。
    await page.tap('#tNext');
    await spells.first().waitFor();
    assert.equal(await spells.count(), 2);
    await cast();
    await page.waitForSelector('#bEnd:enabled');
    assert.match(await page.innerText('.coach-hint'), /第二次融合/);
    await page.tap('#bEnd');
    await page.waitForSelector('#tRetry');
    assert.match(await page.innerText('.tutorial-result'), /本回合已经结束/);
    assert.deepEqual(await progress(), [gems + 120, 1, 0, 0, 0, 0]);
    await page.tap('#tRetry');
    await spells.first().waitFor();
    assert.equal(await spells.count(), 2);
    assert.deepEqual(await page.evaluate(() => __ygo.duel.stats[0].fusions), []);
    await cast();
    await cast();
    await page.waitForSelector('.tutorial-result #tNext');
    assert.match(await page.innerText('.tutorial-reward'), /首通.*250/);
    assert.match(await page.innerText('#p0 .zone .card.fusion'), /闪耀光焰翼人/);
    assert.deepEqual(await page.evaluate(() => __ygo.duel.stats[0].fusions), ['p35809262', 'p25366484']);
    await page.tap('#tNext');
    await page.waitForSelector(advanced + '.done');

    // 刷新后保留两关的进度。重复完成只更新次数，不再发宝石或写入实战战绩。
    await page.reload();
    await page.tap('#mTutorial');
    assert.equal(await page.locator('.lesson.done').count(), 2);
    assert.deepEqual(await progress(), [gems + 370, 1, 1, 0, 0, 0]);
    await page.tap(basic);
    await train();
    assert.match(await page.innerText('.tutorial-reward'), /再次完成/);
    assert.deepEqual(await progress(), [gems + 370, 2, 1, 0, 0, 0]);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
};
