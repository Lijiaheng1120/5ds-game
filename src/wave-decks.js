(function (root) {
  'use strict';
  // 主卡、额外分开列出。数字沿用本地扩展卡号，字符串沿用原版手工卡的标识。
  const x2 = (id) => [id, id], x3 = (id) => [id, id, id];
  const pot = 55144522, bolt = 12580477, reborn = 'monster_reborn';
  const bribe = 77538567, memory = 71098407;
  const ash = 14558127, barrier = 83326048, turtle = 55063751, ruler = 54693926;
  const lady = 7572887, rota = 32807846, charity = 79571449;
  const recipes = {
    yusei: {
      main: [
        x3('junk_synchron'), x2('quickdraw'), 'debris_dragon', 9742784,
        x2(11069680), x2(73218792), 56410040, x2('quillbolt'), 'speed_warrior', x2(ash),
        'tuning', x3(pot), charity, bolt, reborn, 'scrap_iron', turtle, barrier,
      ],
      extra: ['junk_warrior', 64880894, 59771339, 74860293, 'stardust', 52687916],
      plan: '用废品转换者丢弃调整，检索废品同调士。复活转换者后同调废品战士，再复活 3 星的废品同调士，接出星尘龙。',
    },
    jack: {
      main: [
        x3('red_resonator'), x2(62991792), 'dark_resonator', 34761841,
        x2('red_sprinter'), x2('vice_dragon'), x2(45313993),
        x3(pot), x2(bolt), reborn, x2(turtle), x2(ash), barrier, bribe,
      ],
      extra: [64880894, 'exploder', 34408491, 'red_dragon', 39765958, 80666118],
      plan: '通常召唤红色共鸣者，接上手牌的红莲狼。面对攻表怪兽用琰魔龙清场，面对特召效果怪兽用荣光右痕追伤。',
    },
    kiryu: {
      main: [
        x3('infernity_archfiend'), 'infernity_necromancer', 'infernity_beast', 46435376,
        'infernity_dwarf', 33420078, 'infernity_avenger', 54320860, 14425515, 'ccapac_apu',
        x2('infernity_launcher'), 81439173, reborn, x2(bolt), x3(pot), charity, ruler, barrier, bribe,
      ],
      extra: ['catastor', 'brionac', 34408491, 'infernity_doom', 'hundred_eyes', 52687916],
      plan: '先用愚蠢埋葬把永火怪兽送墓，再用贤者清空手牌。发射器复活恶魔与调整，可同调或解放召唤地缚神。',
    },
    crow: {
      main: [
        x3(2009101), 71187462, 73652465, 55610595,
        x3(49003716), x2(81105204), 58820853, 14785765, 77152542, 28190303,
        x2(91351370), x2(pot), bolt, turtle, ash, bribe,
      ],
      extra: [76913983, 95040215, 69031175, 16051717, 23338098, 9012916],
      plan: '先发动黑旋风，再通常召唤黑羽。保留同伴让雷切多破坏几张卡，或让千鸟利用墓地的黑羽提高攻击力。',
    },
    aki: {
      main: [
        x2(92595825), x2(26118970), 93708824, 2986553, 17720747,
        x3(12213463), x2(48686504), 8814959, ash, 89252157,
        x2(pot), bolt, reborn, 81439173, x2(turtle), barrier, memory,
      ],
      extra: [4290468, 64880894, 73580471, 25862681, 66698383, 40139997],
      plan: '用愚蠢埋葬送墓绿芽。夜蔷薇之黑骑士复活植物，白蔷薇龙跟进特召。红黑蔷薇组合能继续同调红莲蔷薇龙。',
    },
    trudge: {
      main: [
        x3(60410769), x2(3233859), 50732780,
        x3(2460565), x2(10375182), 93187568, x2(lady), 59797187,
        x2(pot), bolt, reborn, rota, turtle, barrier, bribe,
      ],
      extra: [63364266, 'goyo', 98637386, 64880894, 87259077, 76774528],
      plan: '冲锋队长特召手牌怪兽，念力轮式装载机跟进并清除弱小怪兽。用五阳卫士夺取被击败的怪兽。',
    },
    antinomy: {
      main: [
        x2(1315120), x2(11234702), 37300735, x2(293542), x2(36687247), 64898834, 48633301, 77392987,
        x3(pot), bolt, reborn, turtle, ash, barrier,
      ],
      extra: [24943456, 90953320, 64880894, 32646477, 'stardust', 52687916],
      plan: '让突击兵带出狼人，同调 T.G.超图书馆员。螺旋桨海蛇复活墓地 T.G. 怪兽，每次再同调都能继续抽卡。',
    },
    sherry: {
      main: [
        x3(19642774), x2(53623827), x2(43096270), x2(19680539), x2(lady), 70095154,
        x3(pot), bolt, reborn, rota, ash, barrier,
      ],
      extra: [64880894, 'goyo', 32646477, 'stardust', 66698383, 84815190],
      plan: '场上有紫翠玉龙时，从手牌特殊召唤圣骑士高文。花之同步士加两只 4 星怪兽即可同调鲜花之女男爵。',
    },
    godwin: {
      main: [
        x2(78552773), x3(78275321), x3(42280216), x2(33911264), 14778250, 70095154,
        x3(pot), bolt, reborn, turtle, bribe, barrier,
      ],
      extra: [66818682, 64880894, 39823987, 'stardust', 80666118, 30757396],
      plan: '空场时特召太阳风帆船，后攻可用太阳的神官。用苏帕伊召月影龙，用赤蚁召太阳龙，让两龙从墓地交替回归。',
    },
    aporia: {
      main: [
        x3(39648965), x2(2137678), x2(75733063), x2('red_resonator'), 15310033, 64034255, 53623827,
        x3(pot), bolt, reborn, x2(turtle), memory,
      ],
      extra: ['catastor', 'goyo', 64880894, 32646477, 80666118, 52687916],
      plan: '红色共鸣者特召机皇兵，利用机皇兵间的攻击力加成。未知同步士搭配两只 4 星机皇兵，可同调三叉龙。',
    },
  };
  function configure(C, DECKS) {
    const resolve = (ids) => ids.flat().map((n) => {
      const id = typeof n === 'number' ? 'p' + n : n;
      if (!C[id]) throw new Error('未找到预设卡片 ' + id);
      return id;
    });
    for (const [key, row] of Object.entries(recipes)) {
      const deck = DECKS[key];
      if (deck) Object.assign(deck, { main: resolve(row.main), extra: resolve(row.extra), plan: row.plan });
    }
  }
  const classicPlayer = {
    id: 'builtin-resonance-control-v1', builtin: true, name: '共鸣控制同调', skill: 'kings_presence', ace: 'red_dragon',
    note: '共鸣者与战士混合构筑，擅长快速同调和解场',
    main: [
      'red_resonator', 'red_resonator', 'red_resonator',
      'mad_archfiend', 'mad_archfiend', 'mad_archfiend',
      'red_sprinter', 'red_sprinter', 'dark_resonator', 'dark_resonator', 'vice_dragon', 'vice_dragon',
      'p55144522', 'p55144522', 'p55144522', 'p12580477', 'p12580477', 'monster_reborn', 'mirror_force', 'p12607053',
    ],
    extra: ['goyo', 'brionac', 'exploder', 'thought_ruler', 'red_dragon', 'stardust'],
  };
  const player = {
    ...classicPlayer,
    note: '共鸣者与冲锋队长展开，兼顾控场和连续同调',
    plan: '通常召唤红色共鸣者。手牌有赤色疾行者时，特召它凑 6 星出光枪龙。有红莲狼时，特召它凑 8 星出红莲魔龙。',
    main: [
      ...x3('red_resonator'), ...x2('p62991792'), ...x3('p45313993'), ...x2('red_sprinter'), ...x2('p2460565'),
      ...x3('p55144522'), ...x2('p12580477'), 'monster_reborn', ...x2('mirror_force'),
    ],
    extra: ['brionac', 'p64880894', 'p32646477', 'red_dragon', 'stardust', 'p84815190'],
  };
  const recommended = {
    id: '@blue-jet', name: '青眼喷气龙', skill: 'kings_presence', ace: 'p30576089',
    plan: '用龙之觉醒旋律丢弃太古的白石或喷气龙，找白龙和亚白龙。先展示白龙特召亚白龙，再用王者的风范免解放召唤白龙。后攻时等白龙在场或墓地，再用雷击清场，让手牌或墓地的喷气龙登场。',
    main: [
      ...x3('p89631139'), ...x3('p30576089'), ...x2('p38517737'),
      ...x2('p48800175'), ...x2('p17725109'), ...x2('p6853254'),
      ...x3('p55144522'), ...x2('p12580477'), 'p71039903',
    ],
    extra: [...x2('p59822133'), ...x2('p40908371'), 'p66698383', 'p9348522'],
  };
  // 只替换与内置初版完全相同的配方。即使 ID 没变，也保留修改过的卡位和名称。
  function upgradePlayer(saved) {
    if (saved.id !== classicPlayer.id || !saved.builtin) return saved;
    for (const key of ['name', 'skill', 'ace', 'note', 'main', 'extra']) {
      if (JSON.stringify(saved[key]) !== JSON.stringify(classicPlayer[key])) return saved;
    }
    return { ...saved, ...player, main: player.main.slice(), extra: player.extra.slice() };
  }
  const api = { configure, classicPlayer, player, recommended, upgradePlayer };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WaveDecks = api;
})(globalThis);
