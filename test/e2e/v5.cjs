'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { once } = require('node:events');
const { chromium } = require('playwright');
const { createServer } = require('../../tools/serve');
const recovery = require('./recovery.cjs');

const errors = [];
async function openPage(browser, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: width < 960, reducedMotion: 'reduce' });
  page.setDefaultTimeout(6000);
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('response', (res) => { if (!res.ok() && res.status() !== 304) errors.push(res.status() + ' ' + res.url()); });
  return page;
}
async function fits(page, label) {
  const bad = await page.evaluate(() => {
    const selectors = 'button, select, .menu-grid, .side, .board, .zone, .hand, .lesson, .lab-panel, #tutorialGuide, .report-row';
    const offenders = [...document.querySelectorAll(selectors)].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width && (r.x < -1 || r.right > innerWidth + 1);
    }).map((e) => e.id || e.className);
    if (document.body.scrollWidth > innerWidth + 1) offenders.push('页面宽度 ' + document.body.scrollWidth);
    return [...new Set(offenders)];
  });
  assert.deepEqual(bad, [], label + ' ' + page.viewportSize().width + 'px 页面横向溢出 ' + bad.join('、'));
}
async function mobile(browser, baseURL, width, height) {
  const page = await openPage(browser, width, height);
  try {
    await page.goto(baseURL + '/?fast');
    await fits(page, '菜单');
    for (const id of ['mMission', 'mShop', 'mStory', 'mFree', 'mTutorial', 'mLab']) {
      await page.tap('#' + id);
      if (id === 'mFree') {
        const saved = await page.evaluate(() => localStorage.getItem('ygo-decks'));
        const top = page.locator('.hero').first();
        assert.equal(await top.getAttribute('data-k'), '@blue-jet');
        await top.tap();
        assert.equal(await page.locator('.hero[data-k="@blue-jet"]').count(), 0);
        assert.equal(await page.locator('.hero .deck-difficulty').count(), 41);
        await page.selectOption('#deckOrder', 'desc');
        const scores = await page.locator('.hero .deck-difficulty').evaluateAll((nodes) => nodes.map((x) => parseInt(x.textContent)));
        assert.equal(scores[0], 10);
        assert.equal(scores.at(-1), 1);
        assert.deepEqual(scores, [...scores].sort((a, b) => b - a));
        await page.tap('#deckTabs button:has-text("GX 融合")');
        assert.equal(await page.locator('.hero').count(), 8);
        await page.fill('#deckSearch', '游城十代');
        assert.equal(await page.locator('.hero').count(), 2);
        await page.tap('[data-k="flameWingman"]');
        await fits(page, 'GX 融合与难度分');
        assert.equal(await page.evaluate(() => localStorage.getItem('ygo-decks')), saved);
        await page.tap('#deckTabs button:has-text("全部")');
        await page.tap('[data-slot="mine"]');
        await page.fill('#deckSearch', '蓝眼白龙');
        await page.tap('[data-k="blueEyes"][data-side="mine"]');
        await page.fill('#deckSearch', '真红眼龙骑士');
        await page.tap('[data-k="redEyesFusion"][data-side="opp"]');
        await page.tap('#matchInfo summary');
        assert.match(await page.innerText('[data-dragoon-tip]'), /灰流丽.*海龟坏兽/);
        await fits(page, '对阵龙骑兵的提示');
        await page.fill('#deckSearch', '黑魔术师');
        await page.tap('[data-k="darkMagician"][data-side="opp"]');
        assert.equal(await page.locator('[data-dragoon-tip]').count(), 0);
        await page.tap('[data-slot="mine"]');
        assert.equal(await page.inputValue('#deckSearch'), '蓝眼白龙');
        assert.equal(await page.locator('.hero.sel').count(), 1);
      }
      await fits(page, id);
      await page.tap('#tbHome');
    }
    await page.tap('#mDex');
    await fits(page, '图鉴');
    await page.locator('#pool .pc').first().tap();
    await page.tap('#mClose');
    await page.tap('#dBack');
    await page.tap('#mBuild');
    await page.selectOption('#dTpl', 'darkMagician');
    await page.waitForSelector('#dList [data-id="p47222536"]');
    await page.selectOption('#dTpl', 'yusei');
    await fits(page, '组卡');
    await page.goto(baseURL + '/?fast&tutorial=1');
    await page.waitForSelector('#bEnd:enabled');
    await fits(page, '教程');
    assert.equal(await page.locator('.zone').count(), 20);
    await page.tap('#p0 .hand .card.can');
    await fits(page, '操作菜单');
    await page.tap('#menu button:has-text("通常召唤")');
    await page.tap('#tNext');
    await page.waitForSelector('#bEnd:enabled');
    await fits(page, '上级召唤');
    page.once('dialog', (dialog) => dialog.accept());
    await page.tap('#bQuit');
    await page.waitForSelector('.lesson.done');
    await page.goto(baseURL + '/?fast&report=demo');
    await fits(page, '战报');
    if (width === 390) {
      await page.evaluate(() => {
        const progress = JSON.parse(localStorage.getItem('ygo-progress-v1') || '{}');
        progress.tutorial = { 'stardust-negate': 1 };
        localStorage.setItem('ygo-progress-v1', JSON.stringify(progress));
      });
      await page.goto(baseURL + '/?fast&tutorial=9');
      await page.tap('#bBattle');
      await page.tap('#p0 .card.can:has(.c-name:text-is("废品战士"))');
      await page.tap('#menu button:has-text("攻击")');
      await page.tap('#p1 .card.target');
      await page.tap('#p0 .card.direct-ready:has(.c-name:text-is("星尘龙"))');
      await page.waitForFunction(() => __ygo.duel.winner === 0);
    }
    console.log('触屏布局与教程通过', width, height);
  } finally { await page.close(); }
}
async function desktop(browser, baseURL) {
  const page = await openPage(browser, 1440, 900);
  try {
    // 固定先后攻和牌序，实际点击过牌至正常结算，不篡改 LP 或胜负。
    await page.addInitScript(() => { Math.random = () => 0.2; Date.now = () => 1700000000017; });
    await page.goto(baseURL + '/?fast');
    await page.click('#mDex');
    const counts = [];
    for (const mode of ['ready', 'experimental', 'sandbox']) {
      await page.selectOption('#fMode', mode);
      counts.push(+(/筛出 (\d+)/.exec(await page.innerText('#pageBar'))[1]));
    }
    assert.ok(counts[0] > 1600 && counts[1] > counts[0] && counts[2] > counts[1]);
    await page.selectOption('#fMode', 'ready');
    await page.click('#fFresh');
    const fresh = await page.evaluate(() => Object.values(YGOCards.CARDS).filter((c) => c.batch === '2.1').length);
    assert.ok(fresh >= 400);
    assert.ok((await page.innerText('#pageBar')).includes('筛出 ' + fresh + ' 张'));
    await page.click('.bfilter [data-kind="synchro"]');
    await page.fill('#dQ', '三叉龙');
    await page.waitForSelector('#pool .pc[data-id="p52687916"]');
    await page.click('#fFresh');
    await page.click('.bfilter [data-kind="all"]');
    await page.fill('#dQ', '');
    await page.click('#fCounters');
    await page.waitForSelector('#pool .pc[data-id="p14558127"]');
    assert.ok((await page.innerText('#pageBar')).includes('筛出 4 张'));
    await page.click('#fThemes');
    const classics = await page.evaluate(() => Object.values(YGOCards.CARDS).filter((c) => c.batch === '2.2').length);
    assert.equal(classics, 158);
    await page.waitForFunction((n) => document.querySelector('#pageBar').innerText.includes('筛出 ' + n + ' 张'), classics);
    await page.selectOption('#fWho', 'blueEyes');
    await page.fill('#dQ', 'Blue Eyes Alternative');
    await page.waitForSelector('#pool .pc[data-id="p38517737"]');
    await page.click('#fThemes');
    await page.selectOption('#fWho', 'all');
    await page.fill('#dQ', '黑魔术师');
    await page.waitForSelector('#pool .pc[data-id="p46986414"]');
    await page.fill('#dQ', '黑羽');
    await page.waitForSelector('#pool .pc[data-id="p2009101"]');
    await page.click('#dBack');
    await page.click('#mLab');
    await page.selectOption('#labAce', 'p2322421');
    await page.click('#labAuto');
    await page.click('#labCopy');
    assert.match(await page.innerText('#dStat'), /卡组合规/);
    await page.click('#dSave');
    await page.click('#mShop');
    await page.click('#bOpen');
    assert.equal(await page.locator('#packOut .flip').count(), 8);
    await page.click('#tbHome');
    await page.click('#mStory');
    await page.selectOption('#stDeck', 'yusei');
    await page.click('.chap[data-i="0"]');
    await page.click('.dlg-skip');
    await page.selectOption('#chainAsk', 'off');
    for (let i = 0; i < 80; i++) {
      const which = await page.waitForFunction(() => {
        if (document.querySelector('#viewReport')) return 'over';
        if (document.querySelector('.modal #mNo')) return 'skip';
        if (document.querySelector('.modal #mOk')) return 'multi';
        if (document.querySelector('.modal .opts button')) return 'one';
        if (document.querySelector('#bEnd:enabled')) return 'end';
      });
      const action = await which.jsonValue();
      if (action === 'over') break;
      if (action === 'skip') await page.click('#mNo');
      if (action === 'end') await page.click('#bEnd');
      if (action === 'one') await page.locator('.modal .opts button').first().click();
      if (action === 'multi') {
        const n = Number((await page.innerText('#mOk')).match(/\d+/)[0]);
        for (let k = 0; k < n; k++) await page.locator('.modal .opts button').nth(k).click();
        await page.click('#mOk');
      }
    }
    await page.click('#viewReport');
    await page.click('[data-filter="key"]');
    assert.ok(await page.locator('.report-event.key:visible').count());
    assert.equal(await page.locator('.report-event:not(.key):visible').count(), 0);
    await page.click('#reportList');
    await page.click('.report-row');
    await page.click('#tbHome');
    await page.click('#mFree');
    await page.fill('#deckSearch', '真红眼龙骑士');
    await page.click('[data-k="redEyesFusion"]');
    await page.click('[data-k="jack"]');
    await page.click('#bStart');
    await page.waitForSelector('#bEnd:enabled');
    await page.click('#p0 .hand .card.can:has(.c-name:text-is("真红眼结合"))');
    await page.click('#menu button:has-text("查看融合条件")');
    assert.match(await page.innerText('.modal .box'), /真红眼龙骑兵.*可召唤/s);
    await page.click('#mClose');
    await page.click('#p0 .hand .card.can:has(.c-name:text-is("真红眼结合"))');
    await page.click('#menu button:has-text("发动")');
    await page.click('.modal .opts button:has-text("真红眼龙骑兵")');
    await page.waitForSelector('#p0 .field-card.fusion');
    assert.equal(await page.evaluate(() => __ygo.duel.allMonsters(0)[0].fusionNormals), 2);
    page.once('dialog', (dialog) => dialog.accept());
    await page.click('#bQuit');
    await page.click('[data-slot="mine"]');
    await page.fill('#deckSearch', '');
    await page.click('#deckTabs button:has-text("人气经典")');
    assert.equal(await page.locator('.hero').count(), 7);
    await page.fill('#deckSearch', '红眼');
    await page.click('[data-k="redEyes"]');
    await page.fill('#deckSearch', '白龙');
    await page.click('[data-k="blueEyes"]');
    await page.click('#bStart');
    await page.waitForSelector('#bEnd:enabled');
    assert.deepEqual(await page.evaluate(() => __ygo.duel.players.map((pl) => pl.name)), ['真红眼黑龙', '青眼白龙']);
    page.once('dialog', (dialog) => dialog.accept());
    await page.click('#bQuit');
    await page.click('[data-slot="mine"]');
    await page.click('#deckTabs button:has-text("全部")');
    await page.fill('#deckSearch', '');
    await page.click('.hero[data-k="crow"][data-side="mine"]');
    await page.click('[data-plan="crow"]');
    assert.match(await page.innerText('#dStat'), /卡组合规/);
    await page.selectOption('#dTpl', 'classic-yusei');
    await page.waitForSelector('#dList [data-id="defense_draw"]');
    await page.selectOption('#dTpl', 'yusei');
    await page.waitForSelector('#dList [data-id="p52687916"]');
    await page.click('#dBack');
    await page.check('input[name=lv][value=hard]');
    await page.fill('#deckSearch', '');
    await page.click('.hero[data-k="aki"][data-side="opp"]');
    assert.ok(await page.isChecked('input[name=lv][value=hard]'));
    await page.click('#bStart');
    await page.waitForSelector('#bEnd:enabled');
    assert.equal(await page.locator('#p0 .hand .card').count(), 5);
    await fits(page, '自由对战');
    console.log('桌面图鉴、自动组卡、开包、剧情整局、战报、自由对战通过', counts);
  } finally { await page.close(); }
}

async function main() {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'speed-duel-e2e-'));
  const server = createServer({ dataDir });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const baseURL = 'http://127.0.0.1:' + server.address().port;
  let browser;
  try {
    browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
    await Promise.all([desktop(browser, baseURL), ...[[320, 640], [390, 844], [768, 1024]].map(([w, h]) => mobile(browser, baseURL, w, h))]);
    await recovery(browser, baseURL);
    for (const suite of ['career', 'arena', 'review', 'online', 'battle3d', 'fusion', 'variants', 'cinema', 'training', 'advanced', 'journey']) {
      await require('./' + suite + '.cjs')(browser, baseURL);
      console.log('浏览器回归通过', suite);
    }
    assert.deepEqual(errors, []);
    console.log('异常恢复、存档降级及原始牌序再战通过');
  } finally {
    if (browser) await browser.close();
    server.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
}
main().catch((err) => { console.error(err, errors); process.exitCode = 1; });
