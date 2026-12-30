// 本地演出偏好和短音效。无存档依赖，进入或跳过演出不修改对局。
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const storage = (node ? require('./progress') : root.YGOProgress).storage;
  const key = 'ygo-cinema';
  const modes = [
    ['full', '完整', '大型召唤及所有攻击均进入 3D 场景'],
    ['key', '关键', '保留大型召唤、王牌攻击及直接攻击'],
    ['compact', '精简', '只看快速卡片动画，省电并减少等待'],
  ];
  function settings(input) {
    return {
      mode: modes.some(([k]) => input?.mode === k) ? input.mode : 'full',
      sound: input?.sound === true,
      volume: Number.isFinite(input?.volume) ? Math.min(100, Math.max(0, input.volume)) : 40,
      steady: input?.steady === true,
    };
  }
  function read() {
    try { return settings(JSON.parse(storage.getItem(key))); }
    catch (_) { return settings(); }
  }
  const prefs = read();
  function update(change) {
    Object.assign(prefs, settings({ ...prefs, ...change }));
    storage.setItem(key, JSON.stringify(prefs));
    adjust();
  }
  const summons = { normal:'通常召唤', fusion: '融合召唤', synchro: '同调召唤', ritual: '仪式召唤', xyz: '超量召唤', tribute: '上级召唤', special: '特殊召唤' };
  function summonType(card) {
    return Object.hasOwn(summons, card.mtype) ? card.mtype : (card.level || 0) >= 5 ? 'tribute' : 'special';
  }
  function cinematic(data, mode = prefs.mode) {
    if (data.preview) return true;
    if (mode === 'compact') return false;
    const major = ['fusion','xyz','ritual','synchro'].includes(data.attacker.mtype) || data.attacker.level >= 7;
    return data.summon ? major : mode === 'full' || !data.target || major || data.target.level >= 7;
  }
  // 在可信的用户操作里才创建音频设备。波形为瞬态噪音和扫频冲击，不包含音轨。
  let ctx, master, noise;
  function adjust() {
    if (master) master.gain.setTargetAtTime(prefs.sound ? .45*(prefs.volume/100)**1.5 : 0, ctx.currentTime, .009);
  }
  function resume() {
    if (!prefs.sound) return false;
    try {
      if (!ctx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        master = ctx.createGain(); master.connect(ctx.destination);
        master.gain.value = 0; adjust();
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const values = noise.getChannelData(0);
        let seed = 4567;
        for (let i=0; i<values.length; i++) {
          seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
          values[i] = seed / 2147483648 - 1;
        }
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    } catch (_) { return false; }
  }
  if (!node) {
    for (const type of ['pointerdown','keydown']) document.addEventListener(type, () => {
      if (prefs.sound && ctx?.state !== 'running') resume();
    }, true);
  }
  function sound(type, timbre = 'neutral') {
    if (!prefs.sound || !prefs.volume || !ctx || ctx.state === 'closed' || document.hidden) return;
    const weight = timbre === 'fire' ? .7 : timbre === 'frost' ? 1.6 : timbre === 'arcane' ? 1.2 : 1;
    // 每次触发生成短暂噪声脉冲或平滑扫频。声音节点结束后断开，避免重播积累。
    function pulse(noisy, from, to, duration, gain, delay = 0, attack = .007) {
      const t = ctx.currentTime+delay, end = t+duration;
      const src = noisy ? ctx.createBufferSource() : ctx.createOscillator();
      const tone = noisy ? ctx.createBiquadFilter() : src;
      const env = ctx.createGain();
      if (noisy) {
        src.buffer = noise; src.connect(tone); tone.type = 'bandpass'; tone.Q.value = .75;
      }
      tone.frequency.setValueAtTime(from * weight,t);
      tone.frequency.exponentialRampToValueAtTime(to * weight,end);
      env.gain.setValueAtTime(0,t);
      env.gain.linearRampToValueAtTime(gain,t+attack);
      env.gain.exponentialRampToValueAtTime(.0001,end);
      tone.connect(env); env.connect(master);
      src.onended = () => { src.disconnect(); tone.disconnect(); env.disconnect(); };
      src.start(t); src.stop(end);
    }
    try {
      switch(type) {
        case 'draw': case 'flip': pulse(true,900,4900,.13,.32); break;
        case 'activate': case 'effect': pulse(true,530,4400,.32,.46,0,.04); pulse(false,370,1650,.15,.11); break;
        case 'summon': case 'turn': pulse(false,230,55,.29,.38); pulse(true,2200,480,.25,.32); break;
        case 'charge': pulse(true,360,4200,.62,.68,0,.25); pulse(false,69,550,.51,.18,0,.22); break;
        case 'fire': pulse(true,5400,420,.48,.85); pulse(false,890,54,.32,.4); break;
        case 'impact': case 'damage': pulse(true,1600,80,.64,.97); pulse(false,185,31,.46,.76); break;
        case 'destroy': pulse(true,5900,800,.28,.88); pulse(true,3100,120,.45,.6,.061); break;
        case 'ward': pulse(false,2200,390,.29,.16); pulse(true,2100,860,.42,.7); break;
        case 'appear': pulse(false,230,38,.8,.53); pulse(true,4800,240,.84,.74); pulse(false,850,620,.42,.08,.05); break;
      }
    } catch (_) { /* 音频设备移除时继续播放无声画面 */ }
  }
  function toggle() {
    update({sound:!prefs.sound, volume:prefs.volume || 40});
    if (prefs.sound && !resume()) { update({sound:false}); return false; }
    if (prefs.sound) sound('summon');
    return true;
  }
  function attach(parent) {
    if (!parent || parent.querySelector('.cinema-settings')) return;
    const btn = document.createElement('button');
    btn.type = 'button'; btn.className = 'cinema-settings';
    btn.textContent = '演出与音效';
    parent.append(btn);
    btn.onclick = () => {
      const box = document.createElement('dialog');
      box.className = 'cinema-options'; box.setAttribute('aria-label',btn.textContent);
      box.innerHTML = `<header><h2>演出与音效</h2><button class="cinema-done" autofocus>完成</button></header>
        <fieldset><legend>对局演出</legend>${modes.map(([k,name,info]) =>
          `<label><input type="radio" name="cinema-mode" value="${k}" ${prefs.mode===k?'checked':''}><span><b>${name}</b><small>${info}</small></span></label>`).join('')}</fieldset>
        <label class="cinema-steady"><input type="checkbox" ${prefs.steady?'checked':''}> 固定镜头，关闭画面震动</label>
        <div class="cinema-mix"><button type="button" class="cinema-toggle"></button>
          <input type="range" min="0" max="100" value="${prefs.volume}" aria-label="音效音量"><output></output></div>
        <small role="status">偏好保存在本机。对局内将动画设为「关闭」可跳过全部演出。3D 预览可单独观看。</small>`;
      const mute = box.querySelector('.cinema-toggle'), slider = box.querySelector('input[type=range]');
      function sync() {
        mute.textContent = prefs.sound ? '音效开' : '已静音';
        mute.setAttribute('aria-pressed', String(prefs.sound));
        box.querySelector('output').textContent = prefs.volume + '%';
        slider.value = prefs.volume;
      }
      function unavailable() {
        box.querySelector('[role=status]').textContent = '浏览器暂时无法启用音效。';
      }
      box.querySelectorAll('input[type=radio]').forEach(r => r.onchange = () => update({mode:r.value}));
      const still = box.querySelector('input[type=checkbox]');
      still.onchange = () => update({steady:still.checked});
      mute.onclick = () => { if (!toggle()) unavailable(); sync(); };
      slider.oninput = () => {
        update({volume:+slider.value, sound:+slider.value>0});
        if (prefs.sound && !resume()) { update({sound:false}); unavailable(); }
        sync();
      };
      slider.onchange = () => sound('summon');
      box.onclose = () => box.remove();
      box.querySelector('.cinema-done').onclick = () => box.close();
      sync(); document.body.append(box); box.showModal();
    };
  }
  const api = { prefs, settings, summons, summonType, cinematic, attach, toggle, sound };
  if (node) module.exports = api; else root.DuelCinema = api;
})(globalThis);
