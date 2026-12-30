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
  const SUB = { Continuous: ' ∞', Field: ' 场地', Equip: ' 装备', 'Quick-Play': ' 速攻', Counter: ' 反击', Ritual: ' 仪式' };
  const RACE_G = { 龙: '🐉', 战士: '⚔️', 魔法师: '🧙', 天使: '👼', 恶魔: '😈', 不死: '💀', 机械: '⚙️', 水: '🌊', 炎: '🔥', 岩石: '🪨', 鸟兽: '🦅',
    植物: '🌿', 昆虫: '🐞', 雷: '⚡', 兽: '🐺', 兽战士: '🐯', 恐龙: '🦖', 鱼: '🐟', 海龙: '🐍', 爬虫类: '🦎', 念动力: '🔮', 幻龙: '🐲', 幻神兽: '🌟' };
  const GLYPH_K = (d) => d.kind === 'spell' ? '📗' : d.kind === 'trap' ? '📕' : (RACE_G[d.race] || '✦');
  const ART = { stardust: 'art-stardust', red_dragon: 'art-red', ccapac_apu: 'art-apu', infernity_doom: 'art-red' };

  // 教学卡沿用本地通用底图。各卡叠加独立纹章以便在小尺寸手牌中辨认。
  const CRESTS = {
    tide_circle: 'M50 18 78 67H22ZM50 80 22 33H78ZM50 39 59 50 50 61 41 50Z',
    tide_archon: 'M18 25 35 43 50 16 65 43 82 25 72 62 50 71 28 62ZM28 71Q39 76 50 81Q61 76 72 71M50 39 57 51 50 61 43 51Z',
    tide_oracle: 'M24 77 62 39M56 16 63 24 75 25 76 37 84 44 72 45 68 56 60 46 49 47 50 36 41 29 53 26ZM26 35 29 43 37 46 29 49 26 57 23 49 15 46 23 43Z',
    tide_pearl: 'M44 78 17 51Q9 41 22 37Q20 24 36 28Q40 13 50 24Q60 13 64 28Q80 24 78 37Q91 41 83 51L56 78ZM22 37 40 59M78 37 60 59M36 28 44 48M64 28 56 48M38 58A12 12 0 1 0 62 58A12 12 0 1 0 38 58',
    tide_crown: 'M14 48Q23 27 47 40Q65 57 73 43Q62 37 62 26L77 34 88 22Q91 46 80 47Q68 76 34 73Q16 72 14 48ZM15 53Q30 58 45 55L36 65M26 45h2M42 30 36 18 47 22 54 14 58 27Z',
    star_frame: 'M13 63 33 36 50 48 67 36 87 63H73L65 54 54 64H46L35 54 27 63ZM33 36 29 22 40 30M67 36 71 22 60 30M17 72H83M50 23V36M43 29H57',
    star_relay: 'M22 34Q34 71 72 57Q47 83 22 34ZM42 47 63 25M59 23 65 19 70 25 65 31ZM47 61 39 79H64L54 59M62 40Q78 38 79 24M64 49Q88 45 87 20',
    star_path: 'M50 12 84 72 58 61 50 75 42 61 16 72ZM50 28 40 54 50 49 60 54ZM32 72 28 80M68 72 72 80M50 80V89',
    star_eclipse: 'M15 71 22 47 61 15 72 18 36 59 30 80ZM27 60 32 46 70 11 83 24 49 62 32 73ZM50 56 85 25 86 40 53 72 37 75ZM37 45 56 63M47 35 65 53M16 83 25 76M69 25 73 29',
    star_compass: 'M50 11 58 39 89 50 58 61 50 89 42 61 11 50 42 39ZM50 40 60 50 50 60 40 50ZM31 34 24 24 36 30M64 70 76 76 69 65M64 30 76 24 69 35M31 65 24 76 36 70',
  };
  function crest(d) {
    if (!d.original || !Object.hasOwn(CRESTS, d.id)) return '';
    const tide = d.id.startsWith('tide_');
    return `<svg aria-hidden="true" class="orig-crest ${tide ? 'tide' : 'star'}" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="46" fill="none" stroke-width=".7"/>
      <circle cx="50" cy="50" r="42" stroke-dasharray="${tide ? '1 2' : '9 3 2 3'}" stroke-width="1.5" fill="none"/>
      <path d="${CRESTS[d.id]}" fill-rule="evenodd" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round"/>
    </svg>`;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch])); }

  function typeLine(d) {
    if (d.kind === 'spell') return '魔法卡';
    if (d.kind === 'trap') return '陷阱卡';
    const parts = [d.race + '族'];
    if (d.mtype === 'synchro') parts.push('同调');
    if (d.mtype === 'fusion') parts.push('融合');
    if (d.mtype === 'ritual') parts.push('仪式');
    if (d.mtype === 'xyz') parts.push('超量');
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
    if (d.mtype === 'xyz') lv = `<div class="c-lv rank" aria-label="${d.rank} 阶">${'<i></i>'.repeat(d.rank)}${d.rank} 阶</div>`;
    else if (d.kind === 'monster') lv = `<div class="c-lv">${'<i></i>'.repeat(Math.min(12, d.level || 0))}</div>`;
    else lv = `<div class="c-lv st">【${d.kind === 'spell' ? '魔法卡' : '陷阱卡'}${SUB[d.sub] || (d.continuous ? ' ∞' : '')}】</div>`;
    const artBg = artHTML(d);
    const art = `<div class="c-art ${ART[c.id || d.id] || 'art-' + attr}"><span class="glyph">${GLYPH[d.id] || GLYPH_K(d)}</span>${artBg}${crest(d)}</div>`;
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
    else if (d.mtype === 'ritual') tag = '<div class="c-tag ritual">仪式</div>';
    else if (d.mtype === 'xyz') {
      const held = o.field || c.overlay ? ` · 素材 ${c.overlay?.length || 0}` : '';
      tag = `<div class="c-tag xyz">超量${held}</div>`;
    }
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
