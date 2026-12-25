(function (root) {
  'use strict';
  // kind: monster | spell | trap ; mtype: normal | effect | synchro
  const C = {};
  function M(id, o) { C[id] = Object.assign({ id, kind: 'monster', mtype: 'effect', tuner: false }, o); }
  function S(id, o) { C[id] = Object.assign({ id, kind: 'spell' }, o); }
  function T(id, o) { C[id] = Object.assign({ id, kind: 'trap' }, o); }

  // ---------- 游星 ----------
  M('junk_synchron', { name: '废品同调士', level: 3, atk: 1300, def: 500, attr: '暗', race: '战士', tuner: true, archetype: 'synchron',
    text: '调整。通常召唤成功时，可以从自己墓地选 1 只 2 星以下怪兽守备表示特殊召唤。' });
  M('debris_dragon', { name: '碎片龙', level: 4, atk: 1000, def: 2000, attr: '风', race: '龙', tuner: true,
    text: '调整。通常召唤成功时，可以从自己墓地选 1 只攻击力 500 以下的怪兽攻击表示特殊召唤。' });
  M('tuningware', { name: '调和装置', level: 1, atk: 100, def: 300, attr: '地', race: '机械', tuner: true,
    text: '调整。作为同调素材送去墓地时，抽 1 张卡。' });
  M('speed_warrior', { name: '疾行战士', level: 2, atk: 900, def: 400, attr: '风', race: '战士',
    text: '通常召唤的回合，战斗阶段中原本攻击力变为 2 倍（1800）。' });
  M('quillbolt', { name: '刺猬', level: 2, atk: 800, def: 800, attr: '地', race: '兽',
    text: '自己场上有表侧调整时，主要阶段可以把墓地的这张卡守备表示特殊召唤。' });
  M('sonic_chick', { name: '音速雏鸡', level: 1, atk: 300, def: 300, attr: '地', race: '鸟兽',
    text: '不会被攻击力 1900 以上的怪兽战斗破坏。' });
  M('max_warrior', { name: '极限战士', level: 4, atk: 1800, def: 800, attr: '地', race: '战士', mtype: 'normal',
    text: '速度与力量兼备的战士。' });
  S('tuning', { name: '调律', text: '从卡组把 1 只「同调士」调整加入手牌，然后卡组最上方 1 张卡送去墓地。' });
  S('double_summon', { name: '二重召唤', text: '这个回合可以再通常召唤 1 次。' });
  S('monster_reborn', { name: '死者苏生', text: '选双方墓地 1 只怪兽，在自己场上攻击表示特殊召唤。' });
  T('scrap_iron', { name: '废铁稻草人', trigger: 'attack', text: '对方怪兽攻击宣言时：无效那次攻击，这张卡再盖放。' });
  T('defense_draw', { name: '防御抽卡', trigger: 'attack', text: '对方怪兽攻击宣言时：这次战斗自己受到的伤害变为 0，抽 1 张卡。' });
  M('magical_android', { name: '魔力机械人', level: 5, atk: 2400, def: 1700, attr: '光', race: '念动力', mtype: 'synchro',
    text: '调整＋调整以外怪兽 1 只以上。' });
  M('junk_warrior', { name: '废品战士', level: 5, atk: 2300, def: 1300, attr: '暗', race: '战士', mtype: 'synchro', needTuner: 'junk_synchron',
    text: '「废品同调士」＋调整以外怪兽 1 只以上。同调召唤成功时，攻击力上升自己场上 2 星以下怪兽攻击力的合计。' });
  M('turbo_warrior', { name: '涡轮战士', level: 6, atk: 2500, def: 1500, attr: '风', race: '战士', mtype: 'synchro',
    text: '调整＋调整以外怪兽 1 只以上。攻击 6 星以上的同调怪兽时，那只怪兽攻击力减半。' });
  M('nitro_warrior', { name: '氮气战士', level: 7, atk: 2800, def: 1800, attr: '火', race: '战士', mtype: 'synchro',
    text: '调整＋调整以外怪兽 1 只以上。自己在这个回合发动过魔法卡时，这张卡的攻击伤害计算中攻击力上升 1000（每回合 1 次）。' });
  M('stardust', { name: '星尘龙', level: 8, atk: 2500, def: 2000, attr: '风', race: '龙', mtype: 'synchro',
    text: '调整＋调整以外怪兽 1 只以上。对方发动破坏场上卡的效果时，可以解放这张卡，无效并破坏。这个效果解放的这张卡在结束阶段回到场上。' });

  // ---------- 杰克 ----------
  M('dark_resonator', { name: '黑暗共鸣者', level: 3, atk: 1300, def: 300, attr: '暗', race: '恶魔', tuner: true, archetype: 'resonator',
    text: '调整。每回合 1 次，不会被战斗破坏。' });
  M('chain_resonator', { name: '链共鸣者', level: 1, atk: 100, def: 100, attr: '光', race: '恶魔', tuner: true, archetype: 'resonator',
    text: '调整。通常召唤成功时，自己场上有同调怪兽的话，可以从卡组特殊召唤 1 只「链共鸣者」以外的「共鸣者」。' });
  M('mad_archfiend', { name: '疯狂恶魔', level: 4, atk: 1800, def: 0, attr: '暗', race: '恶魔', pierce: true,
    text: '攻击守备表示怪兽时，造成贯通伤害。' });
  M('vice_dragon', { name: '毁灭龙', level: 5, atk: 2000, def: 2400, attr: '暗', race: '龙',
    text: '对方场上有怪兽而自己场上没有怪兽时，可以从手牌特殊召唤。这个方法召唤的这张卡原本攻击力和守备力减半。' });
  M('medium_golem', { name: '中块头石魔', level: 4, atk: 1600, def: 0, attr: '地', race: '岩石', mtype: 'normal',
    text: '中等大小的岩石魔像。' });
  M('big_piece_golem', { name: '大块头石魔', level: 5, atk: 2100, def: 0, attr: '地', race: '岩石', mtype: 'normal',
    text: '巨大的岩石魔像。' });
  S('fissure', { name: '地裂', destroys: true, text: '破坏对方场上攻击力最低的 1 只表侧怪兽。' });
  S('rush_recklessly', { name: '猛进', text: '选自己场上 1 只表侧怪兽，攻击力上升 700，直到回合结束。（自己回合的主要/战斗阶段）' });
  T('sakuretsu', { name: '炸裂装甲', trigger: 'attack', destroys: true, text: '对方怪兽攻击宣言时：破坏那只攻击怪兽。' });
  T('mirror_force', { name: '神圣防护罩 -反射镜力-', trigger: 'attack', destroys: true, text: '对方怪兽攻击宣言时：破坏对方场上全部攻击表示怪兽。' });
  M('catastor', { name: '正义盟军·灾亡', level: 5, atk: 2200, def: 1200, attr: '暗', race: '机械', mtype: 'synchro',
    text: '调整＋调整以外怪兽 1 只以上。和暗属性以外的怪兽战斗时，伤害计算前破坏那只怪兽。' });
  M('goyo', { name: '五阳卫士', level: 6, atk: 2800, def: 2000, attr: '地', race: '战士', mtype: 'synchro',
    text: '调整＋调整以外怪兽 1 只以上。' });
  M('exploder', { name: '爆炸翼龙', level: 7, atk: 2400, def: 1600, attr: '暗', race: '龙', mtype: 'synchro',
    text: '调整＋调整以外怪兽 1 只以上。攻击攻击力不高于这张卡的表侧怪兽时，可以不进行伤害计算直接破坏它，给予对方那只怪兽攻击力的伤害。' });
  M('red_dragon', { name: '红莲魔龙', level: 8, atk: 3000, def: 2000, attr: '暗', race: '龙', mtype: 'synchro',
    text: '调整＋调整以外怪兽 1 只以上。攻击守备表示怪兽的伤害计算后，破坏对方场上全部守备表示怪兽。' });

  function rep(id, n) { return Array(n).fill(id); }
  const DECKS = {
    yusei: {
      name: '不动游星', ace: 'stardust', skill: 'gather_stars',
      main: [].concat(rep('junk_synchron', 3), rep('debris_dragon', 1), rep('tuningware', 1), rep('speed_warrior', 3),
        rep('quillbolt', 2), rep('sonic_chick', 1), rep('max_warrior', 3), rep('tuning', 2), rep('double_summon', 1),
        rep('monster_reborn', 1), rep('scrap_iron', 1), rep('sakuretsu', 1)),
      extra: ['magical_android', 'junk_warrior', 'turbo_warrior', 'nitro_warrior', 'stardust'],
    },
    jack: {
      name: '杰克·阿特拉斯', ace: 'red_dragon', skill: 'kings_presence',
      main: [].concat(rep('dark_resonator', 3), rep('chain_resonator', 3), rep('medium_golem', 2), rep('mad_archfiend', 3), rep('vice_dragon', 2),
        rep('big_piece_golem', 1), rep('fissure', 2), rep('monster_reborn', 1), rep('rush_recklessly', 2),
        rep('sakuretsu', 1)),
      extra: ['catastor', 'goyo', 'exploder', 'red_dragon'],
    },
  };
  const SKILLS = {
    gather_stars: { name: '聚集的星光', text: '每局 1 次（主要阶段）：从卡组把 1 只调整加入手牌。' },
    kings_presence: { name: '王者的风范', text: '每局 1 次（主要阶段）：自己 LP ≤ 对手时，手牌 1 只 5 星以上怪兽可以不解放通常召唤。' },
  };

  const api = { CARDS: C, DECKS, SKILLS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.YGOCards = api;
})(this);
