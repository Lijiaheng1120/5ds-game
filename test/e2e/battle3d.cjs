'use strict';
const assert = require('node:assert/strict');
module.exports = async function checkBattle3D(browser, baseURL) {
  const page = await browser.newPage({ viewport: {width: 1140, height: 710}, reducedMotion: 'reduce' });
  const errors = [];
  page.setDefaultTimeout(11000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', res => { if (res.status() >= 400) errors.push(res.url()); });
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  try {
    await page.goto(baseURL + '/?battle3d');
    const canvas = page.locator('.battle3d canvas');
    await canvas.waitFor();
    assert.match(await page.innerText('.d3-vitals'), /青眼喷气龙/);
    assert.match(await page.innerText('.d3-vitals'), /真红眼龙骑兵/);
    assert.equal(await page.evaluate(() => localStorage.getItem('ygo-mine')), null);
    assert.equal(await page.evaluate(() => __ygo.duel), null);
    // All 96 added illustrations should load even without the optional art folder.
    assert.equal(await page.evaluate(async () => {
      const cards = Object.values(YGOCards.CARDS).filter(YGOCoverMap.dedicated);
      const box = document.createElement('div');
      box.innerHTML = cards.map(c => YGOView.defHTML(c, 'sm')).join('');
      const list = Array.from(box.querySelectorAll('img'));
      await Promise.all(list.map(img => { img.loading='eager'; return img.decode(); }));
      return list.filter(i => i.naturalWidth && i.naturalHeight).length;
    }), 96);
    const seek = async (t) => {
      await page.locator('.d3-controls input').evaluate((el, value) => {
        el.value = value; el.dispatchEvent(new Event('input'));
      },t);
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
      return canvas.screenshot();
    };
    const charge = await seek(255), hit = await seek(588);
    assert.ok(charge.length > 15000 && !charge.equals(hit));
    await page.mouse.move(400,280); await page.mouse.down();
    await page.mouse.move(570,260); await page.mouse.up();
    assert.ok(!hit.equals(await canvas.screenshot()));
    await page.setViewportSize({ width: 320, height: 640 });
    await seek(420);
    assert.ok(await page.locator('.battle3d').evaluate(el =>
      [...el.querySelectorAll('button,input,canvas,strong')].every(node => {
        const r = node.getBoundingClientRect();
        return r.left >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
      })));
    await page.click('.d3-replay');
    await page.waitForFunction(() => Number(document.querySelector('.d3-controls input').value) < 400);
    await page.keyboard.press('Escape');
    await canvas.waitFor({state:'detached'});
    // A real battle and direct attack. The same canvas is reused and detached after both.
    await page.evaluate(() => {
      const progress = JSON.parse(localStorage.getItem('ygo-progress-v1') || '{}');
      progress.tutorial = { 'stardust-negate': 1 };
      localStorage.setItem('ygo-progress-v1', JSON.stringify(progress));
    });
    await page.goto(baseURL + '/?fast&tutorial=9');
    // 软件渲染下快速演出可能只显示几帧。画布、数值和跳过操作要在同一帧检查。
    const realBattle = async (skip) => {
      const readout = await page.waitForFunction(skip => {
        const duel = document.querySelector('dialog.battle3d[open]');
        if (!duel?.querySelector('canvas')?.getBoundingClientRect().width) return false;
        const text = duel.querySelector('.d3-vitals').innerText;
        if (skip) duel.querySelector('.d3-close').click();
        return text;
      },skip);
      return readout.jsonValue();
    };
    await page.click('#bBattle');
    await page.selectOption('#speed','normal');
    await page.click('#p0 .card.can:has(.c-name:text-is("废品战士"))');
    await page.click('#menu button:has-text("攻击")');
    await page.click('#p1 .card.target');
    assert.match(await realBattle(true),/DEF/);
    await canvas.waitFor({state:'detached'});
    await page.waitForSelector('#p0 .card.direct-ready');
    assert.equal(await page.evaluate(() => __ygo.duel.P(1).lp),2400);
    await page.selectOption('#speed','fast');
    await page.click('#p0 .card.direct-ready:has(.c-name:text-is("星尘龙"))');
    assert.match(await realBattle(false),/LP\s*2400/);
    await page.waitForFunction(() => __ygo.duel.winner === 0);
    assert.equal(await page.locator('.battle3d').count(),0);
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
};
