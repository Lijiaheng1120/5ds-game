(function (root) {
  'use strict';
  const { PLAYER_DECKS, CLASSIC_DECKS } = typeof module !== 'undefined' && module.exports
    ? require('./cards.js') : root.YGOCards;
  const keys = Object.freeze(['classic', 'standard', 'competitive']);
  const labels = Object.freeze({ classic: '经典', standard: '强化', competitive: '竞技' });
  const x2 = n => [n, n], x3 = n => [n, n, n];
  const pot = 55144522, bolt = 12580477, reborn = 'monster_reborn', mirror = 'mirror_force';
  const bribe = 77538567, ash = 14558127, barrier = 83326048, turtle = 55063751;
  const rota = 32807846, charity = 79571449, burial = 81439173, axe = 40619825;
  const poly = 24094653, bond = 37630732, sage = 26902560, stratos = 40044918;
  const classicPlans = {
    yusei: '用废品同调士复活低星怪兽，同调废品战士。保留调整，借助场上的同调怪兽继续召唤星尘龙。',
    jack: '用红色共鸣者带出赤色疾行者，或用毁灭龙搭配黑暗共鸣者同调红莲魔龙。记得让队友也攻击。',
    kiryu: '先盖放魔法陷阱，再用技能清空手牌。永火恶魔帮你找发射器，复活怪兽后可以解放召唤地缚神。',
    crow: '让盖尔和黑枪一起登场，凑齐 7 星同调黑羽－装甲之翼。再用 1 星调整与它同调黑翼龙。',
    aki: '用孤燃花召唤植物族，再用白蔷薇龙和蔷薇调整凑出黑蔷薇龙。清场后保留手牌准备反击。',
    trudge: '靠巨大老鼠和三眼怪积累资源。用十手武士和 4 星怪兽同调五阳卫士，战斗破坏后夺取怪兽。',
    antinomy: '特殊召唤突击兵带出狼人，同调 T.G.力量角斗士。弹射龙能让手牌中的低星调整一起登场。',
    sherry: '用技能找花之同步士，保留两只 4 星怪兽配合它同调鲜花之女男爵。',
    godwin: '先让太阳的神官登场，再用苏帕伊或赤蚁分别同调月影龙和太阳龙。',
    aporia: '用技能补齐机皇兵，利用同伴强化攻击力。搭配不同等级的调整，可同调出 5 到 9 星怪兽。',
  };

  // 角色沿用 CLASSIC_DECKS。主题以 v2.2 的主卡为底稿，只在额外卡位不同处另列。
  const classic = {
    blueEyes: {
      main: [x3(89631139), x2(38517737), 45467446, x2(8240199), x2(71039903), 79814787, x2(48800175), 17725109, 41620959, 6853254, mirror, 17655904, 38120068, 39701395, 87025064, 79814787],
    },
    darkMagician: {
      main: [x3(46986414), 38033121, x2(7084129), x2(97631303), x2(30603688), 36107810, x2(47222536), x2(23020408), 60709218, 49702428, 95477924, 82404868, 63391643, x2(48680970), x2(7922915)],
    },
    redEyes: {
      main: [x2(74677422), x2(66574418), pot, x2(27657173), x2(88264978), 96561011, 85651167, 53485634, 67300516, 93969023, mirror, 15310033, 92353449, pot, 39387565, 44397496, 52684508, 32566831, reborn, bolt],
      extra: ['catastor', 'magical_android', 'stardust', 'red_dragon', 'thought_ruler', 84815190],
    },
    harpie: {
      main: [x3(90238142), x3(39392286), x2(75064463), x2(91932350), 76812113, 12206212, 56585883, x2(90219263), x2(75782277), 18144507, x2(pot), reborn, x2(mirror)],
    },
    cyberDragon: {
      main: [x3(70095154), x3(23893227), x2(1142880), x2(56364287), 29975188, x2(41431329), x2(60600126), x2(63995093), 33041277, 86686671, 82428674, x2(pot), mirror, bolt],
      extra: ['catastor', 'magical_android', 'stardust', 'red_dragon', 'thought_ruler', 84815190],
    },
    exodia: {
      main: [33396948, 26202165, 78010363, 26202165, x2(pot), 7902349, 70903634, 44519536, 8124921, 26202165, x2(78010363), charity, x2(70368879), x2(90928333), 64043465, 58604027, 'threatening_roar', mirror],
    },
    magnetWarriors: {
      main: [99785935, 39256679, 11549357, 99785935, 39256679, 11549357, x3(12262393), x3(52566270), x2(75347539), x2(4740489), reborn, x2(pot), bolt, x2(mirror)],
    },
    machinaGadgets: {
      main: [41172955, 86445415, 13839120, 41172955, 86445415, 13839120, x2(55010259), x2(29021114), x3(42940404), x3(5556499), reborn, x2(pot), bolt, x2(mirror)],
    },
    gravekeepers: {
      main: [x2(17393207), x3(24317029), x3(93023479), x2(30213599), 25262697, x2(21663205), x2(47355498), 72405967, 99523325, x2(pot), bolt, x2(mirror)],
    },
    elementalHero: {
      main: [x3(stratos), x3(69884162), 79979666, x2(45195443), 20721928, 33846209, 37412656, 213326, 63035430, 8949584, 63703130, x2(axe), x2(mirror), 97169186, 'mst', reborn, 8949584],
    },
    ancientGear: {
      main: [x3(83104731), x3(44874522), x3(17663375), x2(56094445), x2(1278431), x3(37694547), x3(44052074), x2('mst'), reborn, mirror, 'defense_draw'],
    },
    darkWorld: {
      main: [x2(34230233), x2(78004197), x3(79126789), x2(60228941), x2(33731070), 51232472, 6214884, x3(74117290), x3(33017655), x2(16435215), 1475311, reborn, mirror],
    },
    sixSamurai: {
      main: [x3(2511717), x3(1498130), x3(49721904), x2(83039729), x2(61737116), x2(54031490), rota, x2(72345736), reborn, mirror, bolt, 46874015],
      extra: [x2(29981921), 'catastor', 'brionac', 'goyo', 73580471],
    },
    lightsworn: {
      main: [x2(57774843), x2(58996430), x2(96235275), x2(95503687), 22624373, 21502796, x3(77558536), 94886282, 691925, 67169062, reborn, bolt, x2(mirror), 67169062, bribe, 57774843, bolt],
      extra: [x2(4779823), 'brionac', 'stardust', 'thought_ruler', 76774528],
    },
    scrap: {
      main: [x3(19139516), x2(83135907), x3(56746202), 82012319, 14778250, 70095154, 1050684, x2(48445393), burial, reborn, mirror, bolt, mirror, bolt, pot, bribe],
    },
    xSaber: {
      main: [x3(5998840), x2(31383545), x2(42737833), x2(78422252), x2(90508760), 23093604, x2(51808422), 87292536, x2(13504844), x2(pot), reborn, bolt, mirror],
      extra: [52352005, x2(2203790), 83810690, 80108118, 'brionac'],
    },
    morphtronic: {
      main: [x3(10591919), x2(93542102), x2(57108202), x2(48381268), x2(55119278), x2(92720564), 2250266, x2(37745919), 44424095, x2(56747793), 83746708, pot, reborn, mirror],
      extra: [x2(2403771), 'brionac', 'goyo', 73580471],
    },
    zombies: {
      main: [x3(33420078), x3(17259470), x3(92826944), x3(63665875), x2(77044671), x2(2204140), x2(burial), x2(pot), reborn, bolt, mirror],
      extra: [5309481, 6021033, 'brionac', 'goyo', 5309481, 8763963],
    },
    nordic: {
      main: [x3(61777313), x2(41788781), x3(65626958), x3(91011603), x2(40666140), x3(14677495), 14464864, 89792713, x2(pot), reborn, 'double_summon', bolt, mirror],
      extra: [93483212, 30604579, 'stardust', 'red_dragon', 73580471, 84815190],
    },
    fabled: {
      main: [x2(29905795), x3(82888408), x2(56399890), x3(55277252), x2(24040093), 97439806, 26704411, x2(60434101), x2(charity), pot, reborn, bolt, mirror],
    },
    flameWingman: {
      main: [x3(21844576), x3(58932615), x2(84327329), x3(20721928), x2(stratos), x3(poly), x2(sage), x2(pot), rota, 63035430, mirror],
      skill: 'security',
    },
    evilHero: {
      main: [x3(21844576), x3(58932615), x3(84327329), x3(20721928), x2(stratos), x3(94820406), x2(poly), x2(pot), rota, mirror],
      skill: 'security',
    },
    cyberEnd: {
      main: [x3(70095154), x3(23893227), x2(56364287), x2(29975188), x2(1142880), x2(63995093), x3(bond), x2(poly), x2(pot), bolt, mirror],
    },
    ultimateGear: {
      main: [x3(83104731), x3(17663375), x3(1278431), x3(56094445), x2(44874522), x3(bond), x2(poly), x2(pot), bolt, mirror],
    },
    vehicroid: {
      main: [x3(44729197), x3(18325492), x3(71218746), x3(99861526), x3(poly), x2(bond), x2(pot), reborn, bolt, mirror],
      skill: 'security',
    },
    cyberBlader: {
      main: [x3(11460577), x3(97023549), x2(76763417), 49375719, 2158562, x3(poly), x2(sage), x3(rota), 95281259, reborn, mirror, 'mst'],
      skill: 'security',
    },
    destinyHero: {
      main: [x3(91691605), x2(93431862), x2(54749427), x3(9411399), 56570271, x3(poly), x2(sage), x2(45809008), x2(rota), reborn, mirror],
    },
    ojama: {
      main: [x3(12482652), x3(42941100), x3(79335209), x3(64627453), 37132349, x3(poly), x2(sage), x3(90011152), reborn, x2(mirror)],
      skill: 'security',
    },
    redEyesFusion: {
      main: [x3(74677422), x2(46986414), 70781052, 64271667, x2(66574418), 88264978, 93969023,
        x2(6172122), x2(poly), x2(sage), 92353449, 32566831, 44397496, 39387565, reborn, mirror],
      plan: '融合贤者检索融合，用黑龙搭配恶魔的召唤或陨星龙。发动真红眼结合时，记得先保留本回合的召唤机会。',
    },
    '@blue-jet': {
      main: [x3(89631139), x3(30576089), x2(38517737), 45467446, x2(71039903), 79814787, x2(8240199),
        x2(48800175), 17725109, 41620959, x2(6853254), 17655904, reborn, mirror],
      plan: '用龙之灵庙送墓白龙和喷气龙，或用龙之觉醒旋律丢弃白石。白龙在场或墓地时，场上的卡被破坏可让喷气龙登场。',
    },
  };

  // 竞技配方按主题独立配置，优先保留王牌路线，压缩非必要的单卡。
  const competitive = {
    yusei: {
      main: [x3('junk_synchron'), x2('quickdraw'), 'debris_dragon', 9742784, x2(11069680),
        x2(73218792), 56410040, x2('quillbolt'), x2(ash), x2('tuning'), x3(pot), charity, x2(bolt),
        reborn, turtle, barrier],
    },
    jack: {
      main: [x3('red_resonator'), x2(62991792), 'dark_resonator', x2('red_sprinter'), 'vice_dragon', x3(45313993),
        x3(pot), x2(bolt), reborn, turtle, x2(ash), barrier],
    },
    kiryu: {
      main: [x3('infernity_archfiend'), x2('infernity_necromancer'), x2(46435376), 33420078, x2('infernity_avenger'),
        54320860, 'ccapac_apu', x3('infernity_launcher'), x2(burial), x2(bolt), x3(pot), charity, barrier],
    },
    crow: {
      main: [x3(2009101), x2(71187462), 73652465, x3(49003716), x2(81105204), 14785765, 77152542,
        x3(91351370), x3(pot), bolt, ash, barrier],
    },
    aki: {
      main: [x2(92595825), x2(26118970), 93708824, 2986553, 17720747, x3(12213463), x2(48686504),
        8814959, ash, 89252157, x3(pot), bolt, reborn, burial, x2(turtle), barrier, 71098407,
        charity],
    },
    trudge: {
      main: [x3(60410769), x3(3233859), x3(2460565), 10375182, 93187568, x2(7572887),
        x3(pot), x2(bolt), x2(rota), turtle, barrier, mirror],
    },
    antinomy: {
      main: [x3(1315120), x2(11234702), 37300735, x3(293542), 36687247, 48633301, 77392987,
        x3(pot), x2(bolt), reborn, ash, barrier],
    },
    sherry: {
      main: [x2(19642774), x2(53623827), x3(43096270), x3(19680539), x2(7572887), 70095154,
        x3(pot), x2(bolt), reborn, rota, turtle, barrier],
    },
    godwin: {
      main: [x3(78552773), x3(78275321), x3(42280216), x2(33911264), 14778250, 70095154, x3(pot),
        x2(bolt), reborn, mirror, bribe],
    },
    aporia: {
      main: [x3(39648965), x3(2137678), x3(75733063), x2('red_resonator'), 15310033, 64034255,
        53623827, x3(pot), x2(bolt), reborn, x2(turtle), 71098407],
    },
    blueEyes: {
      main: [x3(89631139), x3(38517737), x2(30576089), 8240199, x2(71039903), 79814787,
        x3(48800175), x2(17725109), 6853254, x3(pot), bolt, ash, turtle],
    },
    darkMagician: {
      main: [x2(46986414), 38033121, x3(7084129), x3(97631303), x2(30603688), 36107810,
        x3(47222536), 23020408, 60709218, 49702428, 48680970, x3(pot), turtle, barrier],
    },
    redEyes: {
      main: [x2(74677422), x3(66574418), x3(27657173), x2(88264978), 85651167, 93969023, 15310033,
        x2(92353449), 39387565, 44397496, x3(pot), reborn, bolt, ash, barrier],
    },
    harpie: {
      main: [x3(90238142), x3(39392286), x2(75064463), x2(91932350), 12206212, 56585883,
        x3(90219263), 75782277, 18144507, x3(pot), x2(bolt), barrier],
    },
    cyberDragon: {
      main: [x3(70095154), x3(23893227), x2(1142880), x2(56364287), 29975188, x2(41431329),
        x2(60600126), x3(63995093), 33041277, 86686671, 82428674, x3(pot), x2(bolt)],
    },
    exodia: {
      main: [33396948, 7902349, 70903634, 44519536, 8124921, x2(26202165), x2(78010363),
        x3(pot), x3(charity), x3(70368879), x2(90928333), 'threatening_roar'],
      plan: '先用强欲之壶和暴发户格布林压缩卡组，留威吓的咆哮拖住攻击。四肢被丢弃时可用暗的量产工厂回收，别丢掉头部。',
    },
    magnetWarriors: {
      main: [x2(99785935), x2(39256679), x2(11549357), x3(12262393), x3(52566270), 75347539, x3(4740489),
        reborn, x3(pot), x2(bolt), barrier],
    },
    machinaGadgets: {
      main: [41172955, 86445415, 13839120, x3(55010259), x3(29021114), x3(42940404), x3(5556499),
        x3(pot), x2(bolt), turtle, barrier],
      plan: '金色或银色小工具可带出齿轮传动架，检索要塞。手牌里的多余机械族可以支付要塞的特殊召唤代价。',
    },
    gravekeepers: {
      main: [x2(17393207), x2(24317029), x2(93023479), x2(30213599), x3(25262697), 21663205,
        x2(47355498), 99523325, x3(pot), x3(bolt), x3(axe), barrier],
      plan: '司令官找死灵谷。让暗杀者在攻击时改变对手的表示形式，配合恶魔之斧战胜强敌。末裔解放召唤师拆牌后，再用石板回收。',
    },
    elementalHero: {
      main: [x3(stratos), x3(69884162), 79979666, x3(45195443), 33846209, 37412656, x2(213326),
        63035430, x3(axe), x3(pot), x3(bolt), barrier],
      plan: '固态人带出大气人，检索次新宇侠或清除魔陷。次新宇侠能为二重电光支付代价，恶魔之斧让下级英雄突破高打点。',
    },
    ancientGear: {
      main: [x2(83104731), x3(44874522), x3(17663375), x2(1278431),
        x3(37694547), x3(44052074), x2('mst'), x3(pot), x2(bolt)],
    },
    darkWorld: {
      main: [x2(34230233), x2(78004197), x3(79126789), x3(60228941), x2(33731070), 51232472,
        x2(74117290), x3(33017655), x3(16435215), 1475311, reborn, mirror, bolt],
    },
    sixSamurai: {
      main: [x3(2511717), x3(1498130), x3(49721904), x2(83039729), 61737116,
        x2(54031490), rota, x3(72345736), x3(pot), bolt, ash],
    },
    lightsworn: {
      main: [x2(57774843), x3(58996430), 96235275, x3(95503687), x2(22624373), 21502796, x3(77558536),
        x2(94886282), x2(691925), x3(pot), reborn, bolt, ash, barrier],
    },
    scrap: {
      main: [x3(19139516), x2(83135907), x3(56746202), 82012319, x2(14778250), 70095154,
        1050684, x2(48445393), x2(burial), reborn, x2(bolt), x3(pot), ash],
    },
    xSaber: {
      main: [x3(5998840), x2(31383545), 42737833, x3(78422252), 90508760, 23093604, x3(51808422), 87292536,
        x2(13504844), x3(pot), bolt, ash, rota],
    },
    morphtronic: {
      main: [x3(10591919), x2(93542102), x2(57108202), x2(48381268), x2(55119278), x2(92720564),
        x2(37745919), 44424095, x2(56747793), axe, charity, x3(pot), reborn, x2(bolt)],
    },
    zombies: {
      main: [x3(33420078), x3(17259470), x3(92826944), x2(63665875),
        2204140, x2(burial), x3(pot), reborn, bolt, ash, x3(charity)],
    },
    nordic: {
      main: [x2(61777313), x2(41788781), x3(65626958), x3(91011603), x3(14677495), x2(89792713),
        x3(pot), x2(bolt), reborn, ash, turtle, barrier],
    },
    fabled: {
      main: [x2(29905795), x3(82888408), x2(56399890), x3(55277252), x2(24040093), 97439806, 26704411,
        x3(charity), x3(pot), reborn, bolt, ash],
    },
    redEyesFusion: {
      main: [x3(74677422), x2(46986414), 70781052, 64271667, 66574418, 88264978, x3(6172122),
        poly, x3(92353449), x3(pot), x2(bolt), 44397496, barrier, ash],
    },
    flameWingman: {
      main: [x3(21844576), x3(58932615), 84327329, x2(20721928), x3(stratos),
        x3(poly), x3(213326), 63035430, x3(pot), x2(bolt)],
    },
    evilHero: {
      main: [x2(21844576), x2(58932615), x2(84327329), x3(20721928), x3(stratos),
        x3(94820406), poly, x3(213326), x3(pot), x2(bolt)],
    },
    cyberEnd: {
      main: [x3(70095154), x3(23893227), x2(56364287), x2(60600126), x3(63995093),
        x3(bond), poly, x3(pot), x2(bolt), barrier],
    },
    ultimateGear: {
      main: [x3(83104731), x3(17663375), x3(1278431), x2(56094445), x2(44874522),
        x3(bond), poly, x3(pot), x2(bolt)],
    },
    vehicroid: {
      main: [x3(44729197), x2(18325492), x3(71218746), x3(99861526), x2(poly), x3(bond),
        x3(pot), x2(bolt), reborn, turtle],
    },
    cyberBlader: {
      main: [x3(11460577), x3(97023549), x2(76763417), 95281259, x3(poly),
        x3(rota), x3(axe), x3(pot), x2(bolt)],
    },
    destinyHero: {
      main: [x3(91691605), x2(93431862), x2(9411399), x3(stratos), 56570271, x3(poly),
        sage, x2(45809008), x2(rota), x3(pot), reborn, barrier],
    },
    ojama: {
      main: [x3(12482652), x3(42941100), x3(79335209), x2(64627453), 37132349, x3(poly), x3(90011152),
        x3(pot), x2(bolt), 1033312],
    },
    '@blue-jet': {
      main: [x3(89631139), x3(30576089), x3(38517737), x3(48800175), x2(17725109),
        6853254, x3(pot), x2(bolt), x2(71039903)],
    },
  };

  const expand = ids => ids.flat().map(n => typeof n === 'number' ? 'p' + n : n);
  function get(key, variant = 'standard') {
    if (!Object.hasOwn(PLAYER_DECKS, key)) return null;
    if (!keys.includes(variant)) variant = 'standard';
    const base = PLAYER_DECKS[key];
    let recipe = base;
    if (variant === 'competitive') recipe = competitive[key];
    if (variant === 'classic') recipe = Object.hasOwn(CLASSIC_DECKS, key)
      ? { ...CLASSIC_DECKS[key], plan: classicPlans[key] } : classic[key];
    const deck = { ...base, ...recipe, variant, main: expand(recipe.main), extra: expand(recipe.extra || base.extra) };
    // 基础牌表上的难度只对应强化版，其他配方通过 Matchup.profile 查询。
    if (variant !== 'standard') delete deck.difficulty;
    return deck;
  }
  function displayName(name, variant) {
    return keys.includes(variant) ? name + ' · ' + labels[variant] : name;
  }
  const api = { get, keys, labels, displayName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.DeckVariants = api;
})(globalThis);
