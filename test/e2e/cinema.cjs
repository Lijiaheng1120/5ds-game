'use strict';
const assert = require('node:assert/strict');

module.exports = async function cinema(browser, baseURL) {
  const page = await browser.newPage({viewport:{width:320,height:640},hasTouch:true,reducedMotion:'reduce'});
  page.setDefaultTimeout(11000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.stack));
  page.on('response',r=>{ if (r.status() >= 400) errors.push(r.url()); });
  page.on('console',m=>{ if(m.type()==='error') errors.push(m.text()); });
  const settings = () => page.evaluate(() => DuelCinema.prefs);
  const fits = sel => page.evaluate(sel=>[...document.querySelectorAll(sel)].every(el=>{
    const r=el.getBoundingClientRect();
    return r.x>=-1 && r.right<=innerWidth+1 && r.bottom<=innerHeight+1;
  }),sel);
  try {
    await page.goto(baseURL+'/?free');
    await page.tap('.cinema-settings');
    assert.ok(await fits('.cinema-options input,.cinema-options button'));
    assert.equal((await settings()).sound,false);
    await page.tap('.cinema-toggle');
    assert.equal((await settings()).sound,true);
    await page.locator('.cinema-options input[type=range]').evaluate(el=>{
      el.value=25; el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change'));
    });
    await page.tap('.cinema-options input[value=compact]');
    await page.tap('.cinema-steady input');
    await page.tap('.cinema-done');
    await page.reload();
    assert.deepEqual(await settings(),{mode:'compact',sound:true,volume:25,steady:true});
    assert.equal(await page.evaluate(()=>Duel3D.play({attacker:YGOCards.CARDS.stardust,speed:1})),false);
    // 手动预览不受精简模式限制。系统要求减少动画时从静止帧开始。
    await page.tap('#bPreview3D');
    await page.waitForSelector('.battle3d canvas');
    assert.equal(await page.innerText('.d3-play'),'继续');
    await page.tap('.d3-sound');
    assert.equal((await settings()).sound,false);
    await page.tap('[data-shot=summon]');
    await page.waitForSelector('.battle3d[data-summon=synchro] .d3-arrival');
    assert.match(await page.innerText('.d3-arrival'),/星尘龙/);
    assert.equal(await page.isVisible('.d3-vitals'),false);
    assert.ok(await fits('.battle3d button,.d3-arrival,.battle3d input'));
    await page.tap('.d3-swap');
    assert.match(await page.innerText('.d3-arrival'),/红莲魔龙/);
    assert.equal(await page.evaluate(()=>localStorage.getItem('ygo-mine')),null);
    await page.tap('[data-shot=clash]');
    await page.waitForSelector('.d3-vitals');
    assert.match(await page.innerText('.d3-vitals'),/红莲魔龙.*星尘龙/s);
    assert.equal(await page.isVisible('.d3-arrival'),false);
    await page.tap('.d3-close');
    assert.equal(await page.evaluate(()=>__ygo.duel),null);
    await page.goto(baseURL+'/?tutorial=11&fast');
    await page.tap('#bSkill.tutorial-focus-btn:enabled');
    await page.tap('.modal .opts .opt button');
    await page.tap('.sidebtns .cinema-settings');
    await page.tap('.cinema-options input[value=full]');
    await page.tap('.cinema-done');
    await page.selectOption('#speed','normal');
    await page.tap('#p0 .hand .card.can:has(.c-name:text-is("融合"))');
    await page.tap('#menu button:has(span:text-is("发动"))');
    // 实战只有两秒。在同一帧读素材并跳过，避免软件渲染器等待多帧时自然播完。
    const arrival = await page.waitForFunction(()=>{
      const el=document.querySelector('.battle3d[data-summon=fusion][open]');
      if (!el) return false;
      const text=el.querySelector('.d3-arrival').innerText;
      el.querySelector('.d3-close').click();
      return text;
    });
    assert.match(await arrival.jsonValue(),/火焰翼人.*羽毛人.*爆炎女郎/s);
    await page.waitForSelector('#tNext');
    assert.deepEqual(await page.evaluate(()=>__ygo.duel.stats[0].fusions),['p35809262']);
    // 新页面没有可复用的 WebGL，浏览器拒绝硬件上下文也应结算一次且仅一次。
    await page.addInitScript(()=>{
      const create=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(name,...args){
        return name.startsWith('webgl') ? null : create.call(this,name,...args);
      };
    });
    await page.goto(baseURL+'/?fast&tutorial=11');
    await page.tap('#bSkill.tutorial-focus-btn:enabled');
    await page.tap('.modal .opts .opt button');
    await page.selectOption('#speed','fast');
    await page.tap('#p0 .hand .card.can:has(.c-name:text-is("融合"))');
    await page.tap('#menu button:has(span:text-is("发动"))');
    await page.waitForSelector('#tNext');
    assert.deepEqual(await page.evaluate(()=>__ygo.duel.stats[0].fusions),['p35809262']);
    assert.equal(await page.locator('.battle3d').count(),0);
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
};
