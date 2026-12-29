'use strict';
const assert = require('node:assert/strict');

module.exports = async function arena(browser, baseURL) {
  const errors = [];
  const context = await browser.newContext({ viewport: { width: 1360, height: 900 }, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !/404|Failed to load resource/.test(msg.text())) errors.push(msg.text());
    });
    await page.addInitScript(() => {
      localStorage.setItem('ygo-chainask', 'off');
      Math.random = () => 6 / 4294967296; // 三轮均由玩家先攻
    });
    const state = () => page.evaluate(() => YGOArena.load());
    const finish = async (win) => {
      await page.waitForSelector('#bEnd:enabled');
      await page.evaluate((victory) => __ygo.run(() => __ygo.duel.lose(victory ? 1 : 0, '卡组抽空')), win);
      await page.waitForSelector('#goBack');
    };
    const fits = async (selector) => {
      assert.equal(await page.locator(selector).evaluate((x) =>
        x.scrollWidth <= x.clientWidth + 1 && x.getBoundingClientRect().right <= innerWidth + 1), true);
    };

    await page.goto(baseURL + '/?fast');
    await page.click('#mArena');
    await page.selectOption('#arenaFirst', '0');
    await page.click('#arenaStart');
    await page.waitForSelector('[data-ride="shield"]:enabled');
    assert.equal(await page.locator('.ride-meter.mine .lit').count(), 3);
    assert.equal(await page.locator('.ride-meter.rival .lit').count(), 3);
    assert.equal(await page.isDisabled('[data-ride="draw"]'), true);
    await page.click('[data-ride="shield"]');
    assert.equal(await page.locator('.ride-meter.mine .lit').count(), 0);
    assert.match(await page.innerText('.ride-meter.mine'), /护盾 1200/);
    await fits('.ride-panel');
    await page.click('#bEnd');
    await page.waitForSelector('#bEnd:enabled');
    assert.ok(await page.evaluate(() => __ygo.duel.P(1).speedSpent > 0));
    await finish(true);
    assert.equal((await state()).stats.rideWins, 1);
    assert.equal((await state()).stats.spent, 3);
    await page.click('#goBack');

    // 连胜结算后立即刷新，验证不依赖“继续”按钮保存赛程。
    await page.setViewportSize({ width: 375, height: 820 });
    await page.click('[data-arena="streak"]');
    await page.selectOption('#arenaRules', 'riding');
    await page.click('#arenaStart');
    await fits('.ride-panel');
    await page.waitForSelector('#bEnd:enabled');
    await page.evaluate(() => {
      __ygo.duel.P(0).speedCounters = 6;
      __ygo.duel.P(1).lp = 1200;
      __ygo.render();
    });
    await page.click('[data-ride="strike"]');
    await page.waitForSelector('#goBack');
    assert.equal((await state()).stats.spent, 9);
    assert.equal((await state()).runs.streak.wins, 1);
    await page.reload();
    await page.click('#mArena');
    await page.waitForSelector('.arena-locked');
    assert.equal(await page.locator('.arena-route .cleared').count(), 1);
    await fits('.arena');
    await page.click('#arenaStart');
    await finish(false);
    assert.equal((await state()).runs.streak.status, 'out');
    await page.click('#goBack');
    assert.match(await page.innerText('.arena-event h2'), /挑战结束.*1 连胜/);

    // 抽签后刷新保留签表，其余签位只在该轮打完后公开。
    await page.click('[data-arena="cup"]');
    await page.selectOption('#arenaRules', 'normal');
    await page.click('#arenaStart');
    await page.waitForSelector('.arena-bracket');
    await fits('.arena-bracket');
    assert.equal(await page.locator('.arena-pair').count(), 7);
    const rounds = (await state()).runs.cup.rounds;
    await page.reload();
    await page.click('#mArena');
    assert.deepEqual((await state()).runs.cup.rounds, rounds);
    for (let i = 0; i < 3; i++) {
      assert.equal(await page.locator('.arena-pair.current').count(), 1);
      await page.click('#arenaStart');
      assert.equal(await page.locator('.ride-panel').count(), 0);
      await finish(true);
      assert.equal((await state()).runs.cup.wins, i + 1);
      await page.click('#goBack');
    }
    assert.match(await page.innerText('.arena-event h2'), /冠军/);
    assert.equal(await page.locator('.arena-pair .won').count(), 7);
    assert.equal((await state()).stats.titles, 1);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
};
