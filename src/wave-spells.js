(function (root) {
  'use strict';
  // 复用原有魔陷入场、连锁、无效和离场流程。每条规则分开发动条件、代价、对象和结算。
  const rules = new Map();
  const register = (pid, text, spec) => rules.set('p' + pid, { text, ...spec });
  const monster = (x) => x.def.kind === 'monster';
  const normal = (x) => x.def.mtype === 'normal';
  const sync = (x) => x.def.mtype === 'synchro';
  const extraCard = (x) => sync(x) || x.def.mtype === 'fusion' || x.def.mtype === 'xyz';
  const specialSummon = (how) => ['synchro', 'fusion', 'special', 'xyz', 'ritual'].includes(how);
  const canSummon = (x) => monster(x) && !x.def.cannotSpecial;
  const attr = (a) => (x) => monster(x) && x.def.attr === a;
  const race = (r) => (x) => monster(x) && x.def.race === r;
  const family = (name) => (x) => x.def.arch === name;
  const bw = (x) => monster(x) && ['Blackwing', 'Assault Blackwing'].includes(x.def.arch);
  const psy = race('念动力'), dragon = race('龙'), dark = attr('暗'), light = attr('光');
  const context = (d, p, c, event) => {
    const q = d.opp(p), me = d.P(p), op = d.P(q);
    const mine = d.allMonsters(p), enemy = d.allMonsters(q);
    const up = mine.filter((x) => x.faceUp), foe = enemy.filter((x) => x.faceUp);
    const front = [...up, ...foe], theirs = [...enemy, ...op.st.filter(Boolean)];
    const back = me.st.filter((x) => x && x !== c), field = [...theirs, ...mine, ...back];
    return { d, p, q, c, me, op, mine, enemy, up, foe, front, theirs, back, field, event,
      hand: me.hand.filter((x) => x !== c), space: d.freeZone(p) >= 0 };
  };
  async function choose(s, cards, n, label, kind, player = s.p, optional = false) {
    if (cards.length < n || n < 1) return [];
    const options = cards.map((x) => {
      const z = s.d.zoneOf(x), hidden = z && z.p !== player && !x.faceUp;
      const place = z ? (z.p === player ? '己方' : '对方') + (z.area === 'st' ? '后场' : '怪兽') + (z.i + 1) + ' · ' : '';
      return { label: place + (hidden ? '里侧卡' : x.def.name), value: x.uid, card: hidden ? undefined : x };
    });
    const selected = await s.d.choose(player, { prompt: s.c.def.name + ' · ' + label, options, kind, min: optional ? 0 : n, max: n, optional });
    const out = cards.filter((x) => selected.includes(x.uid));
    return out.length === n ? out : [];
  }
  const pick = async (s, list, label, kind = 'search', optional = false) =>
    (await choose(s, list, 1, label, kind, s.p, optional))[0];
  function send(s, x, to) {
    const { d } = s, owner = d.P(x.owner), z = d.zoneOf(x);
    if (z) {
      if (to === 'gy') { d.toGY(x, '送去墓地'); return owner.gy.includes(x); }
      d.P(z.p)[z.area][z.i] = null;
      d.resetCard(x);
    } else if (![owner.gy, owner.hand, owner.deck, owner.banished].some((area) => d.removeFrom(area, x))) return false;
    if ((to === 'deck' || to === 'hand') && extraCard(x)) { x.faceUp = true; owner.extra.push(x); }
    else owner[to].push(x);
    return true;
  }
  function move(s, cards, to) {
    const ok = cards.every((x) => send(s, x, to));
    if (to === 'deck') for (const p of new Set(cards.map((x) => x.owner))) s.d.shuffle(s.d.P(p).deck);
    return ok;
  }
  function draw(s, n, p = s.p) {
    if (n > 0 && !s.d.over() && s.d.draw(p, n)) s.d.log('🃏 ' + s.c.def.name + '：' + s.d.P(p).name + ' 抽 ' + n + ' 张卡');
  }
  const damage = (s, n) => s.d.hurt(s.q, n, s.c.def.name);
  async function destroy(s, list) {
    const { d, c, p } = s, cards = list.filter((x) => x && d.zoneOf(x));
    if (!cards.length || await d.destroyNegated(p, c.def.name, c, cards.filter((x) => d.controllerOf(x) !== p).length)) return 0;
    let total = 0;
    for (const x of cards) {
      if (d.over() || !d.zoneOf(x)) continue;
      await d.kill(x, '被「' + c.def.name + '」破坏');
      if (!d.zoneOf(x)) total++;
    }
    return total;
  }
  async function summon(s, list, pos = 'atk') {
    const { d, p, me } = s;
    if (d.freeZone(p) < 0 || d.over()) return;
    const legal = list.filter(canSummon);
    const x = legal.length === 1 ? legal[0] : await pick(s, legal, '选择特殊召唤的怪兽', 'revive');
    if (!x) return;
    const from = [me.hand, me.gy, me.deck].find((zone) => zone.includes(x));
    if (!from || !d.removeFrom(from, x)) return;
    if (from === me.deck) d.shuffle(from);
    d.place(p, x, pos, 'special');
    d.log('✨ ' + (pos === 'set' ? '里侧守备怪兽' : x.def.name) + ' 特殊召唤');
    await d.summonFx(x, 'special');
    return x;
  }
  async function search(s, list, to = 'hand', optional = false) {
    const x = await pick(s, list, to === 'gy' ? '选择送墓的卡' : '选择加入手牌的卡', 'search', optional);
    if (!x) return;
    const shuffle = s.me.deck.includes(x);
    if (!send(s, x, to)) return;
    if (shuffle) s.d.shuffle(s.me.deck);
    s.d.log('🔍 ' + s.c.def.name + '：' + x.def.name + (to === 'gy' ? ' 送去墓地' : ' 加入手牌'));
    return x;
  }
  const target = (list, n = 1, kind = 'removal') => ({
    list: s => list(s).filter(x => s.d.canTargetEffect(x, s.p)), n, kind,
  });
  const cost = (list, to, n = 1) => ({ list, to, n });
  const returnToDeck = (list, n, amount, extra = {}) => ({
    target: target(list, n, 'discard'), type: 'draw',
    ok: (s) => s.me.deck.length + Math.min(n, list(s).filter((x) => !extraCard(x)).length) >= amount,
    run(s, selected) { if (move(s, selected, 'deck')) draw(s, amount); }, ...extra,
  });
  const burn = (amount, ok = () => true) => ({
    type: 'burn', ok: (s) => ok(s) && amount(s) > 0, run: (s) => damage(s, amount(s)),
  });
  const pot = (n, spec) => ({
    ...spec, type: 'draw', ok: (s) => s.me.deck.length >= n && (!spec.ok || spec.ok(s)), run: (s) => draw(s, n),
  });
  const removal = (list, extra = {}) => ({
    type: 'destroy', target: target(list), run: (s, selected) => destroy(s, selected), ...extra,
  });
  const discardHand = (s, pl) => move(s, pl.hand.slice(), 'gy');
  const fromBoth = (s) => [...s.hand, ...s.up];
  const onceKey = (s) => 'wave:' + s.p + ':' + s.c.id;

  // 累计伤害只在结算时读取数量。没有伤害来源时不开放发动窗口。
  register(20264508, '对方每有 1 只场上怪兽，给予对方 400 伤害。', burn((s) => s.enemy.length * 400));
  register(33767325, '对方 LP 超过 3000 时才能发动，给予对方 1000 伤害。', burn(() => 1000, (s) => s.op.lp > 3000));
  register(51394546, '对方墓地每有 1 张卡，给予对方 100 伤害。', burn((s) => s.op.gy.length * 100));
  register(8628798, '对方每有 1 张除外卡，给予对方 300 伤害。', burn((s) => s.op.banished.length * 300));
  register(24068492, '对方场上每有 1 只怪兽，给予对方 500 伤害。', burn((s) => s.enemy.length * 500));
  register(27053506, '对方手牌和场上每有 1 张卡，给予对方 200 伤害。', burn((s) => (s.op.hand.length + s.theirs.length) * 200));
  register(32723153, '自己没有手牌时，给予对方自己墓地魔法卡数 × 200 伤害。',
    burn((s) => s.me.gy.filter((x) => x.def.kind === 'spell').length * 200, (s) => !s.hand.length));
  register(70865988, '把自己全部手牌送墓，每送墓 1 张给予对方 200 伤害。', {
    type: 'burn', ok: (s) => s.hand.length > 0, run(s) { discardHand(s, s.me); return damage(s, s.hand.length * 200); },
  });
  register(93260132, '破坏对方表侧魔法卡，每破坏 1 张给予对方 500 伤害。', {
    type: 'destroyAll', ok: (s) => visibleSpells(s).length > 0,
    async run(s) { await damage(s, await destroy(s, visibleSpells(s)) * 500); },
  });
  function visibleSpells(s) { return s.op.st.filter((x) => x?.faceUp && x.def.kind === 'spell'); }
  register(69196160, '破坏自己的全部怪兽，每破坏 1 只给予对方 300 伤害。', {
    type: 'burn', ok: (s) => s.mine.length > 0, async run(s) { await damage(s, await destroy(s, s.mine) * 300); },
  });

  // 抽卡与资源循环。cost 先支付，target 在进入连锁前固定，run 在连锁结算时执行。
  register(39701395, '丢弃 1 只攻击力不超过 1000 的龙族调整，抽 2 张。', pot(2, {
    cost: cost((s) => s.hand.filter((x) => dragon(x) && x.def.tuner && x.def.atk <= 1000), 'gy'),
  }));
  register(11830996, '自己 LP 至少 9000 时，支付 2000 LP，抽 2 张。', pot(2, { lp: 2000, ok: (s) => s.me.lp >= 9000 }));
  register(74029853, '自己场上有表侧「竹光」装备魔法时，抽 2 张。', pot(2, {
    ok: (s) => s.back.some((x) => x.faceUp && x.def.sub === 'Equip' && family('Bamboo Sword')(x)),
  }));
  register(21831848, '除外自己墓地 3 只「我我我」怪兽，抽 2 张。', pot(2, {
    cost: cost((s) => s.me.gy.filter((x) => monster(x) && family('Gagaga')(x)), 'banished', 3),
  }));
  register(73680966, '自己墓地有 7 只以上暗属性怪兽时，除外其中 5 只，抽 3 张。', pot(3, {
    ok: (s) => s.me.gy.filter(dark).length >= 7, cost: cost((s) => s.me.gy.filter(dark), 'banished', 5),
  }));
  register(97439308, '自己的卡被除外 4 张以上且墓地为空时，抽 2 张。', pot(2, {
    ok: (s) => s.me.banished.length >= 4 && !s.me.gy.length,
  }));
  register(45725480, '同名每回合 1 次。除外自己手牌或场上表侧的 1 只 7 星怪兽，抽 2 张。', pot(2, {
    once: true, cost: cost((s) => fromBoth(s).filter((x) => monster(x) && s.d.level(x) === 7), 'banished'),
  }));
  register(73244186, '同名每回合 1 次。除外自己场上 1 只表侧鱼族、海龙族或水族怪兽，抽 2 张。', pot(2, {
    once: true, cost: cost((s) => s.up.filter((x) => ['鱼', '海龙', '水'].includes(x.def.race)), 'banished'),
  }));
  register(78543464, '同名每回合 1 次。把手牌或场上表侧的 1 只 9 星怪兽送墓，抽 2 张。', pot(2, {
    once: true, cost: cost((s) => fromBoth(s).filter((x) => monster(x) && s.d.level(x) === 9), 'gy'),
  }));
  register(73866096, '同名每回合 1 次。把手牌或场上表侧的 1 只「怒怒怒」怪兽送墓，抽 2 张。', pot(2, {
    once: true, cost: cost((s) => fromBoth(s).filter((x) => monster(x) && family('Dododo')(x)), 'gy'),
  }));
  register(53519297, '除外自己场上 2 只表侧「黑羽」调整，抽 2 张。', pot(2, {
    cost: cost((s) => s.up.filter((x) => bw(x) && x.def.tuner), 'banished', 2),
  }));
  register(55673611, '自己 LP 较低时，除外自己墓地 2 只念动力族怪兽，抽 2 张。', pot(2, {
    ok: (s) => s.me.lp < s.op.lp, cost: cost((s) => s.me.gy.filter(psy), 'banished', 2),
  }));
  register(18756904, '把自己场上 1 只表侧非效果怪兽送墓，抽 2 张。', pot(2, {
    cost: cost((s) => s.up.filter((x) => normal(x) || ['p97204936', 'p45815891', 'p16527176'].includes(x.id)), 'gy'),
  }));
  register(53442500, '自己 LP 不足 100 时抽 2 张，若不足 10，再抽 2 张。', {
    type: 'draw', ok: (s) => s.me.lp < 100 && s.me.deck.length >= (s.me.lp < 10 ? 4 : 2),
    run(s) { draw(s, 2); if (s.me.lp < 10) draw(s, 2); },
  });
  register(67169062, '选择自己墓地 5 只怪兽洗回卡组，同调怪兽回额外卡组。之后抽 2 张。',
    returnToDeck((s) => s.me.gy.filter(monster), 5, 2));
  register(82633308, '选择自己墓地 3 只念动力族怪兽洗回卡组，抽 2 张。',
    returnToDeck((s) => s.me.gy.filter(psy), 3, 2));
  register(3868277, '选择自己墓地 3 只「T.G.」怪兽洗回卡组，抽 2 张。',
    returnToDeck((s) => s.me.gy.filter((x) => monster(x) && family('T.G.')(x)), 3, 2));
  register(17183908, '同名每回合 1 次。选择自己墓地 3 只「龙星」怪兽洗回卡组，抽 2 张。',
    returnToDeck((s) => s.me.gy.filter((x) => monster(x) && family('Yang Zing')(x)), 3, 2, { once: true }));
  const gladiator = (x) => family('Gladiator Beast')(x) || x.def.name.includes('剑斗兽');
  register(24285858, '选择自己墓地 3 张「剑斗兽」卡洗回卡组，抽 1 张。', returnToDeck((s) => s.me.gy.filter(gladiator), 3, 1));
  register(98891840, '从手牌把 2 张「剑斗兽」卡洗回卡组，再抽 3 张。', returnToDeck((s) => s.hand.filter(gladiator), 2, 3));
  register(22123627, '从手牌把 2 只水属性怪兽洗回卡组，再抽 3 张。', returnToDeck((s) => s.hand.filter(attr('水')), 2, 3));
  for (const [id, name, check] of [[1475311, '暗属性怪兽', dark], [40465719, '通常怪兽', normal]]) {
    register(id, '抽 2 张，然后从手牌除外 1 只' + name + '。手牌没有时，手牌全部送墓。', {
      type: 'draw', ok: (s) => s.me.deck.length >= 2,
      async run(s) {
        draw(s, 2);
        const x = await pick(s, s.me.hand.filter(check), '选择除外的' + name, 'discard');
        if (x) send(s, x, 'banished'); else discardHand(s, s.me);
      },
    });
  }
  for (const [id, name, check, n, amount] of [[24707869, '念动力族', psy, 2, 1], [68663748, '「命运女郎」', family('Fortune Lady'), 1, 2]]) {
    register(id, '让自己被除外的 ' + n + ' 只' + name + '怪兽回到墓地，抽 ' + amount + ' 张。', {
      type: 'draw', target: target((s) => s.me.banished.filter((x) => monster(x) && check(x)), n, 'discard'),
      ok: (s) => s.me.deck.length >= amount, run(s, selected) { if (move(s, selected, 'gy')) draw(s, amount); },
    });
  }
  register(52417194, '对方手牌至少 8 张时，把对方全部手牌洗回卡组，对方抽 2 张。', {
    ok: (s) => s.op.hand.length >= 8, run(s) { move(s, s.op.hand.slice(), 'deck'); draw(s, 2, s.q); },
  });
  register(31328739, '解放自己 1 只念动力族怪兽。对方全部手牌洗回卡组，再抽 3 张。', {
    cost: cost((s) => s.mine.filter(psy), 'tribute'), ok: (s) => s.op.hand.length > 0,
    run(s) { move(s, s.op.hand.slice(), 'deck'); draw(s, 3, s.q); },
  });
  register(16435215, '双方各确认对方手牌，并从中选 1 张丢弃。之后双方各抽 1 张。', {
    ok: (s) => s.hand.length && s.op.hand.length && s.me.deck.length && s.op.deck.length,
    async run(s) {
      const a = await pick(s, s.op.hand, '选择对方要丢弃的手牌');
      const [b] = await choose(s, s.hand, 1, '选择对方要丢弃的手牌', 'search', s.q);
      if (a) send(s, a, 'gy');
      if (b) send(s, b, 'gy');
      draw(s, 1); draw(s, 1, s.q);
    },
  });
  register(16255442, '丢弃全部手牌，再从自己墓地回收与丢弃数量相同的光属性怪兽。', {
    type: 'salvage', ok: (s) => s.hand.length && s.me.gy.filter(light).length >= s.hand.length,
    async run(s) {
      discardHand(s, s.me);
      const list = await choose(s, s.me.gy.filter(light), s.hand.length, '选择回收的光属性怪兽', 'discard');
      move(s, list, 'hand');
    },
  });

  // 卡组检索与特殊召唤。选择同名对象时始终通过实体 uid 调动一张。
  register(81439173, '从自己卡组选择 1 只怪兽送墓。', {
    type: 'mill', ok: (s) => s.me.deck.some(monster), run: (s) => search(s, s.me.deck.filter(monster), 'gy'),
  });
  register(35726888, '同名每回合 1 次。从自己卡组把 1 张魔法或陷阱送墓。', {
    type: 'mill', once: true, ok: (s) => s.me.deck.some((x) => !monster(x)),
    run: (s) => search(s, s.me.deck.filter((x) => !monster(x)), 'gy'),
  });
  register(20781762, '从自己卡组把 1 只岩石族怪兽送墓，给予对方 500 伤害。', {
    type: 'mill', ok: (s) => s.me.deck.some(race('岩石')),
    async run(s) { if (await search(s, s.me.deck.filter(race('岩石')), 'gy')) await damage(s, 500); },
  });
  const duplicate = (s) => s.up.filter((x) => s.me.deck.some((y) => y.id === x.id));
  register(7076131, '选择己方 1 只表侧怪兽，从卡组把它的 1 张同名卡送墓。', {
    type: 'mill', target: target(duplicate, 1, 'equip'),
    run: (s, [x]) => search(s, s.me.deck.filter((y) => y.id === x.id), 'gy'),
  });
  register(34460239, '破坏己方 1 只表侧怪兽。成功时从卡组把它的 1 张同名卡加入手牌。', {
    type: 'search', target: target(duplicate, 1, 'discard'),
    async run(s, [x]) { if (await destroy(s, [x])) await search(s, s.me.deck.filter((y) => y.id === x.id)); },
  });
  const normalCopies = (s) => s.me.deck.filter((x) => normal(x) && x.def.level <= 4 && s.me.deck.some((y) => x !== y && x.id === y.id));
  register(1033312, '同名每回合 1 次。从卡组送墓 1 只 4 星以下通常怪兽，再从卡组把它的同名卡加入手牌。', {
    type: 'search', once: true, ok: (s) => normalCopies(s).length,
    async run(s) {
      const x = await search(s, normalCopies(s), 'gy');
      if (x) await search(s, s.me.deck.filter((y) => y.id === x.id));
    },
  });
  const lightsworn = (x) => monster(x) && family('Lightsworn')(x) && x.def.level <= 4;
  register(94886282, '把卡组顶 3 张卡送墓作为代价，从卡组把 1 只 4 星以下「光道」怪兽加入手牌。', {
    type: 'search', mill: 3, ok: (s) => s.me.deck.length >= 4 && s.me.deck.some(lightsworn),
    run: (s) => search(s, s.me.deck.filter(lightsworn)),
  });
  register(78811937, '除外自己墓地 2 只暗属性怪兽，从卡组把 1 只 4 星暗属性怪兽加入手牌。', {
    type: 'search', cost: cost((s) => s.me.gy.filter(dark), 'banished', 2),
    ok: (s) => s.me.deck.some(darkFour), run: (s) => search(s, s.me.deck.filter(darkFour)),
  });
  function darkFour(x) { return dark(x) && x.def.level === 4; }
  const four = (x) => monster(x) && x.def.level === 4;
  register(15576074, '选择自己墓地 2 只「共鸣者」。从卡组把 1 只 4 星怪兽加入手牌，再将对象洗回卡组。', {
    type: 'search', target: target((s) => s.me.gy.filter((x) => monster(x) && family('Resonator')(x)), 2, 'discard'),
    ok: (s) => s.me.deck.some(four),
    async run(s, selected) { if (await search(s, s.me.deck.filter(four))) move(s, selected, 'deck'); },
  });
  register(94681654, '把自己场上 1 只表侧「黑羽」怪兽洗回卡组作为代价，从卡组把 1 只「黑羽」怪兽加入手牌。', {
    type: 'search', cost: cost((s) => s.up.filter(bw), 'deck'),
    ok: (s) => s.me.deck.some(bw), run: (s) => search(s, s.me.deck.filter(bw)),
  });
  register(96127902, '同名每回合 1 次。除外对方墓地 1 张卡。之后可以从自己卡组检索 1 张同名卡。', {
    type: 'banish', once: true, target: target((s) => s.op.gy, 1, 'search'),
    async run(s, [x]) {
      if (send(s, x, 'banished')) await search(s, s.me.deck.filter((y) => y.id === x.id), 'hand', true);
    },
  });
  const dragonPeers = (s, x) => s.me.deck.filter((y) => dragon(y) && y.def.level === x.def.level);
  register(90887783, '展示手牌 1 只龙族怪兽，从卡组检索 1 只同等级龙族怪兽，再将展示的怪兽洗回卡组。', {
    type: 'search', target: target((s) => s.hand.filter((x) => dragon(x) && dragonPeers(s, x).length), 1, 'discard'),
    async run(s, [x]) {
      s.d.log(s.c.def.name + ' 展示「' + x.def.name + '」');
      if (await search(s, dragonPeers(s, x))) move(s, [x], 'deck');
    },
  });
  const battery = (x) => canSummon(x) && family('Batteryman')(x);
  register(61181383, '支付 500 LP，从自己墓地特殊召唤 1 只「电池人」怪兽。', {
    type: 'revive', lp: 500, ok: (s) => s.space, target: target((s) => s.me.gy.filter(battery), 1, 'revive'),
    run: (s, list) => summon(s, list),
  });
  const dragonEight = (x) => dragon(x) && x.def.level === 8 && canSummon(x);
  register(72549351, '解放自己场上 2 只龙族怪兽，从卡组特殊召唤 1 只 8 星龙族怪兽。', {
    type: 'deckSS', cost: cost((s) => s.mine.filter(dragon), 'tribute', 2),
    ok: (s) => s.me.deck.some(dragonEight), run: (s) => summon(s, s.me.deck.filter(dragonEight)),
  });
  const hero = (x) => canSummon(x) && family('Elemental HERO')(x) && x.def.level <= 4;
  register(8949584, '自己没有表侧怪兽时，支付一半 LP，从卡组特殊召唤 1 只 4 星以下「元素英雄」。', {
    type: 'deckSS', halfLP: true, ok: (s) => !s.up.length && s.space && s.me.deck.some(hero),
    run: (s) => summon(s, s.me.deck.filter(hero)),
  });
  register(50243722, '支付 2000 LP，把自己墓地 1 只怪兽以里侧守备表示特殊召唤。', {
    type: 'revive', lp: 2000, ok: (s) => s.space, target: target((s) => s.me.gy.filter(canSummon), 1, 'revive'),
    run: (s, selected) => summon(s, selected, 'set'),
  });
  const morph = (x) => canSummon(x) && family('Morphtronic')(x) && x.def.level <= 4;
  register(37745919, '从自己墓地特殊召唤 1 只 4 星以下「变形斗士」，本回合结束时破坏该怪兽。', {
    type: 'revive', ok: (s) => s.space, target: target((s) => s.me.gy.filter(morph), 1, 'revive'),
    async run(s, selected) {
      const x = await summon(s, selected);
      if (x && s.d.zoneOf(x)) x.waveExpiry = s.d.turn;
    },
  });
  const matchesLevel = (s, x) => s.hand.filter((y) => canSummon(y) && y.def.level === s.d.level(x));
  register(5728014, '选择对方 1 只表侧怪兽，从手牌特殊召唤 1 只同等级怪兽。', {
    type: 'handSS', ok: (s) => s.space, target: target((s) => s.foe.filter((x) => matchesLevel(s, x).length)),
    run: (s, [x]) => summon(s, matchesLevel(s, x)),
  });
  const lower = (s, lv) => s.me.gy.filter((x) => x.def.tuner && x.def.level * 2 <= lv);
  register(38680149, '解放 1 只 2 星以上怪兽，从自己墓地回收 1 只等级不超过其一半的调整。', {
    type: 'salvage', cost: cost((s) => s.mine.filter((x) => s.d.level(x) >= 2 && lower(s, s.d.level(x)).length), 'tribute'),
    run: (s, _, level) => search(s, lower(s, level)),
  });
  const insect = (s, lv) => s.me.deck.filter((x) => race('昆虫')(x) && x.def.level === lv + 1 && canSummon(x));
  register(96965364, '解放自己 1 只怪兽，从卡组特殊召唤 1 只等级比它高 1 星的昆虫族怪兽。', {
    type: 'deckSS', cost: cost((s) => s.mine.filter((x) => insect(s, s.d.level(x)).length), 'tribute'),
    run: (s, _, level) => summon(s, insect(s, level)),
  });
  const lesserNormal = (x) => normal(x) && x.def.level <= 4 && canSummon(x);
  register(68396778, '将场上 1 只表侧特殊召唤的怪兽送墓，从手牌特殊召唤 1 只 4 星以下通常怪兽。', {
    type: 'handSS', ok: (s) => s.hand.some(lesserNormal),
    target: target((s) => s.front.filter((x) => specialSummon(x.summonKind) && (s.space || s.mine.includes(x)))),
    async run(s, [x]) { if (send(s, x, 'gy')) await summon(s, s.hand.filter(lesserNormal)); },
  });

  // 场上干扰
  register(18591904, '丢弃 5 张其他手牌，破坏全场的卡。', {
    type: 'destroyAll', all: true, cost: cost((s) => s.hand, 'gy', 5), ok: (s) => s.field.length,
    run: (s) => destroy(s, s.field),
  });
  register(5479217, '自己场上有攻击力至少 2500 的表侧恐龙族怪兽时，破坏全场的卡。', {
    type: 'destroyAll', all: true, ok: (s) => s.up.some((x) => race('恐龙')(x) && s.d.atk(x) >= 2500),
    run: (s) => destroy(s, s.field),
  });
  register(35537860, '自己场上有表侧同调怪兽时，破坏对方 1 只怪兽。', removal((s) => s.enemy, {
    ok: (s) => s.up.some(sync),
  }));
  register(47264717, '场上有表侧「星尘」怪兽时，破坏场上 1 张卡。', removal((s) => s.field, {
    ok: (s) => s.front.some(family('Stardust')),
  }));
  register(80584548, '解放自己 1 只怪兽，破坏对方场上 1 张卡。', removal((s) => s.theirs, {
    cost: cost((s) => s.mine, 'tribute'),
  }));
  register(83102080, '把自己场上另 1 张魔法或陷阱送墓，破坏场上 1 张卡。', removal((s) => s.field, {
    cost: cost((s) => s.back, 'gy'),
  }));
  register(96875080, '把自己场上 1 只「外星」怪兽送墓，破坏场上 1 张魔法或陷阱。', removal((s) => s.field.filter((x) => !monster(x)), {
    cost: cost((s) => s.mine.filter(family('Alien')), 'gy'),
  }));
  for (const [id, name] of [[58873391, '鱼'], [84125619, '战士']]) {
    register(id, '解放己方 1 只' + name + '族怪兽，破坏场上 1 张卡。成功时抽 1 张。', removal((s) => s.field, {
      cost: cost((s) => s.mine.filter(race(name)), 'tribute'), ok: (s) => s.me.deck.length,
      async run(s, selected) { if (await destroy(s, selected)) draw(s, 1); },
    }));
  }
  register(44424095, '将手牌 1 只「变形斗士」怪兽洗回卡组，破坏场上 1 张卡。成功时抽 1 张。', removal((s) => s.field, {
    cost: cost((s) => s.hand.filter((x) => monster(x) && family('Morphtronic')(x)), 'deck'),
    async run(s, selected) { if (await destroy(s, selected)) draw(s, 1); },
  }));
  const collateral = (s, x) => s.front.filter((y) => y.id !== x.id && y.def.attr === x.def.attr);
  register(2994495, '选择场上 1 只表侧怪兽，破坏另 1 只同属性且不同名的表侧怪兽。', {
    type: 'destroy', target: target((s) => s.front.filter((x) => collateral(s, x).length), 1, 'equip'),
    async run(s, [x]) { await destroy(s, [await pick(s, collateral(s, x), '选择要破坏的怪兽', 'removal')]); },
  });
  register(28596933, '让己方场上 1 只表侧 5 星以上龙族怪兽回手，再破坏场上全部魔法和陷阱。', {
    type: 'destroyAll', all: true, target: target((s) => s.up.filter((x) => dragon(x) && s.d.level(x) >= 5), 1, 'discard'),
    ok: (s) => s.field.some((x) => !monster(x)),
    async run(s, [x]) { if (send(s, x, 'hand')) await destroy(s, s.field.filter((y) => !monster(y))); },
  });
  register(51091138, '破坏与这张盖放的陷阱位于同一列的 1 张卡。双方区域在本作中按画面列号对应。', removal((s) => {
    const col = s.me.st.indexOf(s.c);
    return col < 0 ? [] : [s.op.monsters[col], s.op.st[col], s.me.monsters[col]].filter(Boolean);
  }));
  register(48642904, '对方下个回合不能手动改变怪兽表示形式或反转召唤。', {
    run(s) { s.op.wavePositionLock = s.d.turn + 1; },
  });
  register(72767833, '将 1 张其他手牌送墓，改变对方全部怪兽的表示形式。里侧守备怪兽翻为表侧攻击表示。', {
    type: 'flipPos', cost: cost((s) => s.hand, 'gy'), ok: (s) => s.enemy.length,
    async run(s) {
      for (const x of s.enemy) {
        if (!s.d.zoneOf(x)) continue;
        const flip = !x.faceUp;
        x.pos = x.pos === 'atk' ? 'def' : 'atk'; x.faceUp = true;
        if (flip) await s.d.gTrig(x, 'flip');
        else if (x.pos === 'def') await s.d.gTrig(x, 'toDefense');
      }
    },
  });

  // 只响应引擎开放的宣言与连锁窗口。对象、攻击方、指向的连锁环节均取自本次事件。
  const attack = (test, run, type = 'destroyAll') => ({
    when: 'attack', type, ok: (s) => s.event?.event === 'attack' && test(s, s.event), run,
  });
  const attackMonsters = (s) => s.foe.filter((x) => x.pos === 'atk');
  register(48017809, '须预先盖放。对方攻击自己的表侧怪兽时，给予对方 1000 伤害。',
    attack((s, e) => e.target?.faceUp, (s) => damage(s, 1000), 'burn'));
  register(24545464, '自己的表侧同调怪兽成为攻击对象时，使攻击无效并破坏对方 1 只怪兽。',
    attack((s, e) => e.target?.faceUp && sync(e.target), async (s) => {
      s.event.res.negated = true;
      await destroy(s, [await pick(s, s.enemy, '选择要破坏的对方怪兽', 'removal')]);
    }));
  register(97705809, '对方攻击宣言时，若己方怪兽全是表侧机械族「机人」，抽 2 张。',
    attack((s) => s.mine.length && s.me.deck.length >= 2 && s.mine.every((x) =>
      x.faceUp && race('机械')(x) && x.def.name.includes('机人')), (s) => draw(s, 2), 'draw'));
  register(2779999, '己方表侧植物族怪兽成为攻击对象时，破坏对方全部攻击表示怪兽。',
    attack((s, e) => e.target?.faceUp && race('植物')(e.target), (s) => destroy(s, attackMonsters(s))));
  register(21481146, '对方攻击宣言时，若对方有至少 3 只攻击表示怪兽，破坏其全部攻击表示怪兽。',
    attack((s) => attackMonsters(s).length >= 3, (s) => destroy(s, attackMonsters(s))));
  register(89041555, '对方上级召唤的怪兽攻击时，破坏对方全部攻击表示怪兽，给予对方 1000 伤害。',
    attack((s, e) => e.attacker?.tributeSummoned, async (s) => {
      if (await destroy(s, attackMonsters(s))) await damage(s, 1000);
    }));
  register(37507488, '对方攻击宣言时，让自己 1 只怪兽回手，再从手牌特殊召唤 1 只 4 星怪兽。', {
    ...attack(() => true, async (s, [x]) => {
      if (send(s, x, 'hand')) await summon(s, s.me.hand.filter(four));
    }, 'handSS'),
    target: target((s) => s.mine.filter((x) => [x, ...s.hand].some((m) => four(m) && canSummon(m) && m.owner === s.p)), 1, 'discard'),
  });
  const response = (test, run, extra = {}) => ({
    when: 'chain', type: 'negateLink', ok: (s) => s.event?.event === 'chain' && s.event.link.p === s.q && test(s, s.event.link),
    run: (s, selected) => run(s, s.event.link, selected), ...extra,
  });
  function negate(s, link, destroyCard = true) {
    link.negated = true; link.negDestroy = !!destroyCard;
    s.d.log(s.c.def.name + '：无效「' + link.name + '」');
  }
  register(49010598, '对方发动怪兽效果时，丢弃 1 张手牌，使发动无效并破坏。',
    response((s, link) => link.kind === 'monster', (s, link) => negate(s, link), { cost: cost((s) => s.hand, 'gy') }));
  register(19252988, '战斗阶段对方发动陷阱时，使发动无效并破坏。',
    response((s, link) => link.kind === 'trap' && s.d.phase === 'battle', (s, link) => negate(s, link)));
  register(77538567, '对方发动魔法或陷阱时，使发动无效并破坏，对方抽 1 张。',
    response((s, link) => ['spell', 'trap'].includes(link.kind), (s, link) => {
      negate(s, link); draw(s, 1, s.q);
    }));
  register(71098407, '对方场上表侧攻击表示的怪兽发动效果时，使该效果无效，并把怪兽变为守备表示。',
    response((s, link) => link.kind === 'monster' && attackMonsters(s).includes(link.card), async (s, link) => {
      negate(s, link, false);
      if (s.foe.includes(link.card)) { link.card.pos = 'def'; await s.d.gTrig(link.card, 'toDefense'); }
    }));
  register(31548215, '对方从手牌、墓地或除外区发动怪兽效果时，使该效果无效，给予对方 2000 伤害。',
    response((s, link) => link.kind === 'monster' && link.card && !s.d.zoneOf(link.card) &&
      [s.op.hand, s.op.gy, s.op.banished].some((z) => z.includes(link.card)), async (s, link) => {
      negate(s, link, false); await damage(s, 2000);
    }));
  const darkMachine = (x) => canSummon(x) && dark(x) && race('机械')(x) && x.def.level === 6;
  register(72563071, '对方发动陷阱时，丢弃手牌 1 张魔法或陷阱，从卡组特殊召唤 1 只 6 星暗属性机械族怪兽。',
    response((s, link) => link.kind === 'trap' && s.space && s.me.deck.some(darkMachine),
      (s) => summon(s, s.me.deck.filter(darkMachine)), { type: 'deckSS', cost: cost((s) => s.hand.filter((x) => !monster(x)), 'gy') }));
  register(46253216, '对方发动魔法、陷阱或怪兽效果时，破坏场上该卡以外的 1 张卡。',
    response((s, link) => ['monster', 'spell', 'trap'].includes(link.kind), (s, link, selected) => destroy(s, selected), {
      type: 'destroy', target: target((s) => s.field.filter((x) => x !== s.event?.link?.card)),
    }));

  // 召唤、被破坏时点的盖放陷阱。专属时点不进入自由发动列表。
  const trigger = (event, spec) => ({ ...spec, when: event });
  const heroList = (s) => [...s.me.hand, ...s.me.deck].filter(hero);
  register(22020907, '己方怪兽被战斗破坏送墓时，从手牌或卡组特殊召唤 1 只 4 星以下「元素英雄」。',
    trigger('battleLost', { type: 'deckSS', ok: (s) => s.space && heroList(s).length, run: (s) => summon(s, heroList(s)) }));
  register(37383714, '己方怪兽被效果破坏送墓时，支付 1000 LP，从卡组特殊召唤 1 只 4 星怪兽。',
    trigger('effectLost', { type: 'deckSS', lp: 1000, ok: (s) => s.space && s.me.deck.some((x) => four(x) && canSummon(x)),
      run: (s) => summon(s, s.me.deck.filter(four)) }));
  const reptile = (x) => canSummon(x) && race('爬虫类')(x) && x.def.level <= 4;
  register(81791932, '己方爬虫类族怪兽被破坏时，从卡组特殊召唤 1 只 4 星以下爬虫类族怪兽。',
    trigger('reptileLost', { type: 'deckSS', ok: (s) => s.space && s.me.deck.some(reptile),
      run: (s) => summon(s, s.me.deck.filter(reptile)) }));
  register(85080048, '自己成功召唤、反转召唤或特殊召唤雷族怪兽时，破坏对方场上 1 张卡。',
    trigger('thunderSummoned', removal((s) => s.theirs)));
  register(10489311, '盖放的这张卡被对方效果破坏送墓时，洗回卡组，再抽 1 张。', { passive: true });
  register(50684552, '盖放的这张卡被破坏送墓时，可以从手牌特殊召唤 1 只 4 星以下的机械族「机人」。', { passive: true });
  register(17626381, '每回合 1 次，自己场上的怪兽被战斗或效果破坏时，抽 1 张。', { continuous: true });
  register(82705573, '己方场上表侧炎属性怪兽被破坏送墓时，给予对方 500 伤害。', { continuous: true });
  register(31467372, '每回合 1 次，自己特殊召唤不死族怪兽成功时，给予对方 800 伤害。', { continuous: true });
  register(63477921, '这张卡已表侧存在时，每次任一方成功特殊召唤机械族怪兽，给予对方 300 伤害。', { continuous: true });
  register(95084054, '每回合 1 次，任一方成功召唤或特殊召唤 4 星以下雷族怪兽时，给予对方 600 伤害。', { continuous: true });
  register(28486799, '受到对方的攻击或对方效果造成的单次伤害达到 1000 时，每满 1000 伤害抽 1 张。', { continuous: true });

  register(18252559, '对方场上每有 1 张卡，给予对方 300 伤害。此卡被对方破坏送墓时，给予对方 1000 伤害。',
    burn((s) => s.theirs.length * 300));
  register(34664411, '己方装备怪兽攻击力上升 500。表侧的这张卡被对方效果破坏送墓时，抽 1 张。', { equip: 500 });
  register(65169794, '己方装备怪兽攻击力上升 500。此卡从场上送墓时，给予对方 500 伤害。', { equip: 500 });
  register(64047146, '己方装备怪兽攻击力和守备力上升 700。此卡从场上送墓时，回到自己卡组顶。', { equip: 700, def: 700 });
  register(6853254, '从自己墓地特殊召唤 1 只 7 或 8 星龙族怪兽。己方龙族怪兽将被破坏时，可以除外墓地的这张卡代替这次破坏。', {
    type: 'revive', ok: (s) => s.space,
    target: target((s) => s.me.gy.filter((x) => canSummon(x) && dragon(x) && [7, 8].includes(x.def.level)), 1, 'revive'),
    run: (s, selected) => summon(s, selected),
  });
  const torrential = (x) => x.id === 'p53582587';
  register(98804359, '同名效果每回合各 1 次。从卡组检索「激流葬」。己方水属性怪兽将被效果破坏时，可以除外墓地的这张卡代替这次破坏。', {
    type: 'search', once: true, ok: (s) => s.me.deck.some(torrential),
    run: (s) => search(s, s.me.deck.filter(torrential)),
  });

  function configure(C) {
    for (const [id, r] of rules) {
      const c = C[id];
      if (!c || !['none', 'partial'].includes(c.impl) || c.kind === 'monster') continue;
      const acts = [{ a: r.type || 'waveSpell', waveSpell: id, what: 'card', who: r.all ? 'all' : 'opp' }];
      c.impl = 'custom'; c.text = r.text; c.short = r.text; c.notes = [];
      c.continuous = !!(r.continuous || r.equip);
      delete c.trigger;
      c.fx = r.equip ? [{ t: 'equip', atk: r.equip, def: r.def || 0, f: {} }]
        : r.passive ? [{ t: 'waveSet' }] : [{ t: 'act', when: r.when, cost: { waveSpell: id }, acts }];
      c.waveSpell = true;
    }
  }

  // 支付前验证所有候选；同一张卡不能同时作为场上代价和效果对象。
  const active = (x, id) => x?.faceUp && x.waveActive && x.id === 'p' + id;
  function eligible(s, r) {
    if (r.when && r.when !== s.event?.event) return false;
    if (r.once && s.d.gOnce?.[onceKey(s)] === s.d.turn) return false;
    if (r.lp && s.me.lp <= r.lp || r.halfLP && s.me.lp <= 1 || r.ok && !r.ok(s)) return false;
    const costs = r.cost?.list(s) || [], targets = r.target?.list(s) || [];
    if (r.cost && costs.length < r.cost.n || r.target && targets.length < r.target.n) return false;
    return !r.cost || !r.target || new Set(costs.concat(targets)).size >= r.cost.n + r.target.n;
  }
  const pending = new WeakMap(), responding = new WeakMap();
  const area = (s, x) => {
    const z = s.d.zoneOf(x);
    if (z) return z.p + z.area;
    const pl = s.d.P(x.owner);
    return ['hand', 'gy', 'banished', 'deck'].find((key) => pl[key].includes(x));
  };
  async function prepare(s, r) {
    if (!eligible(s, r)) return false;
    const { d, c } = s;
    let paid = [], selected = [];
    if (r.cost) {
      const label = { gy: '送墓', deck: '洗回卡组', banished: '除外', tribute: '解放' }[r.cost.to];
      paid = await choose(s, r.cost.list(s), r.cost.n, '发动代价 · 选择' + label + '的 ' + r.cost.n + ' 张卡',
        r.cost.to === 'tribute' ? 'tribute' : 'discard');
      if (paid.length !== r.cost.n) return false;
    }
    if (r.target) {
      const list = r.target.list(s).filter((x) => !paid.includes(x));
      selected = await choose(s, list, r.target.n, '选择 ' + r.target.n + ' 张对象卡', r.target.kind);
      if (selected.length !== r.target.n) return false;
    }
    pending.set(c, { selected, areas: selected.map((x) => area(s, x)), level: paid.length ? d.level(paid[0]) : 0 });
    if (r.once) { d.gOnce ||= {}; d.gOnce[onceKey(s)] = d.turn; }
    if (r.lp || r.halfLP) {
      const amount = r.lp || Math.floor(s.me.lp / 2);
      s.me.lp -= amount; d.log(s.me.name + ' 支付 ' + amount + ' LP');
    }
    if (r.mill) {
      const cards = s.me.deck.splice(0, r.mill);
      s.me.gy.push(...cards); d.log(c.def.name + ' 送墓：' + cards.map((x) => x.def.name).join('、'));
    }
    if (r.cost?.to === 'tribute') {
      for (const x of paid) await d.kill(x, '被解放', 'tribute');
    } else if (r.cost) {
      if (!move(s, paid, r.cost.to)) return false;
      d.log(c.def.name + ' 支付了 ' + paid.length + ' 张卡的发动代价');
    }
    return true;
  }
  async function resolve(s, r) {
    const { d, c } = s;
    const prepared = pending.get(c);
    pending.delete(c);
    if (!prepared) return;
    if (r.continuous) {
      if (d.zoneOf(c) && c.faceUp) { c.waveActive = true; d.log(c.def.name + ' 的效果开始生效'); }
      return;
    }
    const { selected, areas, level } = prepared;
    if (!selected.every((x, i) => area(s, x) === areas[i])) {
      d.log(c.def.name + ' 的对象已离开原区域'); return;
    }
    await r.run(s, selected, level);
  }

  async function triggered(d, p, event) {
    if (d.over()) return;
    const ctx = { event };
    for (const c of d.P(p).st.slice()) {
      if (!c?.def.waveSpell || c.faceUp || c.setTurn >= d.turn || !d.zoneOf(c)) continue;
      const f = c.def.fx[0];
      if (f.when !== event || !eligible(context(d, p, c, ctx), rules.get(c.id))) continue;
      if (await d.yesNo(p, '发动陷阱「' + c.def.name + '」？' + c.def.short)) {
        await d.gRespond(p, { type: 'st', card: c, f }, ctx);
        if (d.over()) break;
      }
    }
  }
  async function destroyed(d, c, p, faceUp, battle, by) {
    const owner = d.P(c.owner), sent = owner.gy.includes(c);
    if (d.over() || p == null) return;
    if (!monster(c)) {
      if (sent && c.def.waveSpell && by === d.opp(p)) {
        if (c.id === 'p18252559') await d.hurt(by, 1000, c.def.name);
        if (c.id === 'p34664411' && faceUp) draw(context(d, c.owner, c), 1);
      }
      if (faceUp || !sent || !c.def.waveSpell) return;
      const s = context(d, c.owner, c);
      if (c.id === 'p10489311' && by === d.opp(p)) {
        move(s, [c], 'deck'); draw(s, 1);
      }
      if (c.id === 'p50684552' && s.space) {
        const list = s.hand.filter((x) => canSummon(x) && race('机械')(x) && x.def.level <= 4 && x.def.name.includes('机人'));
        if (list.length && await d.yesNo(p, '发动「神奇车库」？')) await summon(s, list);
      }
      return;
    }
    for (const x of d.P(p).st) {
      if (active(x, 17626381) && !x.used.supply) {
        x.used.supply = true; draw(context(d, p, x), 1);
      }
      if (active(x, 82705573) && faceUp && sent && c.def.attr === '火') await d.hurt(d.opp(p), 500, x.def.name);
    }
    if (sent) await triggered(d, p, battle ? 'battleLost' : 'effectLost');
    if (c.def.race === '爬虫类') await triggered(d, p, 'reptileLost');
  }
  // 原引擎 toGY 和失去装备对象时的清理都是同步操作，在实体确实进入墓地后各处理一次。
  function equipSent(d, c) {
    const pl = d.P(c.owner);
    if (!pl.gy.includes(c)) return;
    if (c.id === 'p65169794') d.damage(d.opp(c.owner), 500, c.def.name);
    if (c.id === 'p64047146') {
      d.removeFrom(pl.gy, c); pl.deck.unshift(c);
      d.log(c.def.name + ' 回到自己卡组顶');
    }
  }
  async function substitute(d, p, victim, battle) {
    if (!victim.faceUp || !monster(victim) || !battle && d.effectImmune(victim)) return false;
    const key = 'wave:' + p + ':sea-protect', pl = d.P(p);
    for (const x of pl.gy) {
      if (!x.def.waveSpell) continue;
      if (x.id === 'p6853254' && dragon(victim) ||
          x.id === 'p98804359' && !battle && victim.def.attr === '水' && d.gOnce?.[key] !== d.turn) {
        if (!await d.yesNo(p, '除外「' + x.def.name + '」代替「' + victim.def.name + '」被破坏？')) continue;
        if (x.id === 'p98804359') { d.gOnce ||= {}; d.gOnce[key] = d.turn; }
        d.removeFrom(pl.gy, x); pl.banished.push(x);
        d.log(x.def.name + ' 被除外，代替「' + victim.def.name + '」破坏');
        return true;
      }
    }
    return false;
  }
  const installed = new WeakSet();
  function install(Duel) {
    const D = Duel.prototype;
    if (installed.has(D)) return;
    installed.add(D);
    const base = {};
    for (const k of ['gActsText', 'gCanActs', 'gCostOk', 'gPayCost', 'gDoActs', 'gRespond', 'gResponses', 'gCanSpell',
      'gStandby', 'gWindow', 'kill', 'gOnSummonTraps', 'hurt', 'resetCard', 'gCleanup', 'toGY']) base[k] = D[k];
    D.gActsText = function (acts) {
      return acts?.[0]?.waveSpell ? rules.get(acts[0].waveSpell).text : base.gActsText.call(this, acts);
    };
    D.gCanActs = function (p, acts, c, ctx) {
      return acts?.[0]?.waveSpell ? eligible(context(this, p, c, ctx), rules.get(acts[0].waveSpell))
        : base.gCanActs.call(this, p, acts, c, ctx);
    };
    D.gCostOk = function (p, effectCost, c) {
      if (!effectCost?.waveSpell) return base.gCostOk.call(this, p, effectCost, c);
      const r = rules.get(effectCost.waveSpell);
      // 连锁候选还未进入 gRespond，时点相关条件由 gCanActs 携带该次事件校验。
      return r.when && !responding.has(c) ? true : eligible(context(this, p, c, responding.get(c)), r);
    };
    D.gPayCost = async function (p, effectCost, c) {
      if (!effectCost?.waveSpell) return base.gPayCost.call(this, p, effectCost, c);
      return prepare(context(this, p, c, responding.get(c)), rules.get(effectCost.waveSpell));
    };
    D.gDoActs = async function (p, acts, c, ctx) {
      if (!acts?.[0]?.waveSpell) return base.gDoActs.call(this, p, acts, c, ctx);
      return resolve(context(this, p, c, ctx), rules.get(acts[0].waveSpell));
    };
    D.gRespond = async function (p, option, ctx) {
      const c = option.card;
      if (!c?.def.waveSpell) return base.gRespond.call(this, p, option, ctx);
      responding.set(c, ctx);
      try {
        return await base.gRespond.call(this, p, { ...option, type: 'st' }, ctx);
      } finally { responding.delete(c); }
    };
    D.gResponses = function (p, ctx) {
      const choices = base.gResponses.call(this, p, ctx);
      for (const o of choices) if (o.card?.def.waveSpell && o.f?.acts?.[0]?.a === 'negateLink') o.type = 'negate';
      return choices;
    };
    D.gCanSpell = function (p, c) {
      if (c.def.waveSpell && c.def.sub === 'Quick-Play' && this.P(p).st.includes(c) && c.setTurn >= this.turn) return false;
      return base.gCanSpell.call(this, p, c);
    };
    D.gStandby = async function (p) {
      await base.gStandby.call(this, p);
      if (this.P(p).wavePositionLock === this.turn) {
        for (const x of this.allMonsters(p)) x.posChanged = true;
        this.log('催眠术：本回合不能手动改变表示形式');
      }
    };
    D.resetCard = function (c) {
      delete c.waveActive; delete c.waveExpiry;
      return base.resetCard.call(this, c);
    };
    D.gWindow = async function (p, ctx) {
      const answer = await base.gWindow.call(this, p, ctx);
      if (ctx.event === 'end') for (const side of this.players) {
        for (const x of this.allMonsters(side.idx)) if (x.waveExpiry === this.turn) {
          delete x.waveExpiry;
          await this.kill(x, '被「废品BOX」破坏');
        }
      }
      return answer;
    };
    D.toGY = function (c, why) {
      const equip = c.def.waveSpell && c.def.sub === 'Equip' && this.zoneOf(c);
      const result = base.toGY.call(this, c, why);
      if (equip) equipSent(this, c);
      return result;
    };
    D.gCleanup = function () {
      const lost = [];
      for (const side of this.players) for (const c of side.st) {
        if (c?.def.waveSpell && c.equipTo && !this.zoneOf(c.equipTo)) lost.push(c);
      }
      base.gCleanup.call(this);
      for (const c of lost) equipSent(this, c);
    };
    D.kill = async function (c, why, style) {
      if (!c || style === 'tribute' || why?.includes('解放')) return base.kill.call(this, c, why, style);
      const p = this.controllerOf(c), before = c.faceUp, by = this.presetSource?.p;
      const battle = /战斗|同归于尽/.test(why);
      if (p != null && this.P(p).gy.length && await substitute(this, p, c, battle)) return;
      const result = await base.kill.call(this, c, why, style);
      if (p != null && !this.zoneOf(c)) await destroyed(this, c, p, before, battle, by);
      return result;
    };
    D.gOnSummonTraps = async function (o, c, how) {
      if (how !== 'special' && this.gHas(c, 'safeSummon')) return;
      const p = this.opp(o), special = specialSummon(how);
      if (c.faceUp && this.zoneOf(c)) {
        for (const pl of this.players) for (const x of pl.st) {
          if (!x?.waveActive || this.over()) continue;
          if (special && active(x, 63477921) && c.def.race === '机械') await this.hurt(this.opp(pl.idx), 300, x.def.name);
          if (special && active(x, 31467372) && p === pl.idx && c.def.race === '不死' && !x.used.trigger) {
            x.used.trigger = true; await this.hurt(o, 800, x.def.name);
          }
          if (active(x, 95084054) && c.def.race === '雷' && c.summonTurn === this.turn && this.level(c) <= 4 && !x.used.trigger) {
            x.used.trigger = true; await this.hurt(this.opp(pl.idx), 600, x.def.name);
          }
        }
        if (c.def.race === '雷') await triggered(this, p, 'thunderSummoned');
      }
      if (!this.over() && this.zoneOf(c)) return base.gOnSummonTraps.call(this, o, c, how);
    };
    D.hurt = async function (p, n, why) {
      const dealt = await base.hurt.call(this, p, n, why);
      if (dealt >= 1000 && !this.over() && (this.presetSource?.p ?? this.current) !== p) {
        for (const x of this.P(p).st) if (active(x, 28486799)) draw(context(this, p, x), Math.floor(dealt / 1000));
      }
      return dealt;
    };
  }

  // 逐卡规则在本模块加载后由外层统一接入。
  const api = { configure, install };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WaveSpells = api;
})(globalThis);
