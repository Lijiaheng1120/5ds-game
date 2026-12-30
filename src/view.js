(function (root) {
  'use strict';
  const GLYPH = {
    junk_synchron: '🔧', debris_dragon: '🐉', tuningware: '📡', speed_warrior: '💨', quillbolt: '🦔', sonic_chick: '🐤', max_warrior: '⚔️',
    tuning: '🎼', double_summon: '✌️', monster_reborn: '☥', scrap_iron: '🎃', defense_draw: '🃏', sakuretsu: '🦾', mirror_force: '🪞',
    magical_android: '🔮', junk_warrior: '🤖', turbo_warrior: '🌪️', nitro_warrior: '🔥', stardust: '🐉',
    dark_resonator: '🔔', chain_resonator: '⛓️', mad_archfiend: '👹', vice_dragon: '🐲', medium_golem: '🗿', big_piece_golem: '🗿',
    fissure: '⚡', ccapac_apu: '🗿', infernity_archfiend: '😈', infernity_necromancer: '💀', infernity_beast: '🐺', infernity_destroyer: '👺', infernity_mirage: '👻',
    infernity_guardian: '🛡️', infernity_dwarf: '🧌', infernity_avenger: '⚰️', into_the_void: '🕳️', infernity_launcher: '🎯', infernity_barrier: '🔥', infernity_break: '💢',
    infernity_doom: '🐲', hundred_eyes: '👁️', brionac: '❄️', quickdraw: '🤠', nitro_synchron: '⛽', shield_warrior: '🛡️', mst: '🌀', starlight_road: '🌠', junk_gardna: '🦾', junk_archer: '🏹',
    red_resonator: '🔴', flare_resonator: '🔥', battle_fader: '🔕', red_sprinter: '🏃', threatening_roar: '🦁', mist_wurm: '🐍', thought_ruler: '🧠', rush_recklessly: '💪', catastor: '🦿', goyo: '👮', exploder: '💥', red_dragon: '🐲',
  };
  const covers = typeof module !== 'undefined' && module.exports ? require('./cover-map') : root.YGOCoverMap;
  const localArt = new Set((root.YGO_ART_IDS || []).map(Number));
  const failedArt = new Set(), failedAtlases = new Set();
  function localSource(d) {
    const pid = Number(d?.pid);
    if (!Number.isInteger(pid) || pid <= 0 || failedArt.has(pid) || (!root.YGO_ARTDIR && !localArt.has(pid))) return '';
    return (root.YGO_ARTDIR || 'art/') + pid + '.jpg';
  }
  // 选卡页优先使用有专属插画的王牌，通用底图只用于卡面兜底。
  function hasArt(d) {
    if (localSource(d)) return true;
    const cell = covers?.dedicated(d) && covers.lookup(d);
    return !!cell && !failedAtlases.has(cell.src);
  }
  function artHTML(d) {
    const local = localSource(d), cell = covers?.lookup(d);
    const attrs = 'loading="lazy" decoding="async" alt="" onerror="YGOView.artError(this)"';
    if (local) return `<img class="c-img" src="${esc(local)}" data-pid="${Number(d.pid)}" data-cover="${cell?.index ?? -1}" ${attrs}>`;
    if (!cell || failedAtlases.has(cell.src)) return '';
    return `<img class="c-img c-atlas" src="${cell.src}" data-cover="${cell.index}" style="${cell.style}" ${attrs}>`;
  }
  // 仅在本地插画加载失败时请求备用图集。图集不可用则露出原有的属性底色和图标。
  function artError(img) {
    const cell = covers?.cell(Number(img.dataset.cover));
    if (img.dataset.pid) {
      failedArt.add(Number(img.dataset.pid));
      delete img.dataset.pid;
      if (cell && !failedAtlases.has(cell.src)) {
        img.className = 'c-img c-atlas';
        img.style.cssText = cell.style;
        img.src = cell.src;
        return;
      }
    } else if (cell) failedAtlases.add(cell.src);
    img.remove();
  }
  const SUB = { Continuous: ' ∞', Field: ' 场地', Equip: ' 装备', 'Quick-Play': ' 速攻', Counter: ' 反击' };
  const RACE_G = { 龙: '🐉', 战士: '⚔️', 魔法师: '🧙', 天使: '👼', 恶魔: '😈', 不死: '💀', 机械: '⚙️', 水: '🌊', 炎: '🔥', 岩石: '🪨', 鸟兽: '🦅',
    植物: '🌿', 昆虫: '🐞', 雷: '⚡', 兽: '🐺', 兽战士: '🐯', 恐龙: '🦖', 鱼: '🐟', 海龙: '🐍', 爬虫类: '🦎', 念动力: '🔮', 幻龙: '🐲', 幻神兽: '🌟' };
  const GLYPH_K = (d) => d.kind === 'spell' ? '📗' : d.kind === 'trap' ? '📕' : (RACE_G[d.race] || '✦');
  const ART = { stardust: 'art-stardust', red_dragon: 'art-red', ccapac_apu: 'art-apu', infernity_doom: 'art-red' };

  function esc(s) { return String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])); }

  function typeLine(d) {
    if (d.kind === 'spell') return '魔法卡';
    if (d.kind === 'trap') return '陷阱卡';
    const parts = [d.race + '族'];
    if (d.mtype === 'synchro') parts.push('同调');
    if (d.mtype === 'fusion') parts.push('融合');
    if (d.tuner) parts.push('调整');
    parts.push(d.mtype === 'normal' ? '通常' : '效果');
    return parts.join(' / ');
  }

  // c: 卡牌实例 {uid, def, ...}；duel 可选，用于显示当前攻守
  function cardHTML(c, o, duel) {
    o = o || {};
    const d = c.def;
    const size = o.size || 'md';
    const cls = ['card', 'sz-' + size];
    if (o.hidden) cls.push('back');
    else cls.push(d.kind === 'monster' ? d.mtype : d.kind);
    if (o.field) cls.push('field-card');
    if (o.field && d.kind === 'monster' && c.pos === 'def') cls.push('def');
    if (o.peek) cls.push('peek');
    if (o.extra) cls.push(...o.extra);
    const data = c.uid != null ? `data-uid="${c.uid}"` : '';
    if (o.hidden) return `<div class="${cls.join(' ')}" ${data}><div class="ring"></div></div>`;
    const big = size === 'lg' || size === 'xl';
    const attr = d.kind === 'spell' ? '魔' : d.kind === 'trap' ? '陷' : d.attr;
    let lv;
    if (d.kind === 'monster') lv = `<div class="c-lv">${'<i></i>'.repeat(Math.min(12, d.level || 0))}</div>`;
    else lv = `<div class="c-lv st">【${d.kind === 'spell' ? '魔法卡' : '陷阱卡'}${SUB[d.sub] || (d.continuous ? ' ∞' : '')}】</div>`;
    const artBg = artHTML(d);
    const art = `<div class="c-art ${ART[c.id || d.id] || 'art-' + attr}"><span class="glyph">${GLYPH[d.id] || GLYPH_K(d)}</span>${artBg}</div>`;
    const text = `<div class="c-text"><span class="ty">【${typeLine(d)}】</span>${big ? esc(d.text).replace(/\n/g, '<br>') : esc(d.short || d.text)}</div>`;
    let stat = '';
    if (d.kind === 'monster') {
      const atk = duel && c.owner != null ? duel.atk(c) : d.atk;
      const df = duel && c.owner != null ? duel.defv(c) : d.def;
      const cmp = (v, b) => (v > b ? 'up' : v < b ? 'down' : '');
      stat = `<div class="c-stat">ATK/<span class="${cmp(atk, d.atk)}">${atk}</span>&nbsp; DEF/<span class="${cmp(df, d.def)}">${df}</span></div>`;
    }
    let tag = '';
    if (d.impl === 'none' && big) tag = '<div class="c-tag none">效果未实现</div>';
    else if (d.mtype === 'fusion') tag = '<div class="c-tag fusion">融合</div>';
    else if (d.tuner) tag = '<div class="c-tag">调整</div>';
    else if (d.mtype === 'synchro') tag = '<div class="c-tag syn">同调</div>';
    return `<div class="${cls.join(' ')}" ${data}>
      <div class="c-top"><span class="c-name">${esc(d.name)}</span><span class="c-attr a-${attr}">${attr}</span></div>
      ${lv}${tag}${art}${text}${stat}</div>`;
  }

  // 仅定义（图鉴用）
  function defHTML(def, size) { return cardHTML({ def, id: def.id }, { size }); }

  const api = { cardHTML, defHTML, typeLine, esc, GLYPH, hasArt, artError };
  root.YGOView = api;
})(this);
