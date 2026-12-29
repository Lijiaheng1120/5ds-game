'use strict';
const assert = require('node:assert/strict');

module.exports = async function recovery(browser, baseURL) {
  const errors = [];
  async function scenario(run) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error' && !/404|Failed to load resource/.test(message.text())) errors.push(message.text());
      });
      await run(page);
    } finally {
      await context.close();
    }
  }

  await scenario(async (page) => {
    // 只解锁第九关，确保超时不发奖励、可恢复原局面。
    await page.addInitScript(() => {
      if (!localStorage.getItem('ygo-progress-v1')) {
        localStorage.setItem('ygo-progress-v1', JSON.stringify({ tutorial: { 'stardust-negate': 1 } }));
      }
    });
    await page.goto(baseURL + '/?fast&tutorial=9');
    await page.click('#bEnd');
    await page.waitForSelector('#tRetry');
    assert.match(await page.innerText('.tutorial-result'), /本回合已经结束/);
    assert.equal(await page.evaluate(() => YGOProgress.get().tutorial['puzzle-otk']), undefined);
    await page.click('#tRetry');
    await page.waitForSelector('#bEnd:enabled');
    assert.deepEqual(await page.evaluate(() => [__ygo.duel.turn, __ygo.duel.P(1).lp]), [2, 2400]);
    // 仍有怪兽时选目标，清空对方场地后仅点一次星尘龙，直接结算并通过残局。
    await page.click('#bBattle');
    await page.click('#p0 .card.can:has(.c-name:text-is("废品战士"))');
    await page.click('#menu button:has-text("攻击")');
    await page.click('#p1 .card.target');
    await page.click('#p0 .card.direct-ready:has(.c-name:text-is("星尘龙"))');
    await page.waitForFunction(() => __ygo.duel.winner === 0);
    assert.equal(await page.locator('#bDirect').count(), 0);
    assert.equal(await page.evaluate(() => __ygo.duel.P(1).lp), 0);

    // 使用一套随后会被删除的自组卡。由玩家先攻，避免 AI 决策改变开局。
    await page.evaluate(() => {
      const deck = { ...YGOCards.DECKS.yusei, id: 'recovery-test', name: '回归测试' };
      localStorage.setItem('ygo-decks', JSON.stringify([deck]));
    });
    await page.goto(baseURL + '/?fast');
    await page.click('#mFree');
    await page.click('[data-side="mine"][data-k="recovery-test"]');
    await page.click('[data-side="opp"][data-k="aporia"]');
    await page.check('input[name="lv"][value="hard"]');
    await page.evaluate(() => { Math.random = () => 0.1; });
    await page.click('#bStart');
    const opening = async () => {
      await page.waitForSelector('#bEnd:enabled');
      return page.evaluate(() => ({
        first: __ygo.duel.current, difficulty: YGOAI.level,
        players: __ygo.duel.players.map((p) => ({ hand: p.hand.map((c) => c.id), lp: p.lp, name: p.name })),
      }));
    };
    const before = await opening();
    assert.equal(before.players[0].name, '回归测试');
    assert.equal(before.players[1].lp, 12000);
    assert.equal(before.first, 0);
    assert.equal(before.difficulty, 'hard');
    await page.evaluate(() => __ygo.run(() => __ygo.duel.lose(0, '卡组抽空')));
    await page.click('#viewReport');
    await page.waitForSelector('#retrySeed:enabled');
    await page.evaluate(() => {
      localStorage.removeItem('ygo-decks');
      localStorage.setItem('ygo-ai', 'greedy');
    });
    await page.goto(baseURL + '/?fast&reports');
    await page.click('.report-row');
    await page.click('#retrySeed');
    assert.deepEqual(await opening(), before);

    // 战报失败仍需进入胜负结算，且上一局战报不能丢失。
    await page.evaluate(() => {
      YGOReport.finalize = () => { throw new Error('模拟战报故障'); };
      return __ygo.run(() => __ygo.duel.lose(1, '卡组抽空'));
    });
    await page.waitForSelector('#goBack');
    assert.match(await page.innerText('.modal'), /战报生成失败/);
    const result = await page.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('ygo-progress-v1'));
      return [s.stats.duels, s.stats.wins, s.stats.hardWins, s.replays.length, s.gems];
    });
    assert.deepEqual(result, [2, 1, 1, 1, 395]);
    await page.click('#goBack');
    await page.waitForSelector('#retrySeed:enabled');
  });

  await scenario(async (page) => {
    // 从历史战报再战第二章，牌序、剧情牌组、首通和下一章的解锁都要保留。
    await page.addInitScript(() => { Math.random = () => 0.1; });
    await page.goto(baseURL + '/?fast');
    await page.evaluate(() => { YGOProgress.get().story.ch1 = 1; YGOProgress.save(); });
    await page.click('#mStory');
    await page.click('.chap[data-i="1"]');
    await page.click('.dlg-skip');
    const opening = async () => {
      await page.waitForSelector('#bEnd:enabled');
      return page.evaluate(() => __ygo.duel.players.map((p) =>
        [p.skill, p.extra.length, ...p.hand.map((c) => c.id)]));
    };
    const before = await opening();
    assert.deepEqual(before[1].slice(0, 2), ['gather_stars', 3]);
    await page.evaluate(() => __ygo.run(() => __ygo.duel.lose(0, '卡组抽空')));
    await page.waitForSelector('#retry');
    await page.goto(baseURL + '/?fast&reports');
    await page.click('.report-row');
    await page.click('#retrySeed');
    assert.deepEqual(await opening(), before);
    await page.evaluate(() => __ygo.run(() => __ygo.duel.lose(1, '卡组抽空')));
    await page.click('.dlg-skip');
    await page.waitForSelector('#goBack');
    assert.match(await page.innerText('.modal'), /剧情首通奖励/);
    assert.deepEqual(await page.evaluate(() => [YGOProgress.get().story.ch2, YGOProgress.storyUnlocked(2)]), [1, true]);
  });

  await scenario(async (page) => {
    await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
      get() { throw new Error('浏览器禁止存储'); },
    }));
    await page.goto(baseURL + '/?fast');
    await page.click('#mShop');
    await page.click('#bOpen');
    await page.waitForSelector('.flip');
    assert.equal(await page.locator('.flip').count(), 8);
    assert.match(await page.innerText('#root'), /部分变更仅保留在本页/);
    assert.equal(await page.evaluate(() => YGOProgress.stat('packs')), 1);
  });
  assert.deepEqual(errors, [], '异常恢复流程中出现浏览器错误');
};
