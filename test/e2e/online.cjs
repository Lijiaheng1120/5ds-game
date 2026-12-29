'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

module.exports = async function online(browser, baseURL) {
  const errors = [];
  async function client(width, name) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, hasTouch: width < 960, reducedMotion: 'reduce' });
    page.setDefaultTimeout(8000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('response', (r) => { if (r.status() >= 400 && r.status() !== 409) errors.push(r.status() + ' ' + r.url()); });
    page.on('dialog', (d) => d.accept());
    await page.goto(baseURL + '/?fast');
    await fit(page, '首页');
    await shot(page, 'home-' + name);
    return page;
  }
  async function fit(page, label) {
    const outside = await page.evaluate(() => [...document.querySelectorAll('button,input,select,textarea,.net-box,.board,.zone,.hub,main')]
      .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1); })
      .map((e) => e.id || e.className));
    assert.deepEqual(outside, [], label + ' 超出可用宽度');
  }
  async function shot(page, name) {
    if (process.env.DUEL_SCREEN) await page.screenshot({ path: path.join(process.env.DUEL_SCREEN, name + '.png'), fullPage: true });
  }
  const a = await client(1280, 'a'), b = await client(360, 'b');
  try {
    await a.click('#mOnline');
    const presets = await a.innerText('#netDeck');
    for (const name of ['青眼白龙', '黑魔导', '真红眼黑龙']) assert.ok(presets.includes(name), name);
    await a.fill('#netName', '主场');
    await a.selectOption('#netRule', 'ride');
    await a.click('#createRoom');
    const code = await a.innerText('#inviteCode');
    const url = await a.inputValue('#inviteURL');
    assert.equal(url, baseURL + '/?room=' + code);
    await b.goto(url);
    assert.equal(await b.inputValue('#roomCode'), code);
    await fit(b, '约战');
    await b.fill('#netName', '客场');
    await b.click('#joinRoom');
    for (const page of [a, b]) {
      await page.waitForSelector('.net-game .hand .card');
      assert.equal(await page.locator('.net-game .hand .card').count(), 5);
      assert.equal(await page.locator('.net-charge').count(), 2);
      await fit(page, '好友赛');
      await shot(page, page === a ? 'match-a' : 'match-b');
    }
    const first = await a.locator('[data-move=end]').count() ? a : b;
    const next = first === a ? b : a;
    await first.locator('[data-move=speed]').first().click();
    await first.waitForSelector('.net-charge:has-text("护盾 1200")');
    const set = first.locator('[data-move=set],[data-move=setST]');
    if (await set.count()) {
      await set.first().click();
      await next.waitForSelector('.net-game .player:first-child .back');
      assert.equal(await next.locator('.net-game .player:first-child .back .c-name').count(), 0);
    }
    await first.click('[data-move=end]');
    await next.waitForSelector('[data-move=end]');
    await next.reload();
    await next.click('#mOnline');
    await next.click('#resumeRoom');
    await next.waitForSelector('[data-move=end]');
    assert.match(await next.innerText('.net-turn'), /第 2 回合/);
    await next.click('#netExit');
    await next.waitForSelector('#rematch');
    await first.waitForSelector('#rematch');
    assert.match(await first.innerText('.net-options'), /胜利/);
    assert.match(await next.innerText('.net-options'), /败北/);
    await next.click('#rematch');
    await first.waitForSelector('#rematch:has-text("接受再战")');
    await first.click('#rematch');
    await next.waitForSelector('.net-turn:has-text("第 1 回合")');
    await next.click('#netExit');
    await next.waitForSelector('#rematch');
    await first.waitForSelector('#rematch');
    await first.click('#netExit');
    await next.waitForSelector('text=好友已离开房间。');
    await next.click('#netExit');
    for (const page of [a, b]) {
      await page.click('#tbHome');
      assert.equal(await page.evaluate(() => YGOProgress.stat('duels')), 0);
    }

    await a.click('#mSave');
    await a.click('#makeCode');
    const share = await a.inputValue('#deckCode');
    assert.match(share, /^SD2-/);
    await a.click('#readCode');
    await a.waitForSelector('#saveStatus:has-text("已导入")');
    await a.click('#tbHome');
    await a.click('#mFree');
    await a.evaluate(() => { Math.random = () => 0.1; });
    await a.click('#bStart');
    await a.waitForSelector('#bEnd:enabled');
    await a.evaluate(() => __ygo.run(() => __ygo.duel.lose(1, '卡组抽空')));
    await a.click('#goBack');
    await a.click('#tbHome');
    await a.click('#mSave');
    await a.click('#cloudCreate');
    await a.waitForSelector('#cloudPush');
    const key = await a.inputValue('#syncKey');
    assert.equal(key.length, 43);
    const download = a.waitForEvent('download');
    await a.click('#backup');
    const file = await (await download).path();
    const contents = await fs.readFile(file, 'utf8');
    assert.ok(!contents.includes(key));
    const backup = JSON.parse(contents);
    assert.equal(backup.data['ygo-progress-v1'].replays.length, 1);
    assert.equal(backup.data['ygo-review-v1'].rows[0].games, 1);
    await b.click('#mSave');
    await b.fill('#syncKey', key);
    await b.click('#cloudPull');
    await b.waitForSelector('#cloudPush');
    await fit(b, '同步');
    assert.equal(await b.evaluate(() => YGOProgress.stat('wins')), 1);
    assert.equal(await b.evaluate(() => JSON.parse(localStorage.getItem('ygo-decks')).length), 2);
    assert.ok(await b.evaluate(() => YGOReport.steps(YGOProgress.replays()[0]).length));
    await b.click('#tbHome');
    await b.click('#mShop');
    await b.click('#bOpen');
    await b.click('#tbHome');
    await b.click('#mSave');
    await b.click('#cloudPush');
    await b.waitForSelector('.save-current:has-text("版本 2")');
    await a.click('#cloudPush');
    await a.waitForSelector('#saveStatus:has-text("云端已有更新")');
    assert.equal(await a.evaluate(() => YGOProgress.stat('packs')), 0);
    await a.click('#cloudPull');
    await a.waitForSelector('.save-current:has-text("版本 2")');
    assert.equal(await a.evaluate(() => YGOProgress.stat('packs')), 1);
    await a.click('#cloudDelete');
    await a.waitForSelector('#cloudCreate');
    await a.setInputFiles('#restoreFile', file);
    await a.waitForSelector('#saveStatus:has-text("已恢复")');
    assert.equal(await a.evaluate(() => YGOProgress.stat('packs')), 0);
    assert.equal(await a.evaluate(() => YGOProgress.stat('wins')), 1);
    await a.reload();
    assert.equal(await a.evaluate(() => YGOProgress.replays().length), 1);

    // 双方只用可直接通召的通常怪兽，避免随机起手影响触屏直攻测试。
    for (const page of [a, b]) {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(baseURL + '/?fast');
      await page.evaluate(() => {
        const main = Object.values(YGOCards.CARDS).filter((c) => c.impl === 'full' && c.level === 4 &&
          c.mtype === 'normal' && c.atk > 0).slice(0, 20).map((c) => c.id);
        const deck = { ...YGOCards.DECKS.yusei, id: 'direct-test', name: '直攻测试', main, extra: [], ace: main[0] };
        localStorage.setItem('ygo-decks', JSON.stringify([deck]));
      });
      await page.click('#mOnline');
      await page.selectOption('#netDeck', { label: '直攻测试 · 20 + 0' });
      await page.fill('#netName', page === a ? '主场' : '客场');
    }
    await a.click('#createRoom');
    await b.fill('#roomCode', await a.innerText('#inviteCode'));
    await b.click('#joinRoom');
    await Promise.all([a, b].map((page) => page.waitForSelector('.net-game .hand .card')));
    if (await b.locator('[data-move=end]').count()) await b.click('[data-move=end]');
    await a.click('[data-move=end]');
    await b.locator('[data-move=summon]').first().tap();
    await b.tap('[data-move=battle]');
    await b.tap('.net-game .field-card.direct-ready');
    for (const page of [a, b]) {
      await page.waitForFunction(() => [...document.querySelectorAll('.net-game .lp')].some((e) => parseInt(e.innerText) < 8000));
      assert.equal(await page.locator('.direct-ready, dialog[open]').count(), 0);
    }
    assert.deepEqual(errors, []);
  } finally { await a.close(); await b.close(); }
};
