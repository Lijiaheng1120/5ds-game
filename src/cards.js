(function (root) {
  'use strict';
  // kind: monster | spell | trap ; mtype: normal | effect | synchro | fusion | ritual | xyz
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

  M('quickdraw', { name: '速攻同调士', level: 5, atk: 700, def: 1400, attr: '风', race: '战士', tuner: true, archetype: 'synchron',
    text: '调整。可以把手牌 1 只其他怪兽送去墓地，从手牌特殊召唤这张卡。' });
  M('nitro_synchron', { name: '氮气同调士', level: 2, atk: 300, def: 100, attr: '火', race: '机械', tuner: true, archetype: 'synchron',
    text: '调整。作为「氮气战士」的同调素材送去墓地时，抽 1 张卡。' });
  M('shield_warrior', { name: '盾牌战士', level: 3, atk: 800, def: 1600, attr: '地', race: '战士',
    text: '自己怪兽要被战斗破坏时，可以把墓地的这张卡除外，那只怪兽不会被破坏（每次战斗 1 次）。' });
  S('mst', { name: '旋风', destroys: true, text: '选场上 1 张魔法 / 陷阱卡破坏。' });
  T('starlight_road', { name: '星光大道', destroys: false, text: '对方发动会破坏自己场上 2 张以上卡的效果时：无效并破坏，然后可以从额外卡组特殊召唤「星尘龙」。' });
  M('junk_gardna', { name: '废品护卫者', level: 6, atk: 1400, def: 2600, attr: '地', race: '战士', mtype: 'synchro', needTuner: 'junk_synchron',
    text: '「废品同调士」＋调整以外怪兽 1 只以上。每回合 1 次：改变对方场上 1 只表侧怪兽的表示形式。' });
  M('junk_archer', { name: '废品弓箭手', level: 7, atk: 2300, def: 2000, attr: '地', race: '战士', mtype: 'synchro', needTuner: 'junk_synchron',
    text: '「废品同调士」＋调整以外怪兽 1 只以上。每回合 1 次（这张卡攻击前）：把对方场上 1 只怪兽除外，结束阶段回到场上。' });

  // ---------- 杰克 ----------
  M('dark_resonator', { name: '黑暗共鸣者', level: 3, atk: 1300, def: 300, attr: '暗', race: '恶魔', tuner: true, archetype: 'resonator',
    text: '调整。每回合 1 次，不会被战斗破坏。' });
  M('chain_resonator', { name: '链共鸣者', level: 1, atk: 100, def: 100, attr: '光', race: '恶魔', tuner: true, archetype: 'resonator',
    text: '调整。通常召唤成功时，自己场上有同调怪兽的话，可以从卡组特殊召唤 1 只「链共鸣者」以外的「共鸣者」。' });
  M('mad_archfiend', { name: '疯狂恶魔', level: 4, atk: 1800, def: 0, attr: '暗', race: '恶魔', pierce: true,
    text: '攻击守备表示怪兽时，造成贯通伤害。' });
  M('red_resonator', { name: '红色共鸣者', level: 2, atk: 600, def: 200, attr: '火', race: '恶魔', tuner: true, archetype: 'resonator',
    text: '调整。通常召唤成功时，可以从手牌特殊召唤 1 只 4 星以下怪兽。' });
  M('flare_resonator', { name: '火焰共鸣者', level: 3, atk: 300, def: 1300, attr: '火', race: '恶魔', tuner: true, archetype: 'resonator',
    text: '调整。用这张卡作为素材同调召唤的怪兽攻击力上升 300。' });
  M('battle_fader', { name: '战斗消除者', level: 1, atk: 0, def: 0, attr: '暗', race: '恶魔', tuner: true,
    text: '调整。对方怪兽直接攻击宣言时，可以从手牌特殊召唤这张卡，结束战斗阶段。' });
  M('red_sprinter', { name: '赤色疾行者', level: 4, atk: 1700, def: 1200, attr: '火', race: '恶魔',
    text: '通常召唤成功时，自己场上没有其他怪兽的话，可以从手牌特殊召唤 1 只 3 星以下恶魔族调整。' });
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
  T('threatening_roar', { name: '威吓的咆哮', trigger: 'attack', text: '对方怪兽攻击宣言时：无效那次攻击，这个回合对方不能再攻击。' });
  M('mist_wurm', { name: '雾之壁蛇', level: 9, atk: 2500, def: 1500, attr: '风', race: '水族', mtype: 'synchro',
    text: '调整＋调整以外怪兽 2 只以上。同调召唤成功时，选对方场上最多 3 张卡返回手牌。' , minNonTuners: 2 });
  M('thought_ruler', { name: '思念统治恶魔', level: 8, atk: 2700, def: 2300, attr: '暗', race: '念动力', mtype: 'synchro',
    text: '调整＋调整以外怪兽 1 只以上。战斗破坏对方怪兽时，回复那只怪兽原本攻击力的 LP。' });
  M('catastor', { name: '正义盟军·灾亡', level: 5, atk: 2200, def: 1200, attr: '暗', race: '机械', mtype: 'synchro',
    text: '调整＋调整以外怪兽 1 只以上。和暗属性以外的怪兽战斗时，伤害计算前破坏那只怪兽。' });
  M('goyo', { name: '五阳卫士', level: 6, atk: 2800, def: 2000, attr: '地', race: '战士', mtype: 'synchro',
    text: '调整＋调整以外怪兽 1 只以上。战斗破坏对方怪兽时，可以把那只怪兽在自己场上守备表示特殊召唤。' });
  M('exploder', { name: '爆炸翼龙', level: 7, atk: 2400, def: 1600, attr: '暗', race: '龙', mtype: 'synchro',
    text: '调整＋调整以外怪兽 1 只以上。攻击攻击力不高于这张卡的表侧怪兽时，可以不进行伤害计算直接破坏它，给予对方那只怪兽攻击力的伤害。' });
  M('red_dragon', { name: '红莲魔龙', level: 8, atk: 3000, def: 2000, attr: '暗', race: '龙', mtype: 'synchro',
    text: '调整＋调整以外怪兽 1 只以上。攻击守备表示怪兽的伤害计算后，破坏对方场上全部守备表示怪兽。' });


  // 卡面短效果 + 同调口上
  const SHORT = {
    junk_synchron: '召唤时：墓地 ≤2 星怪兽守备复活', debris_dragon: '召唤时：墓地 ATK≤500 怪兽复活', tuningware: '作为同调素材：抽 1 张',
    speed_warrior: '召唤回合战斗阶段 ATK 翻倍', quillbolt: '有调整时：从墓地复活', sonic_chick: '不被 ATK≥1900 战斗破坏', max_warrior: '通常怪兽',
    tuning: '检索「废品同调士」，墓地 +1', double_summon: '本回合可再通常召唤 1 次', monster_reborn: '复活双方墓地 1 只怪兽',
    scrap_iron: '无效攻击，再盖放', defense_draw: '战斗伤害 0 并抽 1 张', magical_android: '同调：调整+非调整',
    junk_warrior: '吸收 ≤2 星怪兽的攻击力', turbo_warrior: '攻击 6 星以上同调时其 ATK 减半', nitro_warrior: '发动过魔法时 ATK+1000',
    stardust: '解放自身无效破坏，结束阶段回归', dark_resonator: '每回合 1 次不被战斗破坏', chain_resonator: '有同调时：卡组拉共鸣者',
    mad_archfiend: '贯通伤害', vice_dragon: '对方有怪兽时手牌特召（攻守减半）', medium_golem: '通常怪兽', big_piece_golem: '通常怪兽',
    fissure: '破坏对方 ATK 最低的怪兽', rush_recklessly: '自己 1 只怪兽 ATK+700', sakuretsu: '破坏攻击怪兽', mirror_force: '破坏对方全部攻击表示怪兽',
    catastor: '与非暗属性战斗：直接破坏', goyo: '战斗破坏的怪兽抢过来',
    quickdraw: '丢 1 只怪兽：从手牌特召', nitro_synchron: '做氮气战士素材：抽 1 张', shield_warrior: '墓地除外：防战斗破坏',
    mst: '破坏 1 张魔法 / 陷阱', starlight_road: '无效群体破坏，召唤星尘龙', junk_gardna: '每回合改变对方表示形式',
    junk_archer: '除外对方 1 只怪兽到结束阶段', red_resonator: '召唤时：手牌特召 ≤4 星', flare_resonator: '同调怪兽 ATK+300',
    battle_fader: '被直接攻击时：特召并结束战斗', red_sprinter: '单独召唤时：特召手牌恶魔调整', threatening_roar: '无效攻击，本回合不能再攻击',
    mist_wurm: '同调时：对方最多 3 张卡回手', thought_ruler: '战斗破坏怪兽：回复其 ATK', exploder: '直接破坏并造成其 ATK 伤害', red_dragon: '攻击守备后：全灭守备怪兽',
  };
  const CHANT = {
    stardust: '集结的星辰，化为新的力量！成为照亮前路的光芒吧！同调召唤！飞翔吧，星尘龙！',
    red_dragon: '王者的鼓动，于此刻响彻大地！见证这股力量吧！同调召唤！我的魂，红莲魔龙！',
    junk_warrior: '集结的星辰，召唤新的力量！成为光芒照耀的道路吧！同调召唤！出来吧，废品战士！',
    nitro_warrior: '集结的星辰，点燃新的力量！同调召唤！全开吧，氮气战士！',
    turbo_warrior: '集结的星辰，化为疾风！同调召唤！加速吧，涡轮战士！',
    exploder: '王者的怒火，化为爆炎之翼！同调召唤！爆炸翼龙！',
    catastor: '正义的使者，降临吧！同调召唤！正义盟军·灾亡！',
    goyo: '守护之力，束缚邪恶！同调召唤！五阳卫士！',
    junk_gardna: '集结的星辰，化为守护之盾！同调召唤！守护吧，废品护卫者！',
    junk_archer: '集结的星辰，化为贯穿的箭矢！同调召唤！射穿吧，废品弓箭手！',
    mist_wurm: '迷雾之中，巨蛇苏醒！同调召唤！雾之壁蛇！',
    thought_ruler: '王者的意志，支配一切思念！同调召唤！思念统治恶魔！',
    magical_android: '心灵之力，凝聚成形！同调召唤！魔力机械人！',
  };

  // ---------- 鬼柳京介（永火 / 地缚神） ----------
  const INF = { archetype: 'infernity', race: '恶魔', attr: '暗' };
  M('infernity_archfiend', Object.assign({ name: '永火恶魔', level: 4, atk: 1800, def: 1200,
    text: '通常召唤成功时，自己手牌为 0 张的话，可以从卡组把 1 张「永火」卡加入手牌。' }, INF));
  M('infernity_necromancer', Object.assign({ name: '永火死灵', level: 3, atk: 0, def: 2000,
    text: '通常召唤成功时变为守备表示。每回合 1 次，自己手牌为 0 张时：从墓地特殊召唤 1 只「永火死灵」以外的「永火」怪兽。' }, INF));
  M('infernity_beast', Object.assign({ name: '永火野兽', level: 3, atk: 1600, def: 1200,
    text: '自己手牌为 0 张时，这张卡攻击的场合，对方不能发动陷阱卡。' }, INF));
  M('infernity_destroyer', Object.assign({ name: '永火毁灭者', level: 6, atk: 2300, def: 1000,
    text: '战斗破坏对方怪兽时，自己手牌为 0 张的话，给予对方 1600 点伤害。' }, INF));
  M('infernity_mirage', Object.assign({ name: '永火幻象', level: 1, atk: 0, def: 0,
    text: '自己手牌为 0 张时：解放这张卡，从墓地特殊召唤最多 2 只「永火幻象」以外的「永火」怪兽。' }, INF));
  M('infernity_guardian', Object.assign({ name: '永火守护者', level: 4, atk: 1200, def: 1700,
    text: '自己手牌为 0 张时，这张卡不会被战斗或效果破坏。' }, INF));
  M('infernity_dwarf', Object.assign({ name: '永火矮人', level: 2, atk: 800, def: 500, tuner: true,
    text: '调整。自己手牌为 0 张时，自己的怪兽攻击守备表示怪兽造成贯通伤害。' }, INF));
  M('infernity_avenger', Object.assign({ name: '永火复仇者', level: 1, atk: 0, def: 0, tuner: true,
    text: '调整。自己的怪兽被战斗破坏时，自己手牌为 0 张的话，可以把墓地的这张卡特殊召唤，等级变为被破坏怪兽的等级。' }, INF));
  M('ccapac_apu', { name: '地缚神 Ccapac Apu', level: 10, atk: 3000, def: 2500, attr: '暗', race: '恶魔', earthbound: true,
    text: '场上只能有 1 只「地缚神」。对方不能选择这张卡作为攻击对象。这张卡可以直接攻击。战斗破坏对方怪兽时，给予对方那只怪兽攻击力的伤害。' });
  S('infernity_launcher', { name: '永火发射器', continuous: true,
    text: '永续魔法。每回合 1 次：把手牌 1 只「永火」怪兽送去墓地。自己手牌为 0 张时：把这张卡送去墓地，从墓地特殊召唤最多 2 只「永火」怪兽。' });
  S('into_the_void', { name: '虚无之抽卡', text: '自己手牌 3 张以上时（不含这张）：抽 1 张卡。这个回合的结束阶段，丢弃全部手牌。' });
  T('infernity_barrier', { name: '永火屏障', trigger: 'attack', destroys: true,
    text: '对方怪兽攻击宣言时，自己手牌为 0 张且场上有表侧攻击表示的「永火」怪兽：无效那次攻击并破坏攻击怪兽。' });
  T('infernity_break', { name: '永火破坏', trigger: 'attack', destroys: true,
    text: '对方怪兽攻击宣言时，自己手牌为 0 张：把墓地 1 只「永火」怪兽除外，破坏攻击怪兽。' });
  M('infernity_doom', { name: '永火末日龙', level: 8, atk: 3000, def: 2400, attr: '暗', race: '龙', mtype: 'synchro', archetype: 'infernity',
    text: '调整＋调整以外怪兽 1 只以上。每回合 1 次，自己手牌为 0 张时：破坏对方 1 只表侧怪兽，给予对方那只怪兽攻击力一半的伤害。这个回合这张卡不能攻击。' });
  M('hundred_eyes', { name: '百眼龙', level: 8, atk: 3000, def: 2500, attr: '暗', race: '龙', mtype: 'synchro',
    text: '调整＋调整以外怪兽 1 只以上。（本作简化）这张卡不会被效果破坏。' });
  M('brionac', { name: '冰结界之龙 光枪龙', level: 6, atk: 2300, def: 1400, attr: '水', race: '龙', mtype: 'synchro',
    text: '调整＋调整以外怪兽 1 只以上。每回合 1 次：丢弃任意张手牌，把相同数量的对方场上的卡返回手牌。' });
  Object.assign(SHORT, {
    infernity_archfiend: '0 手牌召唤：检索永火卡', infernity_necromancer: '0 手牌：墓地复活永火', infernity_beast: '0 手牌攻击：对方不能发陷阱',
    infernity_destroyer: '0 手牌破坏怪兽：烧 1600', infernity_mirage: '0 手牌：解放复活 2 只永火', infernity_guardian: '0 手牌：不被战斗/效果破坏',
    infernity_dwarf: '0 手牌：己方贯通', infernity_avenger: '0 手牌：怪兽被破坏时复活', ccapac_apu: '不能被攻击，可直接攻击',
    into_the_void: '抽 1，结束阶段丢光手牌', infernity_launcher: '送永火进墓地；0 手牌时拉回 2 只', infernity_barrier: '0 手牌：无效攻击并破坏', infernity_break: '0 手牌：除外墓地永火破坏攻击者',
    infernity_doom: '0 手牌：破坏 1 只并烧一半 ATK', hundred_eyes: '不会被效果破坏', brionac: '丢 N 张，弹回对方 N 张',
  });
  Object.assign(CHANT, {
    infernity_doom: '燃尽一切的地狱之火，从虚无中升起！同调召唤！永火末日龙！',
    hundred_eyes: '黑暗中睁开的百只眼睛，看穿一切！同调召唤！百眼龙！',
    brionac: '冰结界的守护龙，降临吧！同调召唤！光枪龙！',
  });

  for (const id in C) { C[id].short = SHORT[id] || ''; if (CHANT[id]) C[id].chant = CHANT[id]; }

  function rep(id, n) { return Array(n).fill(id); }
  const DECKS = {
    yusei: {
      name: '不动游星', ace: 'stardust', skill: 'gather_stars',
      main: [].concat(rep('junk_synchron', 3), rep('quickdraw', 2), rep('nitro_synchron', 2), rep('debris_dragon', 1), rep('tuningware', 1),
        rep('speed_warrior', 3), rep('quillbolt', 2), rep('sonic_chick', 1), rep('shield_warrior', 2), rep('max_warrior', 2),
        rep('tuning', 2), rep('double_summon', 1), rep('monster_reborn', 1), rep('mst', 1),
        rep('scrap_iron', 1), rep('starlight_road', 1), rep('sakuretsu', 1), rep('defense_draw', 1)),
      extra: ['junk_warrior', 'junk_gardna', 'nitro_warrior', 'junk_archer', 'turbo_warrior', 'stardust'],
    },
    jack: {
      name: '杰克·阿特拉斯', ace: 'red_dragon', skill: 'kings_presence',
      main: [].concat(rep('dark_resonator', 3), rep('chain_resonator', 2), rep('red_resonator', 2), rep('flare_resonator', 1), rep('battle_fader', 1),
        rep('mad_archfiend', 3), rep('red_sprinter', 2), rep('vice_dragon', 2), rep('big_piece_golem', 2), rep('medium_golem', 1),
        rep('fissure', 2), rep('rush_recklessly', 2), rep('monster_reborn', 1), rep('mst', 1),
        rep('sakuretsu', 1), rep('threatening_roar', 1), rep('mirror_force', 1)),
      extra: ['catastor', 'goyo', 'exploder', 'thought_ruler', 'red_dragon', 'mist_wurm'],
    },
    kiryu: {
      name: '鬼柳京介', ace: 'ccapac_apu', skill: 'infernity_soul',
      main: [].concat(rep('infernity_archfiend', 3), rep('infernity_necromancer', 1), rep('infernity_beast', 3), rep('infernity_destroyer', 2),
        rep('infernity_guardian', 1), rep('infernity_dwarf', 3), rep('infernity_avenger', 2), rep('ccapac_apu', 1),
        rep('infernity_launcher', 2), rep('monster_reborn', 1), rep('mst', 1),
        rep('infernity_barrier', 2), rep('infernity_break', 1), rep('mirror_force', 1)),
      extra: ['catastor', 'brionac', 'goyo', 'exploder', 'infernity_doom', 'hundred_eyes'],
    },
  };
  const SKILLS = {
    gather_stars: { name: '聚集的星光', text: '每局 1 次（主要阶段）：从卡组把 1 只调整加入手牌。' },
    infernity_soul: { name: '虚无之力', text: '每局 1 次（主要阶段）：手牌 1~3 张时，把手牌全部送去墓地，然后从墓地（含刚送去的）特殊召唤最多 2 只「永火」怪兽。' },
    kings_presence: { name: '王者的风范', text: '每局 1 次（主要阶段）：自己 LP ≤ 对手时，手牌 1 只 5 星以上怪兽可以不解放通常召唤。' },
  };

  // ---------- 扩展卡池（tools/build_pool.py 生成，约 5000 张） ----------
  const Pool = (typeof module !== 'undefined' && module.exports) ? require('./cardpool.js') : root.YGOPool;
  const themePool = typeof module !== 'undefined' && module.exports ? require('./theme-pool.js') : root.ThemePool;
  const PLACE = { Continuous: true, Field: true, Equip: true };
  if (Pool) {
    for (const [cid, inf] of Object.entries(Pool.CUSTOM_PID)) {
      if (!C[cid]) continue;
      Object.assign(C[cid], { pid: inf.pid, en: inf.en, arch: inf.arch || undefined, official: inf.official, impl: 'custom' });
    }
    for (const p of Pool.POOL.concat(themePool)) {
      if (C[p.id]) continue;
      const d = {
        id: p.id, pid: p.pid, name: p.name, text: p.text, official: p.text, kind: p.kind, en: p.en, arch: p.arch, fx: p.fx || [], impl: p.impl,
        notes: p.impl_notes || [], sub: p.sub, dl: p.dl, pool: true,
      };
      if (p.kind === 'monster') {
        Object.assign(d, { mtype: p.mtype, level: p.level, atk: p.atk, def: p.def, attr: p.attr, race: p.race, tuner: !!p.tuner, flipM: !!p.flipM });
        if (p.mtype === 'synchro') Object.assign(d, { tunerName: p.tunerName, tunerArch: p.tunerArch, tunerAttr: p.tunerAttr, minNonTuners: p.minNon });
        if (d.fx.some((f) => f.t === 'pierce')) d.pierce = true;
      } else {
        if (PLACE[p.sub]) d.continuous = true;
        if (d.fx.some((f) => f.t === 'onAttack')) d.trigger = 'attack';
        if (d.fx.some((f) => f.t === 'onAttack' && f.acts.some((a) => /^kill/.test(a.a)))) d.destroys = true;
      }
      const ns = d.notes.length ? d.notes.join('；') : '';
      d.short = p.mtype === 'normal' ? '通常怪兽' : (ns || (p.text.replace(/\n/g, ' ').slice(0, 30) + '…'));
      if (p.impl === 'none') d.short = '（效果未实现）' + p.text.replace(/\n/g, ' ').slice(0, 24) + '…';
      C[p.id] = d;
    }
  }

  // 预设用卡逐张覆写。保留原文和 pool 标识，项目效果沿用通用连锁与选择器。
  // 特有的起动和诱发动作由 presets.js 结算，持续效果直接挂在对应规则窗口。
  function preset(pid, text, fx, extra) {
    const card = C['p' + pid];
    if (!card) return;
    Object.assign(card, { impl: 'custom', text, short: text, notes: [text], fx: fx || [] }, extra);
  }
  const trig = (on, acts, extra) => Object.assign({ t: 'trig', on, opt: true, acts }, extra);
  const special = (on, code, label, extra) => trig(on, [{ a: 'preset', code, label }], extra);
  const ignite = (code, label) => special('ignite', code, label);
  const summonFrom = (locs, f, def) => ({ a: 'ssFrom', locs, f: Object.assign({ kind: 'monster' }, f), def: !!def });
  const handBW = { t: 'handSS', cond: 'arch', arch: 'Blackwing' };
  const oppOnly = { t: 'handSS', cond: 'oppOnly' };
  const destroy = { a: 'destroy', what: 'card', n: 1, side: 'any' };
  // 对已有模板补充适用区域和代价条件，保留生成卡池的原始定义。
  function amendTrigger(pid, on, changes) {
    const card = C['p' + pid];
    if (card) card.fx = card.fx.map((f) => f.t === 'trig' && f.on === on ? { ...f, ...changes } : f);
  }
  amendTrigger(48686504, 'ignite', { // 孤燃花可解放自身，每张卡各限一次。
    perCopy: true, cost: { tribute1: true, allowSelf: true, faceUp: true, f: { race: '植物' } },
  });
  amendTrigger(89252157, 'ignite', { where: 'gy' }); // 蔷薇恋人
  for (const pid of [26202165, 78010363]) { // 三眼怪、黑森林女巫
    amendTrigger(pid, 'died', { alsoOn: 'synMat', opt: false, oncePerName: true });
  }
  amendTrigger(84824601, 'died', { alsoOn: 'synMat' }); // 植物少女
  preset(22835145, '不能特殊召唤。通常召唤时，可从墓地守备表示特殊召唤 1 只 4 星以下的黑羽。', [
    trig('summon', [summonFrom(['gy'], { lvMax: 4, arch: 'Blackwing' }, true)]),
  ], { cannotSpecial: true });
  preset(4178474, '丢弃 1 张手牌，破坏场上 1 张卡。', [{ t: 'act', cost: { discard: 1 }, acts: [destroy] }]);
  preset(91351370, '永续魔法。通常召唤黑羽时，可检索 1 只攻击力更低的黑羽。', [{ t: 'act', acts: [{ a: 'preset', code: 'wind', label: '黑羽召唤时检索' }] }]);
  preset(1073952, '把自己场上 1 张表侧永续陷阱送去墓地，抽 2 张。', [{ t: 'act', cost: { continuousTrap: true }, acts: [{ a: 'draw', n: 2 }] }]);
  preset(26533075, '对方攻击时改变攻击怪兽的表示形式。盖放时被对方魔陷破坏送墓，破坏场上 1 只怪兽。', [{ t: 'onAttack', acts: [{ a: 'posAttacker' }] }], { trigger: 'attack' });
  preset(40619825, '装备怪兽攻击力 +1000。从场上送墓后可在主要阶段解放 1 只怪兽，回到卡组最上方。', [{ t: 'equip', atk: 1000 }, special('ignite', 'axe', '解放 1 只怪兽回收装备', { where: 'gy', cost: { tribute1: true } })]);

  preset(2009101, '有其他黑羽时手牌特召。每回合 1 次，使对方 1 只表侧怪兽的攻守减半。', [handBW, ignite('gale', '对方 1 只表侧怪兽攻守减半')]);
  preset(73652465, '有其他黑羽时手牌特召。作为同调素材时，可改变场上 1 只怪兽的表示形式。', [handBW, special('synMat', 'oroshi', '改变 1 只怪兽的表示形式')]);
  preset(71187462, '有其他黑羽时手牌特召。每回合 1 次，与卡组的黑羽非调整合计 8 星送墓，从额外特召黑翼龙。本回合额外仅限暗属性。', [handBW, ignite('vata', '与卡组黑羽送墓，特召黑翼龙')]);
  preset(81105204, '有其他黑羽时手牌特召。每回合 1 次免受魔法、陷阱效果破坏。', [handBW]);
  preset(75498415, '只有对方有怪兽时免解放召唤。每回合 1 次，将其余黑羽的攻击力合计加给己方 1 只黑羽，本回合只能由它攻击。', [{ t: 'noTrib', cond: 'oppOnly' }, ignite('sirocco', '集中场上黑羽的攻击力')]);
  preset(28190303, '自己只有 1 只其他表侧黑羽时可从手牌特召。每回合首次战斗破坏无效。', [{ t: 'handSS', cond: 'gladius' }, { t: 'battleShield1' }]);
  preset(76913983, '攻击守备怪兽时，伤害步骤内攻击力 +500，造成贯通伤害。', [{ t: 'pierce' }], { pierce: true });
  preset(95040215, '特召时给予对方 800 伤害，对方 1 只表侧怪兽攻守下降 800。在场时可额外通常召唤 1 只黑羽。', [special('ss', 'nothung', '给予 800 伤害，攻守下降 800', { opt: false })]);
  preset(69031175, '不会被战斗破坏，自身战斗伤害为零。攻击后可放置楔指示物，主要阶段可取除全部楔，使相应怪兽本回合攻守归零。', [{ t: 'noDmg' }, { t: 'noBattleDestroy' }, ignite('wedge', '移除楔指示物，攻守归零')]);
  preset(81983656, '每回合各 1 次，可复活墓地 1 只 5 星以上鸟兽族怪兽，或把针对自身的攻击转移给己方其他黑羽。', [ignite('hawk', '复活 5 星以上鸟兽族')], { nonTunerArch: 'Blackwing' });
  preset(33236860, '同调召唤时，可放弃本回合战斗，破坏最多 2 只守备力低于自身攻击力的表侧怪兽。对方回合保护己方黑羽 1 次免于战斗破坏。', [special('synchro', 'silver', '放弃战斗，破坏最多 2 只怪兽')]);
  preset(9012916, '效果伤害改为放置黑羽指示物，每个使攻击力下降 700。每回合 1 次，取除全部指示物，使对方 1 只表侧怪兽攻击力相应下降并造成等量伤害。', [ignite('blackDragon', '移除黑羽指示物，削弱对手并造成伤害')]);

  preset(17720747, '不能特殊召唤。通常召唤且己方场上没有其他卡时，抽 1 张并公开，若非怪兽则丢弃该卡并破坏自身。', [special('summon', 'witch', '抽 1 张并公开', { opt: false })], { cannotSpecial: true });
  preset(2986553, '通常召唤时，可从手牌特召 1 只 4 星以下植物族。对方不能选择己方植物族作为攻击对象。', [trig('summon', [summonFrom(['hand'], { race: '植物', lvMax: 4 })])]);
  preset(12213463, '己方有龙族或植物族调整时手牌特召。通常召唤时，可从手牌或墓地特召其他蔷薇龙。作为同调素材时，可从卡组送墓 1 只 4 星以上植物族。', [{ t: 'handSS', cond: 'roseTuner' }, special('summon', 'whiteRose', '特召其他蔷薇龙'), trig('synMat', [{ a: 'mill', f: { lvMin: 4, race: '植物' } }], { opt1: true })]);
  preset(96385345, '战斗破坏对方怪兽后可解放自身，从手牌或卡组守备特召 1 只植物族。手牌丢弃自身可检索 7 星以上植物族。', [trig('battleKill', [summonFrom(['hand', 'deck'], { race: '植物' }, true)], { cost: { tributeSelf: true } }), trig('ignite', [{ a: 'search', f: { race: '植物', lvMin: 7 } }], { where: 'hand', cost: { discardSelf: true } })]);
  preset(25862681, '每回合各 1 次，可放弃战斗从手牌特召 4 星以下怪兽，或破坏全部场地魔法并回复 1000 LP，再检索不同名场地魔法。', [ignite('fairy', '放弃战斗，手牌特召'), ignite('field', '破坏场地魔法并回复 1000 LP')]);
  preset(2403771, '每回合 1 次，可公开卡组的 3 张装备魔法，随机 1 张加入手牌。被破坏时可送墓自身的装备魔法代替。', [ignite('tool', '从 3 张装备魔法中随机获得 1 张')]);
  preset(65749035, '每回合 1 次，丢弃 1 至 2 张手牌，破坏相同数量的对方场上卡。', [ignite('gungnir', '丢弃手牌，破坏对方的卡')], { nonTunerAttr: '水' });
  preset(40139997, '同调召唤时可除外双方全部墓地。以黑蔷薇龙或植物族同调为素材时还可破坏场上其他卡。可解放自身无效对方破坏效果，再特召黑蔷薇龙。', [special('synchro', 'ruddy', '除外双方墓地的全部卡')]);
  preset(68124775, '同调召唤时，除外对方场上 1 只表侧同调怪兽。', [special('synchro', 'orient', '除外对方 1 只同调怪兽', { opt: false })]);
  preset(59797187, '伤害步骤结束时，与这张卡战斗的对方怪兽变为里侧守备表示。');
  preset(10375182, '己方战士族攻击力 +400。自己有其他怪兽时，不能被选为攻击对象。');
  preset(2460565, '通常召唤时，可从手牌特召 1 只 4 星以下怪兽。保护己方其他战士族不被选择为攻击对象。', [trig('summon', [summonFrom(['hand'], { lvMax: 4 })])]);
  preset(63364266, '场上每有 1 只其他地属性战士族同调，攻击力 +300。可特召战斗破坏的对方怪兽，其攻击力减半。');
  preset(98637386, '每回合 1 次，可特召战斗破坏的对方怪兽。该怪兽造成的战斗伤害减半。');
  preset(97204936, '调整＋调整以外的怪兽 1 只以上。无效果同调怪兽。');
  preset(76774528, '每回合 1 次，破坏双方场上各 1 张卡。被对方破坏送墓时可复活墓地 1 只非同调废铁怪兽。', [ignite('scrap', '各破坏双方场上 1 张卡')]);

  const tgEnd = '被破坏送墓的回合结束时，可检索 1 只不同名科技属怪兽。';
  preset(1315120, '只有对方有怪兽时手牌特召。' + tgEnd, [oppOnly]);
  preset(293542, '4 星以下怪兽特殊召唤时可从手牌特召。' + tgEnd);
  preset(36687247, '攻击时伤害步骤内攻击力 +400。' + tgEnd, [], { directBonus: 400 });
  preset(24943456, '造成贯通伤害。在场上被破坏时抽 1 张。', [{ t: 'pierce' }], { pierce: true, nonTunerArch: 'T.G.' });
  preset(84815190, '每回合 1 次，破坏场上 1 张卡。表侧在场期间可无效并破坏对方 1 次发动。准备阶段可返回额外并复活墓地 1 只 9 星以下怪兽。', [trig('ignite', [destroy]), { t: 'negate', kinds: ['spell', 'trap', 'monster'], destroy: true, quick: true }]);
  preset(42280216, '只有对方有怪兽时手牌特召。在场上被破坏送墓时可检索赤蚁或苏帕伊。', [oppOnly]);
  preset(66818682, '被选为攻击对象时，回复攻击怪兽攻击力一半的 LP。被破坏时可复活墓地的太阳龙。');
  preset(39823987, '被战斗破坏送墓时，破坏战斗对手并造成其攻击力一半的伤害。被破坏的下个准备阶段可复活月影龙。');
  preset(39648965, '场上每有 1 只其他机皇，攻击力 +100。每回合 1 次，让己方其他机皇的攻击造成贯通伤害。', [], { pierce: false });

  // ---------- 用扩展卡池组成的角色卡组 ----------
  const EN = {};
  for (const d of Object.values(C)) if (d.en && !EN[d.en]) EN[d.en] = d.id;
  const R = (en, n) => { const id = EN[en]; if (!id) throw new Error('卡池缺少：' + en); return Array(n).fill(id); };
  const add = (key, deck) => { try { DECKS[key] = deck(); } catch (e) { if (typeof console !== 'undefined') console.warn(e.message); } };
  try { DECKS.kiryu.main = DECKS.kiryu.main.concat(R('Dark Hole', 1), R('Raigeki Break', 2), R('Torrential Tribute', 1)); } catch (e) { /* 卡池缺失时保持原样 */ }
  add('crow', () => ({
    name: '克罗·霍根', ace: EN['Black-Winged Dragon'], skill: 'black_wind',
    main: [].concat(R('Blackwing - Gale the Whirlwind', 3), R('Blackwing - Oroshi the Squall', 2), R('Blackwing - Vata the Emblem of Wandering', 1),
      R('Blackwing - Bora the Spear', 3), R('Blackwing - Kris the Crack of Dawn', 2), R('Blackwing - Shura the Blue Flame', 2), R('Blackwing - Sirocco the Dawn', 1), R('Blackwing - Elphin the Raven', 1),
      R('Blackwing - Fane the Steel Chain', 2), R('Blackwing - Gladius the Midnight Sun', 2), R('Black Whirlwind', 2), R('Mystical Space Typhoon', 1).map(() => 'mst'),
      R('Book of Moon', 1), R('Negate Attack', 1), R('Dimensional Prison', 1), R('Bottomless Trap Hole', 1), R('Mirror Force', 1).map(() => 'mirror_force'), R('Waboku', 1)),
    extra: [].concat(R('Blackwing Armed Wing', 1), R('Blackwing - Nothung the Starlight', 1), R('Blackwing Armor Master', 1), R('Blackwing Tamer - Obsidian Hawk Joe', 1),
      R('Blackwing - Silverwind the Ascendant', 1), R('Black-Winged Dragon', 1)),
  }));
  add('aki', () => ({
    name: '十六夜秋', ace: EN['Black Rose Dragon'], skill: 'rose_bloom',
    main: [].concat(R('Witch of the Black Rose', 2), R('Twilight Rose Knight', 2), R('Red Rose Dragon', 1), R('Lonefire Blossom', 3), R('Botanical Girl', 3),
      R('Evil Thorn', 2), R('Rose Lover', 2), R('White Rose Dragon', 2), R('Rose Paladin', 1), R('Witch of the Black Forest', 1), R('Mystic Tomato', 2),
      R('Seed of Deception', 2), R('Monster Reborn', 1).map(() => 'monster_reborn'), R('Trap Hole', 2), R('Waboku', 1), R('Magic Cylinder', 1)),
    extra: [].concat(R('Splendid Rose', 1), R('Black Rose Dragon', 1), R('Ancient Fairy Dragon', 1), R('Power Tool Dragon', 1), R('Orient Dragon', 1), R('Ruddy Rose Dragon', 1)),
  }));
  add('trudge', () => ({
    name: '牛尾哲', ace: 'goyo', skill: 'security',
    main: [].concat(R('Jutte Fighter', 3), R('Stygian Security', 2), R('Gonogo', 2), R('Giant Rat', 2), R('Sangan', 2), R('Command Knight', 2), R('Marauding Captain', 2),
      R('Vorse Raider', 2), R('Gemini Elf', 1), R('Axe of Despair', 1), R('Scarlet Security', 1), R('Smashing Ground', 1), R('Hinotama', 1), R('Security Orb', 2),
      R('Trap Hole', 2), R('Negate Attack', 1), R('Torrential Tribute', 1)),
    extra: ['goyo'].concat(R('Goyo Chaser', 1), R('Goyo Predator', 1), R('Gaia Knight, the Force of Earth', 1), R('Scrap Dragon', 1), R('Power Tool Dragon', 1)),
  }));
  // ---------- 后期精英对手：主题核心 + 强力泛用卡（五格场地） ----------
  const power8 = () => [].concat(R('Pot of Greed', 3), R('Raigeki', 2), ['monster_reborn', 'mirror_force'], R('Solemn Judgment', 1));
  add('antinomy', () => ({
    name: '安提诺米', ace: EN['T.G. Power Gladiator'], skill: 'delta_accel', lp: 9000, elite: true,
    note: '精英对手 · 科技属高速同调 · LP 9000',
    main: [].concat(R('T.G. Striker', 3), R('T.G. Warwolf', 3), R('T.G. Catapult Dragon', 2), R('T.G. Jet Falcon', 2), R('T.G. Rush Rhino', 2), power8()),
    extra: [EN['T.G. Power Gladiator'], 'catastor', 'goyo', 'nitro_warrior', 'stardust', 'mist_wurm'],
  }));
  add('sherry', () => ({
    name: '雪莉·卢布朗', ace: EN['Baronne de Fleur'], skill: 'fleur_legacy', lp: 9000, elite: true,
    note: '精英对手 · 花骑士同调 · LP 9000',
    main: [].concat(R('Fleur Synchron', 3), R('Gemini Elf', 3), R('Luster Dragon', 3), R('Cyber Dragon', 2), R('Witch of the Black Rose', 1), power8()),
    extra: ['goyo', EN['Splendid Rose'], EN['Black Rose Dragon'], 'stardust', 'thought_ruler', EN['Baronne de Fleur']],
  }));
  add('godwin', () => ({
    name: '雷克斯·哥德温', ace: EN['Sun Dragon Inti'], skill: 'sun_moon', lp: 10000, elite: true,
    note: '精英对手 · 太阳龙 / 月影龙 · LP 10000',
    main: [].concat(R('Supay', 3), R('Fire Ant Ascator', 3), R('Oracle of the Sun', 3), R('Gemini Elf', 3), power8()),
    extra: [EN['Moon Dragon Quilla'], 'goyo', EN['Black Rose Dragon'], EN['Sun Dragon Inti'], 'stardust', 'red_dragon'],
  }));
  add('aporia', () => ({
    name: '阿波利亚', ace: EN['Meklord Army of Wisel'], skill: 'meklord_despair', lp: 12000, elite: true,
    note: '终极对手 · 机皇控制 · LP 12000',
    // 机皇兵均为 4 星，配齐 1～4 星调整才能覆盖 5～9 星同调目标。
    main: [].concat(R('Meklord Army of Wisel', 3), R('Meklord Army of Granel', 3), R('Meklord Army of Skiel', 3),
      ['chain_resonator', 'red_resonator', 'dark_resonator', 'debris_dragon'], power8().slice(1)),
    extra: ['catastor', 'goyo', 'exploder', 'thought_ruler', 'red_dragon', 'mist_wurm'],
  }));
  Object.assign(SKILLS, {
    delta_accel: { name: '三角加速', text: '每局 1 次：从卡组把 1 只「T.G.」调整加入手牌。' },
    fleur_legacy: { name: '花骑士的传承', text: '每局 1 次：从卡组把「花之同步士」加入手牌，回复 500 LP。' },
    sun_moon: { name: '太阳与月的祭坛', text: '每局 1 次：从卡组把「苏帕伊」或「赤蚁 阿斯卡托尔」加入手牌，回复 500 LP。' },
    meklord_despair: { name: '绝望的机皇帝', text: '每局 1 次：从卡组把 1 只「机皇」怪兽加入手牌。' },
  });
  Object.assign(SKILLS, {
    black_wind: { name: '黑旋风之翼', text: '每局 1 次（主要阶段）：从卡组把 1 只「黑羽」怪兽加入手牌，然后可以从手牌特殊召唤 1 只「黑羽」怪兽。' },
    rose_bloom: { name: '黑蔷薇的觉醒', text: '每局 1 次（主要阶段）：从卡组把 1 只植物族怪兽加入手牌，自己回复 500 LP。' },
    security: { name: '治安维持局', text: '每局 1 次（主要阶段）：从卡组把 1 张陷阱卡加入手牌。' },
    fusion_training: { name: '融合特训', text: '每局 1 次，主要阶段展示额外卡组中指定全部素材卡名的 GX 融合怪兽。从卡组将其中 1 只记名素材和「融合」一起加入手牌。邪恶英雄改为加入「暗黑结合」。本回合首次融合召唤所展示的同名怪兽时，其攻击力本回合上升 1000。' },
  });

  const Materials = (typeof module !== 'undefined' && module.exports) ? require('./materials.js') : root.YGOMaterials;
  Materials.configure(C);
  // 只标注从实验/沙盒晋升的卡，保留原始卡池与旧存档使用的 id。
  const wave = typeof module !== 'undefined' && module.exports ? [
    require('./wave-monsters.js'), require('./wave-tuners.js'), require('./wave-synchro.js'), require('./wave-spells.js'),
  ] : [root.WaveMonsters, root.WaveTuners, root.WaveSynchro, root.WaveSpells];
  const pending = Object.values(C).filter((d) => d.impl === 'none' || d.impl === 'partial');
  for (const rules of wave) rules.configure(C);
  for (const d of pending) if (d.impl === 'custom' || d.impl === 'full') d.batch = '2.1';
  const fusion = typeof module !== 'undefined' && module.exports ? require('./theme-fusion.js') : root.ThemeFusion;
  const themes = typeof module !== 'undefined' && module.exports ? [
    require('./theme-blue.js'), require('./theme-dark.js'), require('./theme-red.js'), require('./theme-classics.js'),
    require('./theme-dm.js'), require('./theme-gx.js'), require('./theme-synchro.js'), require('./theme-history.js'),
    fusion, require('./theme-gx-fusion.js'), require('./dragoon.js'), require('./theme-kaiju.js'), require('./theme-ruler.js'),
    require('./theme-ash.js'),
    require('./theme-barrier.js'),
  ] : [root.ThemeBlue, root.ThemeDark, root.ThemeRed, root.ThemeClassics,
    root.ThemeDM, root.ThemeGX, root.ThemeSynchro, root.ThemeHistory, fusion, root.ThemeGXFusion, root.Dragoon, root.ThemeKaiju, root.ThemeRuler, root.ThemeAsh, root.ThemeBarrier];
  const THEME_DECKS = {};
  for (const theme of themes) {
    theme.configure(C);
    Object.assign(THEME_DECKS, theme.decks);
  }
  for (const d of pending) if (!d.batch && (d.impl === 'custom' || d.impl === 'full')) d.batch = '2.2';
  const advanced = typeof module !== 'undefined' && module.exports ? require('./advanced.js') : root.YGOAdvanced;
  advanced.configure(C);
  function installWave(Duel) {
    for (const rules of wave.concat(themes)) rules.install(Duel);
    advanced.install(Duel);
  }
  const CLASSIC_DECKS = Object.fromEntries(Object.entries(DECKS).map(([k, deck]) =>
    [k, { ...deck, main: deck.main.slice(), extra: deck.extra.slice() }]));
  const updatedDecks = typeof module !== 'undefined' && module.exports ? require('./wave-decks.js') : root.WaveDecks;
  updatedDecks.configure(C, DECKS);
  // 生涯、每日挑战和剧情的十位角色保持原有顺序，自由选卡的入口另加主题预设。
  const PLAY_DECKS = { ...DECKS, ...THEME_DECKS };
  const ratings = typeof module !== 'undefined' && module.exports
    ? (process.env.YGO_SKIP_RATINGS === '1' ? {} : require('./deck-ratings.js')) : root.DeckRatings;
  for (const [key, stats] of Object.entries(ratings)) {
    if (Object.hasOwn(PLAY_DECKS, key)) PLAY_DECKS[key].difficulty = stats.score;
  }
  // 推荐构筑作为只读模板提供给玩家，不写入自组存档，也不加入随机对手。
  const PLAYER_DECKS = { ...PLAY_DECKS, [updatedDecks.recommended.id]: updatedDecks.recommended };
  const isExtra = (c) => c?.mtype === 'synchro' || c?.mtype === 'fusion' || c?.mtype === 'xyz';
  const api = { CARDS: C, isExtra, fitsFusion: fusion.fitsFusion, DECKS, CLASSIC_DECKS, THEME_DECKS, PLAY_DECKS, PLAYER_DECKS, SKILLS, Materials, installWave };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.YGOCards = api;
})(this);
