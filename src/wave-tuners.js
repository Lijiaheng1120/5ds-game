(function (root) {
  'use strict';

  // 规则文案描述本地速度决斗中的实际结算。原卡名、原文、卡号与旧存档保持一致。
  const rules = {
    p66457407: '每回合 1 次，选择场上另 1 只表侧植物族，本回合等级变为该怪兽的等级。', // 复制植物
    p30276969: '不会被 4 星以上的怪兽战斗破坏。', // 冰弹使 蕾丝
    p33420078: '在墓地时，将 1 张手牌放回卡组顶，特殊召唤自身。以此法登场后离场除外。', // 僵尸带菌者
    p36107810: '特殊召唤成功时，可除外对方墓地最多 2 张卡。', // 夜末巫师
    p36750412: '给予对方战斗伤害后，自身攻击力上升 200。', // 炎龙
    p59575539: '成为攻击对象时，可支付 800 LP 无效该次攻击。', // 天眼通
    p88845345: '被战斗破坏送墓时，可将自己除外的 1 只 3 星以下兽族、兽战士族或鸟兽族怪兽加入手牌。', // 小飞象
    p3233859: '有其他卡名的 3 星怪兽时可从手牌守备特召。作为同调素材送墓时，可破坏场上 1 只攻击力低于该同调怪兽的表侧怪兽。各同名每回合 1 次。', // 念力轮式装载机
    p5519829: '作为同调素材送墓时，可支付 500 LP，使该同调怪兽本回合攻击力上升 1000。', // 心灵咨询师 莉莉
    p53623827: '自己的表侧同调怪兽攻击力上升 600。', // 领跑者
    p36442179: '每回合 1 次，本回合攻击力变为场上 1 只表侧同调怪兽当前的攻击力。', // 黑羽－龙卷的飓风
    p38562933: '与表侧怪兽战斗时，若对手守备力不超过自身攻击力，伤害计算前破坏对手，不计算战斗伤害。', // 黑羽－空风的吉恩
    p46710683: '在场上被破坏送墓时，本回合自己下一次受到的战斗伤害为 0。', // 黑羽－银盾的密斯特拉尔
    p77152542: '有不同卡名的黑羽时，同名每回合 1 次可从手牌特召。召唤或特召成功时，可让自身等级上升己方另 1 只黑羽的等级。', // 黑羽－沙尘之哈马丹
    p55610595: '只能用于黑羽同调。从场上送墓的结束阶段，可检索 1 只不同卡名的黑羽怪兽。同名每回合 1 次。', // 黑羽－上弦之比那卡
    p14785765: '每场决斗 1 次，在墓地时，将己方 1 张表侧卡返回手牌，特殊召唤自身，自己受到 400 伤害。', // 黑羽－精锐之仄费罗斯
    p19462747: '召唤或特召成功时，可使己方 1 只黑羽等级上升或下降 1 星，同名每回合 1 次。从场上送墓的结束阶段，自己受到 1000 伤害。', // 黑羽－吊风之提斯
    p41902352: '特殊召唤登场的这张卡不能作为同调素材。', // 黑羽－黎明的东风
    p7459919: '召唤或特召时可将场上 1 只怪兽返回手牌。也可除外墓地的自身，从手牌或卡组特召 1 只 5 星以上黑羽，自己受到其攻击力数值的伤害。同名每回合限用其中 1 项。', // 黑羽－刻夜之佐达
    p13761956: '主要阶段，从手牌将自身送墓，使己方 1 只表侧炎属性怪兽攻击力上升 400。', // 炎狱宝宝
    p66378485: '有其他卡名的炎狱怪兽且对方墓地不超过 3 张卡时，可从手牌特殊召唤。', // 新炎狱火源
    p2377034: '在场上被战斗破坏送墓时，除外对方墓地 1 张卡。被效果破坏送墓时，回收自己墓地 1 只其他卡名、守备力 200 以下的炎属性怪兽。', // 新炎狱刺猬
    p54326448: '每回合 1 次，解放己方 1 只表侧炎族怪兽，使全场表侧炎狱怪兽本回合攻击力上升 800。', // 炎狱射手
    p95621257: '自己场上有表侧正义盟军怪兽时，攻击力上升 400。', // 炎狱魔术师
    p57869175: '攻守为自身等级 ×200。自己准备阶段升 1 星，最多 12 星。可除外己方手牌、表侧场上或墓地的其他魔法师族，使己方 1 只命运女郎本回合升降相同星数。同名每回合 1 次。', // 命运女郎・帕丝蒂
    p64034255: '将己方 1 只表侧怪兽返回手牌，从手牌特召自身。返回的是风属性时攻击力上升 500。以此法登场后离场除外。', // A次代机・鸟人
    p90311614: '己方表侧怪兽等级均不超过 2 星时，可直接攻击。', // 冰结界的水影
    p14425515: '同名每回合 1 次，可从手牌特殊召唤 1 只恶魔族怪兽。', // 无限狱死亡枪手
    p46435376: '同名每回合 1 次，可丢弃全部手牌。此卡从场上送墓时若没有手牌，可从卡组将 1 只永火怪兽送墓，同名每回合 1 次。', // 无限狱贤者
    p49080532: '没有手牌时，解放自身，从卡组特殊召唤最多 2 只「无限狱甲虫」。', // 无限狱甲虫
    p53246495: '没有手牌时，可从墓地除外 1 只暗属性怪兽，使己方 1 只表侧暗属性怪兽本回合能直接攻击。同名每回合 1 次。', // 无限狱女王
    p54320860: '手牌只有此卡时，同名每回合 1 次可从手牌特召。没有手牌时，可除外墓地的此卡，代替己方 1 只永火怪兽被破坏。', // 无限狱主教
    p18724123: '没有手牌时可以直接攻击。', // 无限狱弓箭手
    p9742784: '作为同调素材送墓时，可检索 1 只废品怪兽。或将 1 张手牌送墓，复活墓地的自身，以此法登场后离场除外。同名每回合限用其中 1 项。', // 喷气同步士
    p11069680: '从手牌丢弃自身和 1 只调整，检索 1 只同调士怪兽。作为同调素材送墓时，可守备特召墓地 1 只调整，其效果本回合无效。各同名每回合 1 次。', // 废品转换者
    p91215724: '同名每回合 1 次，解放自身，从卡组守备特召 1 只其他卡名的废品或同调士怪兽。', // 废品装甲
    p1006081: '召唤或特召成功时，可使场上 1 只表侧废品怪兽等级上升或下降 1 星。同名每回合 1 次。', // 废品变更者
    p43436049: '通常召唤的回合，可解放自身，使场上所有表侧怪兽的效果本回合无效。', // 废品破坏者
    p73218792: '额外卡组有战士或星尘同调怪兽时可从手牌特召。召唤或特召成功时可检索 1 张不同卡名的废品卡。可使己方 1 只废品怪兽等级下降 1 或 2 星。各同名每回合 1 次。', // 废品大师
    p34492631: '对方有 5 星以上的表侧怪兽时可从手牌特召。以此卡为素材同调召唤成功时，对方不能发动召唤响应陷阱。', // 废品巨人
    p95443805: '每回合 1 次，将己方 1 只其他怪兽返回手牌，自身攻击力本回合上升 500。', // 霞之谷的祈祷师
    p22837504: '战斗后，若这张卡仍在场，将未被破坏的战斗对手返回手牌。', // 霞之谷战士
    p45593005: '攻击表示时，每回合 1 次，若己方另有 2 只表侧攻击怪兽，可将它们的攻击力之和加给自身，本回合只能由此卡攻击。守备表示时，己方怪兽不能攻击。', // 变形斗士・I型磁铁
    p10591919: '攻击表示时，每回合 1 次，可从手牌特召 1 只 4 星变形斗士，结束阶段将其破坏。表侧守备表示时，此卡为 4 星。', // 变形斗士・显微镜
    p29947751: '攻击表示且对方有表侧怪兽时，只可攻击其中攻击力最高者。守备表示时，对方不能选择己方其他怪兽为攻击对象。', // 变形斗士・U型磁铁
    p48381268: '攻击表示时，己方变形斗士可直接攻击。守备表示时，己方其他变形斗士不会被战斗破坏。', // 变形斗士・滑板
    p57108202: '攻击表示时，除外墓地 1 只变形斗士，检索 1 只同等级的变形斗士。守备表示时，将手牌 1 只变形斗士送墓，回收墓地 1 只同等级的其他变形斗士。各每回合 1 次。', // 变形斗士・遥控器
    p66331855: '攻击表示时，可解放己方 1 只怪兽给予对方 600 伤害。守备表示时，可给予对方 300 伤害。各每回合 1 次。', // 变形斗士・打火机
    p2250266: '攻击表示时保护其他怪兽免受攻击，被战斗破坏时使战斗对手攻击力下降 300。守备表示时不会被战斗破坏，被攻击后将对方 1 只攻击怪兽转为守备，自身转为攻击。', // 变形斗士・钉书机
    p55119278: '自己的变形斗士在此卡攻击表示时攻击力上升 800，在此卡守备表示时守备力上升 1000。', // 变形斗士・无线电
    p92720564: '攻击表示时可攻击 2 次。守备表示时，每回合 1 次，可无效对己方表侧变形斗士的攻击。', // 变形斗士・收录机
    p65626958: '召唤或特召成功时可从手牌特召 1 只极星怪兽。可回收墓地 1 只其他卡名的极星怪兽。各同名每回合 1 次。', // 极星兽 金毛猪
    p40666140: '通常召唤成功时，可选择自己另 1 只表侧怪兽，从手牌特殊召唤 1 只等级不超过它的极星怪兽。', // 极星灵 光明精灵
    p41788781: '对方有表侧同调怪兽且自己场上没有怪兽时，可从手牌特召。', // 极星兽 古尔法克西
    p61777313: '以此卡同调时，其他素材必须全部为极星怪兽。每回合 1 次，可从卡组送墓 1 只不同等级的极星怪兽，使自身本回合变为该等级。', // 极星天 凡娜迪丝
    p91011603: '己方有表侧极星或极神怪兽时可从手牌特召。召唤或特召成功时可检索 1 张极星宝。各同名每回合 1 次。', // 极星工 力矮人
    p40159926: '只有对方场上有表侧同调怪兽时，同名每回合 1 次可从手牌或墓地特召，离场除外。每回合 1 次，可将本回合的同调素材等级改为对方 1 只表侧怪兽的原本等级。', // 镜共鸣者
    p60832978: '召唤或特召时可使场上 1 只表侧怪兽本回合视为调整。也可除外墓地的此卡，使自己 1 只表侧恶魔族本回合视为调整，墓地效果同名每回合 1 次。', // 双重共鸣者
    p77360173: '场上有表侧同调怪兽时，同名每回合 1 次可从手牌特召。从场上送墓时，可回收墓地 1 只其他卡名的共鸣者怪兽。', // 同步克隆共鸣者
    p34761841: '没有怪兽时可从手牌特召。己方其他怪兽只有 1 只暗属性龙族同调时，可从手牌或卡组特召最多 2 只其他卡名的共鸣者。各同名每回合 1 次，使用回合只能同调召唤暗属性龙族。', // 深红共鸣者
    p98396890: '场上有 5 星以上表侧暗属性怪兽时可从手牌特召。从场上送墓时可检索 1 张效果记述「红莲魔龙」的魔法或陷阱。各同名每回合 1 次。', // 视界共鸣者
    p5780210: '己方有 8 星以上的表侧同调怪兽时，可从手牌特召。', // 创造共鸣者
    p62991792: '召唤或特召成功时，可检索 1 只其他卡名的 4 星以下恶魔族怪兽，此后本回合只能同调召唤暗属性怪兽。同名每回合 1 次。', // 魂灵共鸣者
    p77087109: '表侧守备表示时，每回合 1 次，免受战斗或效果破坏。', // 时钟共鸣者
    p45313993: '己方通常召唤共鸣者时，可从手牌特召自身，以此法登场攻击力减半。', // 红莲狼
    p92595825: '召唤或特召时可复活墓地 1 只黑蔷薇龙或 4 星以下植物族，其效果本回合无效。可使自己另 1 只植物族等级上升或下降 1 星。各同名每回合 1 次。己方有表侧同调时，己方植物族攻击力上升 1000。', // 夜蔷薇之黑骑士
    p93708824: '召唤或特召成功时，可检索 1 张不同卡名且效果记述「黑蔷薇龙」的卡。同名每回合 1 次。', // 十六夜蔷薇龙
    p2752099: '解放自身抽 1 张。或除外墓地的此卡，回收墓地 1 只植物族，若其原本等级至少 7 星，可再从卡组将 1 只植物族送墓。同名每回合限用其中 1 项。', // 蔷薇占术师
    p68933343: '每回合 1 次，使场上 1 只表侧音响战士的等级本回合上升己方手牌数。也可除外墓地的此卡，对己方 1 只音响战士适用同样效果。', // 音响战士 贝西斯
    p15310033: '每场决斗 1 次，只有对方有怪兽时，可以从手牌特殊召唤。', // 未知同步士
    p25652655: '作为同调素材送墓时，改变对方场上 1 只怪兽的表示形式。', // 变换同步士
    p67270095: '向攻击表示怪兽攻击时，可将其改为守备表示。自身攻击受到战斗伤害时，可特召手牌 1 只攻击力不超过该伤害的怪兽。', // 涡轮同步士
    p48421595: '可使自己另 1 只表侧怪兽本回合等级上升 2 星。作为风属性同调怪兽的同调素材送墓时，可从卡组特召 1 只 1 星植物族。各同名每回合 1 次。', // 死之同步士
    p56286179: '己方战士族具有贯通能力。每回合 1 次，己方战士族造成贯通伤害时，可抽 1 张。', // 钻头同步士
    p40348946: '作为龙族同调怪兽的同调素材送墓时，使该怪兽攻击力上升 800，并在结束阶段将它除外。', // 高能同步士
    p52840598: '作为同调素材送墓时，使该同调怪兽本回合攻击力上升 600 且效果无效。', // 飞行同步士
    p30348744: '己方场上怪兽均为表侧 T.G. 时可从手牌特召。可直接攻击。己方 T.G. 给予战斗伤害后，可破坏对方 1 只怪兽。特召和破坏各同名每回合 1 次。', // T.G.钻头鱼
    p48633301: '己方有表侧 T.G. 怪兽时，同名每回合 1 次可从手牌特召。在场上被破坏送墓的结束阶段可检索 1 只其他卡名的 T.G. 怪兽。', // T.G.助推盗龙
    p77392987: '解放己方 1 只表侧 T.G.，从卡组特召 1 只不同卡名的 T.G. 怪兽。己方有表侧机械族 T.G. 时，可从墓地守备特召 1 只 4 星以下 T.G.，其效果本回合无效。各同名每回合 1 次。', // T.G.火箭沙罗曼蛇
    p94350039: '选择己方 1 只表侧 T.G. 怪兽，从手牌特召自身，将所选怪兽攻击力降低 1000。同名每回合 1 次。', // T.G.齿轮僵尸
    p11234702: '召唤或特召时，可复活墓地 1 只不同卡名的 4 星以下 T.G.，其效果本回合无效。可除外墓地的自身，使己方 1 只 T.G. 本回合等级上升或下降 1 星。各同名每回合 1 次。', // T.G.螺旋桨海蛇
    p53100061: '此卡表侧在场时，其他军刀怪兽被战斗破坏送墓，自己抽 1 张。', // 拾－军刀 阿克塞尔
    p96099959: '己方军刀怪兽被战斗破坏送墓时，可支付 500 LP 复活墓地的此卡。', // 拾－军刀 帕罗姆罗
    p23093604: '不会被战斗破坏。此卡表侧守备表示时，在对方准备阶段自己受到 1000 伤害。', // 拾－军刀 帕修尔
    p31383545: '从己方场上送墓的结束阶段，可从卡组检索 1 只军刀怪兽。', // 拾拾－军刀 暗魂
    p78422252: '表侧在场时仅 1 次，可无效对方 1 次攻击。战斗破坏守备怪兽后，可复活墓地 1 只 4 星以下军刀怪兽。', // 拾拾－军刀 佛兰姆骑士
    p90508760: '直接攻击给予战斗伤害时，对方随机丢弃 1 张手牌。', // 拾－军刀 艾亚贝伦
    p26993374: '战斗破坏对方怪兽并将其送墓时，可解放自身，将该怪兽放回持有者卡组顶。', // 拾－军刀 乌鲁兹
    p50604950: '与怪兽战斗时，主动攻击则攻击力上升 300，被攻击则下降 500。被选择为攻击对象时，可解放自己另 1 只表侧军刀怪兽无效攻击。', // 拾－军刀 加拉哈德
    p42024143: '墓地有至少 2 只军刀怪兽且自己场上没有怪兽时，可从手牌特召。', // 拾拾－军刀 突击守卫
    p61488417: '在场上被破坏送墓时，可从卡组特召不同卡名的龙星。或己方龙星在场上被破坏送墓时，可复活墓地的此卡，以此法登场后离场除外。同名每回合限用其中 1 项。', // 光龙星－螭吻
    p25935625: '在场上被破坏送墓时，可从卡组特召不同卡名的龙星。或己方只有此怪兽时，将 2 张龙星手牌送墓，从卡组各特召 1 只攻击力 0 和守备力 0 的龙星怪兽，结束阶段除外。同名每回合限用其中 1 项。', // 暗龙星－椒图
  };
  function configure(C) {
    for (const [id, text] of Object.entries(rules)) {
      const c = C[id];
      if (!c || c.mtype !== 'effect' || !['none', 'partial'].includes(c.impl)) continue;
      Object.assign(c, { text, short: text, impl: 'custom', notes: [], fx: [] });
      if (c.arch === 'Infernity') c.archetype = 'infernity';
      if (c.arch === 'Resonator' && c.tuner) c.archetype = 'resonator';
    }
  }

  const monster = x => x.def.kind === 'monster';
  const summonable = x => monster(x) && !x.def.cannotSpecial;
  const synchro = x => x.def.mtype === 'synchro';
  const tuner = x => x.def.tuner;
  const darkDragon = x => synchro(x) && x.def.attr === '暗' && x.def.race === '龙';
  const plant = x => x.def.race === '植物';
  const arch = name => x => monster(x) && x.def.arch === name;
  const bw = arch('Blackwing'), tg = arch('T.G.'), morph = arch('Morphtronic');
  const yang = arch('Yang Zing'), fortune = arch('Fortune Lady');
  const nordic = arch('Nordic'), flame = arch('Flamvell'), symphonic = arch('Symphonic Warrior');
  const resonator = x => monster(x) && / Resonator$/.test(x.def.en);
  const saber = x => monster(x) && /X-Saber /.test(x.def.en);
  const junk = x => /^Junk /.test(x.def.en);
  const synchron = x => monster(x) && / Synchron$/.test(x.def.en);
  const tg4 = x => tg(x) && x.def.level <= 4;
  const both = d => d.faceUpMonsters(0).concat(d.faceUpMonsters(1));
  const live = (d, c) => c && c.faceUp && c.negTurn !== d.turn && d.controllerOf(c) !== null;
  const face = (d, p, id) => d.faceUpMonsters(p).filter(x => x.id === id && x.negTurn !== d.turn);
  const onceKey = (p, c, slot) => 'tuner:' + p + ':' + c.id + ':' + slot;
  const available = (d, p, c, slot = 1) => d.gOnce?.[onceKey(p, c, slot)] !== d.turn;
  function mark(d, p, c, slot = 1) {
    d.gOnce ||= {};
    d.gOnce[onceKey(p, c, slot)] = d.turn;
  }
  async function pick(d, p, prompt, cards, kind = 'search', optional = false) {
    if (!cards.length || d.over()) return;
    const options = cards.map(card => {
      const hidden = !card.faceUp && d.controllerOf(card) === d.opp(p);
      return hidden ? { label: '对方里侧怪兽', value: card.uid } : { label: card.def.name, value: card.uid, card };
    });
    const uid = await d.ask1(p, prompt, options, optional, { kind });
    return cards.find(x => x.uid === uid) || (optional ? null : cards[0]);
  }
  async function take(d, p, src, from, test, optional = true) {
    const pl = d.P(p);
    const c = await pick(d, p, src.def.name + '：选择加入手牌的卡', from.filter(test), 'search', optional);
    if (c && d.removeFrom(from, c)) {
      if (from === pl.deck) d.shuffle(from);
      pl.hand.push(c);
      d.log('🔍 ' + src.def.name + '：' + c.def.name + ' 加入手牌');
      return c;
    }
  }
  async function summon(d, p, c, opts = {}) {
    if (!c || !summonable(c) || d.freeZone(p) < 0 || d.over()) return;
    const pl = d.P(p), from = [pl.hand, pl.deck, pl.gy].find(a => a.includes(c));
    if (!from || !d.removeFrom(from, c)) return;
    if (from === pl.deck) d.shuffle(from);
    d.place(p, c, opts.pos || 'atk', 'special');
    if (opts.negate) c.negTurn = d.turn;
    if (opts.banish) c.banishLeave = true;
    if (opts.half) c.atkMod -= Math.ceil(c.def.atk / 2);
    if (opts.bonus) c.atkMod += opts.bonus;
    if (opts.expire) c.used.tunerBanish = true;
    if (opts.destroy) c.used.tunerDestroy = true;
    d.log('✨ 特殊召唤「' + c.def.name + '」' + (opts.negate ? '，本回合效果无效' : ''));
    await d.summonFx(c, 'special');
  }
  async function recruit(d, p, src, list, opts = {}, optional = true) {
    if (d.freeZone(p) < 0) return;
    const c = await pick(d, p, src.def.name + '：选择特殊召唤的怪兽', list.filter(summonable), 'revive', optional);
    if (c) await summon(d, p, c, opts);
    return c;
  }
  async function destroy(d, p, src, list) {
    const t = await pick(d, p, src.def.name + '：选择要破坏的怪兽', list, 'removal', true);
    if (!t || await d.destroyNegated(p, src.def.name, src, d.controllerOf(t) === p ? 0 : 1)) return false;
    if (d.zoneOf(t)) await d.kill(t, '被「' + src.def.name + '」的效果破坏');
    return true;
  }
  function banish(d, c) {
    if (!c) return;
    const pl = d.P(c.owner), z = d.zoneOf(c);
    if (z) d.P(z.p)[z.area][z.i] = null;
    else if (!d.removeFrom(pl.gy, c) && !d.removeFrom(pl.hand, c)) return;
    d.resetCard(c); c.banishLeave = false;
    pl.banished.push(c);
    d.log('🚫 除外「' + c.def.name + '」');
  }
  function mill(d, p, c) {
    const deck = d.P(p).deck;
    if (c && d.removeFrom(deck, c)) { d.toGY(c, '从卡组送墓'); d.shuffle(deck); }
  }
  function setLevel(d, c, n, permanent = false) {
    if (!c || c.def.mtype === 'xyz' || !d.zoneOf(c)) return;
    if (permanent) c.lvSet = Math.max(1, n - (c.used.roadBonus || 0));
    else c.used.waveDelta = (c.used.waveDelta || 0) + n - d.level(c);
    d.log(c.def.name + ' 等级变为 ' + d.level(c) + ' 星');
  }
  async function tune(d, p, c, list, permanent = false, optional = false) {
    const t = await pick(d, p, c.def.name + '：调整 1 只怪兽的等级', list.filter(x => x.def.mtype !== 'xyz'), 'equip', optional);
    if (!t) return false;
    const up = [{ label: '上升 1 星', value: 1 }];
    if (d.level(t) > 1) up.push({ label: '下降 1 星', value: -1 });
    const delta = await d.ask1(p, '选择等级变化', up);
    setLevel(d, t, d.level(t) + (delta === -1 ? -1 : 1), permanent);
    return true;
  }
  function discard(d, p, c) {
    if (d.removeFrom(d.P(p).hand, c)) d.toGY(c, '从手牌送墓');
  }

  // 每次查询均从当前局面重建，避免 AI 副本复用实战中的卡牌引用。
  function actions(d, p, resolving) {
    const pl = d.P(p), o = d.opp(p), mine = d.faceUpMonsters(p), opp = d.faceUpMonsters(o);
    const empty = !d.allMonsters(p).length, room = d.freeZone(p) >= 0;
    const all = mine.concat(opp), out = [];
    const lots = test => pl.hand.concat(pl.deck).filter(x => summonable(x) && test(x));
    const canCrimson = pl.otherSynchroTurn !== d.turn;
    const add = (card, label, run, slot = 0) => {
      if (slot && resolving !== card && !available(d, p, card, slot)) return;
      out.push({ card, label, key: 'g:tuner:' + slot, desc: card.def.text, run, slot });
    };
    const mirror = c => {
      if (room && opp.some(synchro) && !mine.some(synchro))
        add(c, '特殊召唤（离场除外）', () => summon(d, p, c, { banish: true }), 1);
    };
    const symphonicBoost = (c, grave) => {
      const targets = (grave ? mine : all).filter(symphonic);
      if (!targets.length || !pl.hand.length || c.used.waveBoost) return;
      add(c, '按手牌数提升等级', async () => {
        const x = await pick(d, p, '提升音响战士的等级', targets);
        if (grave) banish(d, c); else c.used.waveBoost = true;
        setLevel(d, x, d.level(x) + pl.hand.length);
      });
    };
    for (const c of pl.hand) {
      const special = (ok, once = false, opts) => {
        if (ok && room) add(c, '从手牌特殊召唤', () => summon(d, p, c, opts), once ? 1 : 0);
      };
      switch (c.id) {
        case 'p3233859': special(mine.some(x => x.id !== c.id && d.level(x) === 3), true, { pos: 'def' }); break;
        case 'p77152542': special(mine.some(x => bw(x) && x.id !== c.id), true); break;
        case 'p13761956': if (mine.some(x => x.def.attr === '火')) add(c, '送墓使炎属性攻击力 +400', async () => {
          const t = await pick(d, p, '强化炎属性怪兽', mine.filter(x => x.def.attr === '火'));
          discard(d, p, c); t.atkMod += 400;
        }); break;
        case 'p66378485': special(d.P(o).gy.length <= 3 && mine.some(x => flame(x) && x.id !== c.id)); break;
        case 'p64034255': if (mine.length) add(c, '返回己方怪兽并特召', async () => {
          const t = await pick(d, p, '返回手牌的怪兽', mine, 'discard');
          await d.gBounce(t);
          await summon(d, p, c, { banish: true, bonus: t.def.attr === '风' ? 500 : 0 });
        }); break;
        case 'p54320860': special(pl.hand.length === 1, true); break;
        case 'p11069680': if (pl.hand.some(tuner) && pl.deck.some(synchron)) add(c, '丢弃自身与调整，检索同调士', async () => {
          const t = await pick(d, p, '丢弃 1 只调整', pl.hand.filter(tuner), 'discard');
          discard(d, p, c); discard(d, p, t);
          await take(d, p, c, pl.deck, synchron, false);
        }, 1); break;
        case 'p73218792': special(pl.extra.some(x => synchro(x) && /战士|星尘/.test(x.def.name)), true); break;
        case 'p34492631': special(opp.some(x => d.level(x) >= 5)); break;
        case 'p41788781': special(empty && opp.some(synchro)); break;
        case 'p91011603': special(mine.some(x => nordic(x) || x.def.arch === 'Aesir'), true); break;
        case 'p40159926': mirror(c); break;
        case 'p77360173': special(all.some(synchro), true); break;
        case 'p34761841': if (empty && canCrimson) add(c, '特殊召唤（仅限暗龙同调）', async () => {
          pl.crimsonTurn = d.turn; await summon(d, p, c);
        }, 1); break;
        case 'p98396890': special(all.some(x => x.def.attr === '暗' && d.level(x) >= 5), true); break;
        case 'p5780210': special(mine.some(x => synchro(x) && d.level(x) >= 8)); break;
        case 'p15310033': if (empty && d.allMonsters(o).length && !pl.unknownUsed) add(c, '特殊召唤（决斗限 1 次）', async () => {
          pl.unknownUsed = true; await summon(d, p, c);
        }); break;
        case 'p30348744': special(!empty && d.allMonsters(p).every(x => x.faceUp && tg(x)), true); break;
        case 'p48633301': special(mine.some(tg), true); break;
        case 'p94350039': if (room && mine.some(tg)) add(c, '特召并降低 T.G. 攻击力', async () => {
          const t = await pick(d, p, '选择攻击力下降 1000 的 T.G.', mine.filter(tg), 'discard');
          await summon(d, p, c);
          if (d.controllerOf(t) === p) t.atkMod -= 1000;
        }, 1); break;
        case 'p42024143': special(empty && pl.gy.filter(saber).length >= 2); break;
      }
    }

    for (const c of pl.gy) {
      switch (c.id) {
        case 'p33420078': case 'p9742784': if (room && pl.hand.length) {
          const jet = c.id === 'p9742784';
          add(c, jet ? '送墓 1 张手牌，复活自身' : '放回 1 张手牌，复活自身', async () => {
            const t = await pick(d, p, jet ? '送墓 1 张手牌' : '放回卡组顶', pl.hand, 'discard');
            if (jet) discard(d, p, t);
            else if (d.removeFrom(pl.hand, t)) pl.deck.unshift(t);
            await summon(d, p, c, { banish: true });
          }, jet ? 1 : 0);
        } break;
        case 'p14785765': {
          const list = mine.concat(room ? pl.st.filter(x => x?.faceUp) : []);
          if (!pl.zephyrosUsed && list.length) add(c, '返回表侧卡，复活自身', async () => {
            const t = await pick(d, p, '返回己方表侧卡', list, 'discard');
            if (!t || d.controllerOf(t) !== p) return;
            pl.zephyrosUsed = true; await d.gBounce(t); await summon(d, p, c);
            if (d.zoneOf(c)) await d.hurt(p, 400, c.def.name);
          });
          break;
        }
        case 'p7459919': {
          const list = lots(x => bw(x) && x.def.level >= 5);
          if (room && list.length) add(c, '除外并特召高星黑羽', async () => {
            banish(d, c);
            const x = await recruit(d, p, c, list, {}, false);
            if (x && d.zoneOf(x)) await d.hurt(p, d.atk(x), c.def.name);
          }, 1);
          break;
        }
        case 'p53246495': {
          const dark = x => monster(x) && x.def.attr === '暗';
          if (!pl.hand.length && mine.some(dark) && pl.gy.some(dark)) add(c, '赋予暗属性直接攻击', async () => {
            banish(d, await pick(d, p, '除外 1 只暗属性怪兽', pl.gy.filter(dark), 'discard'));
            const t = await pick(d, p, '选择可直接攻击的怪兽', mine.filter(dark)); t.used.waveDirect = true;
          }, 1);
          break;
        }
        case 'p40159926': mirror(c); break;
        case 'p60832978': if (mine.some(x => x.def.race === '恶魔')) add(c, '除外，使恶魔族视为调整', async () => {
          banish(d, c);
          const t = await pick(d, p, '选择视为调整的怪兽', mine.filter(x => x.def.race === '恶魔'));
          t.tunerTurn = d.turn;
        }, 2); break;
        case 'p2752099': if (pl.gy.some(x => x !== c && plant(x))) add(c, '除外并回收植物族', async () => {
          banish(d, c);
          const x = await take(d, p, c, pl.gy, plant, false);
          if (x && x.def.level >= 7) mill(d, p, await pick(d, p, '再送墓 1 只植物族？', pl.deck.filter(plant), 'discard', true));
        }, 1); break;
        case 'p68933343': symphonicBoost(c, true); break;
        case 'p11234702': if (mine.some(tg)) add(c, '除外并调整 T.G. 等级', async () => {
          banish(d, c); await tune(d, p, c, mine.filter(tg));
        }, 2); break;
      }
    }

    for (const c of mine) {
      if (c.negTurn === d.turn) continue;
      const other = mine.filter(x => x !== c);
      switch (c.id) {
        case 'p66457407': case 'p36442179': case 'p40159926': {
          const list = c.id === 'p66457407' ? all.filter(x => x !== c && plant(x)) : c.id === 'p36442179' ? all.filter(synchro) : opp;
          if (!c.used.waveCopy && list.length) add(c, c.id === 'p36442179' ? '复制攻击力' : '复制等级', async () => {
            const t = await pick(d, p, '选择复制对象', list, 'equip');
            c.used.waveCopy = true;
            if (c.id === 'p36442179') c.tempAtk += d.atk(t) - d.atk(c);
            else if (c.id === 'p40159926') c.used.waveMaterial = t.def.level;
            else setLevel(d, c, d.level(t));
          });
          break;
        }
        case 'p54326448': if (!c.used.waveFlame && mine.some(x => x.def.race === '炎') && all.some(flame)) add(c, '解放炎族，强化炎狱', async () => {
          const t = await pick(d, p, '解放 1 只炎族', mine.filter(x => x.def.race === '炎'), 'discard');
          c.used.waveFlame = true; d.toGY(t, '被解放');
          for (const x of both(d).filter(flame)) x.tempAtk += 800;
        }); break;
        case 'p57869175': {
          const costs = t => pl.hand.concat(pl.gy, mine).filter(x => x !== t && x.def.race === '魔法师');
          const targets = mine.filter(x => fortune(x) && costs(x).length);
          if (targets.length) add(c, '除外魔法师族，调整命运女郎等级', async () => {
            const t = await pick(d, p, '选择命运女郎', targets);
            const list = costs(t);
            const selected = await d.choose(p, { kind: 'discard', prompt: '选择除外的魔法师族', min: 1, max: list.length,
              options: list.map(card => ({ card, value: card.uid, label: card.def.name })) });
            const chosen = list.filter(x => selected.includes(x.uid));
            if (!chosen.length) return;
            for (const x of chosen) banish(d, x);
            const down = d.level(t) > chosen.length && await d.yesNo(p, '降低等级？选择否将提升等级。');
            setLevel(d, t, d.level(t) + (down ? -1 : 1) * chosen.length);
          }, 3);
          break;
        }
        case 'p25935625': {
          const zeroDef = x => yang(x) && x.def.def === 0 && summonable(x);
          const list = pl.deck.filter(x => yang(x) && x.def.atk === 0 && summonable(x) && pl.deck.some(y => y !== x && zeroDef(y)));
          const payment = pl.hand.filter(x => x.def.arch === 'Yang Zing');
          if (d.allMonsters(p).length === 1 && list.length && payment.length >= 2) add(c, '送墓 2 张龙星并特召 2 只龙星', async () => {
            const first = await pick(d, p, '送墓第 1 张龙星', payment, 'discard');
            const second = await pick(d, p, '送墓第 2 张龙星', payment.filter(x => x !== first), 'discard');
            discard(d, p, first); discard(d, p, second);
            await recruit(d, p, c, list, { expire: true }, false);
            await recruit(d, p, c, pl.deck.filter(zeroDef), { expire: true }, false);
          }, 1);
          break;
        }
        case 'p14425515': if (room && pl.hand.some(x => summonable(x) && x.def.race === '恶魔'))
          add(c, '特召手牌恶魔族', () => recruit(d, p, c, pl.hand.filter(x => x.def.race === '恶魔'), {}, false), 1); break;
        case 'p46435376': if (pl.hand.length) add(c, '丢弃全部手牌', () => {
          for (const x of pl.hand.slice()) discard(d, p, x);
        }, 1); break;
        case 'p49080532': if (!pl.hand.length && pl.deck.some(x => x.id === c.id)) add(c, '解放并特召最多 2 只甲虫', async () => {
          d.toGY(c, '被解放');
          await summon(d, p, pl.deck.find(x => x.id === c.id));
          const t = pl.deck.find(x => x.id === c.id);
          if (t && d.freeZone(p) >= 0 && await d.yesNo(p, '再特殊召唤 1 只甲虫？')) await summon(d, p, t);
        }); break;
        case 'p91215724': {
          const list = pl.deck.filter(x => x.id !== c.id && summonable(x) && (junk(x) || synchron(x)));
          if (list.length) add(c, '解放并守备特召废品或同调士', async () => {
            d.toGY(c, '被解放'); await recruit(d, p, c, list, { pos: 'def' }, false);
          }, 1);
          break;
        }
        case 'p43436049': if (c.summonKind === 'normal' && c.summonTurn === d.turn && all.length > 1)
          add(c, '解放并无效全场表侧怪兽', () => {
            d.toGY(c, '被解放'); for (const x of both(d)) x.negTurn = d.turn;
          }); break;
        case 'p73218792': {
          const targets = mine.filter(x => junk(x) && d.level(x) > 1);
          if (targets.length) add(c, '降低废品等级', async () => {
            const t = await pick(d, p, '降低等级', targets);
            const n = d.level(t) >= 3 && await d.yesNo(p, '降低 2 星？选择否将降低 1 星。') ? 2 : 1;
            setLevel(d, t, d.level(t) - n, true);
          }, 3);
          break;
        }
        case 'p95443805': if (!c.used.waveBounce && d.allMonsters(p).length > 1) add(c, '返回其他怪兽，攻击力 +500', async () => {
          const t = await pick(d, p, '返回己方怪兽', d.allMonsters(p).filter(x => x !== c), 'discard');
          if (!t || d.controllerOf(t) !== p || !live(d, c)) return;
          c.used.waveBounce = true; await d.gBounce(t); c.tempAtk += 500;
        }); break;
        case 'p45593005': if (c.pos === 'atk' && !c.used.waveMagnet && other.length === 2 && other.every(x => x.pos === 'atk'))
          add(c, '集中另 2 只怪兽的攻击力', () => {
            c.used.waveMagnet = true; pl.waveMagnet = d.turn; pl.magnetUid = c.uid;
            c.tempAtk += other.reduce((n, x) => n + d.atk(x), 0);
          }); break;
        case 'p10591919': {
          const list = pl.hand.filter(x => morph(x) && x.def.level === 4 && summonable(x));
          if (room && list.length && c.pos === 'atk' && !c.used.waveScope) add(c, '特殊召唤 4 星变形斗士', async () => {
            c.used.waveScope = true; await recruit(d, p, c, list, { destroy: true }, false);
          });
          break;
        }
        case 'p57108202': {
          const atk = c.pos === 'atk', src = atk ? pl.gy : pl.hand, from = atk ? pl.deck : pl.gy;
          const same = x => y => morph(y) && y !== x && y.def.level === x.def.level;
          const list = src.filter(x => morph(x) && from.some(same(x)));
          if (list.length && !c.used['remote' + c.pos]) add(c, atk ? '除外并检索同等级变形斗士' : '回收同等级变形斗士', async () => {
            const t = await pick(d, p, atk ? '除外墓地怪兽' : '将手牌送墓', list, 'discard');
            c.used['remote' + c.pos] = true;
            if (atk) banish(d, t); else discard(d, p, t);
            await take(d, p, c, from, same(t), false);
          });
          break;
        }
        case 'p66331855': if (!c.used['lighter' + c.pos]) add(c, c.pos === 'atk' ? '解放并造成 600 伤害' : '造成 300 伤害', async () => {
          const atk = c.pos === 'atk';
          c.used['lighter' + c.pos] = true;
          if (atk) d.toGY(await pick(d, p, '解放 1 只怪兽', d.allMonsters(p), 'discard'), '被解放');
          await d.hurt(o, atk ? 600 : 300, c.def.name);
        }); break;
        case 'p65626958': {
          const test = x => nordic(x) && x.id !== c.id;
          if (pl.gy.some(test)) add(c, '回收极星怪兽', () => take(d, p, c, pl.gy, test, false), 2);
          break;
        }
        case 'p61777313': {
          const list = pl.deck.filter(x => nordic(x) && x.def.level !== d.level(c));
          if (!c.used.waveNordic && list.length) add(c, '送墓极星并复制等级', async () => {
            const x = await pick(d, p, '选择不同等级的极星怪兽', list, 'discard');
            c.used.waveNordic = true; mill(d, p, x); setLevel(d, c, x.def.level);
          });
          break;
        }
        case 'p34761841': {
          const candidates = () => lots(x => resonator(x) && x.id !== c.id);
          if (room && canCrimson && other.length === 1 && darkDragon(other[0]) && candidates().length)
            add(c, '特殊召唤最多 2 只共鸣者', async () => {
              pl.crimsonTurn = d.turn;
              await recruit(d, p, c, candidates(), {}, false);
              await recruit(d, p, c, candidates());
            }, 2);
          break;
        }
        case 'p92595825': if (other.some(plant)) add(c, '调整植物族等级', () => tune(d, p, c, other.filter(plant), true), 3); break;
        case 'p2752099': if (pl.deck.length) add(c, '解放抽 1 张', () => { d.toGY(c, '被解放'); d.draw(p); }, 1); break;
        case 'p68933343': symphonicBoost(c, false); break;
        case 'p48421595': if (other.length) add(c, '等级上升 2 星', async () => {
          const t = await pick(d, p, '提升另 1 只怪兽的等级', other); setLevel(d, t, d.level(t) + 2);
        }, 2); break;
        case 'p77392987': {
          const list = mine.filter(x => tg(x) && pl.deck.some(y => tg(y) && summonable(y) && y.id !== x.id));
          if (list.length) add(c, '解放 T.G.，特召另一种 T.G.', async () => {
            const t = await pick(d, p, '解放 1 只 T.G.', list, 'discard');
            d.toGY(t, '被解放'); await recruit(d, p, c, pl.deck.filter(x => tg(x) && x.id !== t.id), {}, false);
          }, 1);
          if (room && mine.some(x => tg(x) && x.def.race === '机械') && pl.gy.some(tg4))
            add(c, '守备复活 T.G.', () => recruit(d, p, c, pl.gy.filter(tg4), { pos: 'def', negate: true }, false), 2);
          break;
        }
      }
    }
    return out;
  }

  async function onSummon(d, p, c, normal) {
    const pl = d.P(p), mine = d.faceUpMonsters(p), o = d.opp(p);
    const targets = test => mine.filter(x => x !== c && test(x));
    const other = x => x.id !== c.id;
    const search = async (test, slot = 1) => {
      if (!available(d, p, c, slot)) return;
      const x = await take(d, p, c, pl.deck, test);
      if (x) mark(d, p, c, slot);
      return x;
    };
    const ss = async (list, opts) => {
      if (!available(d, p, c) || d.freeZone(p) < 0) return;
      const t = await pick(d, p, c.def.name + '：特殊召唤 1 只怪兽？', list.filter(summonable), 'revive', true);
      if (t) { mark(d, p, c); await summon(d, p, t, opts); }
    };
    switch (c.id) {
      case 'p36107810': if (!normal) for (let i = 0; i < 2; i++) {
        const t = await pick(d, p, '夜末巫师：除外对方墓地的卡？', d.P(o).gy, 'removal', true);
        if (!t) break;
        banish(d, t);
      } break;
      case 'p77152542': {
        const t = await pick(d, p, '将另一只黑羽的等级加给自身？', targets(bw), 'equip', true);
        if (t) setLevel(d, c, d.level(c) + d.level(t), true);
        break;
      }
      case 'p19462747': case 'p1006081':
        if (available(d, p, c) && await tune(d, p, c, c.id === 'p19462747' ? mine.filter(bw) : both(d).filter(junk), true, true)) mark(d, p, c);
        break;
      case 'p7459919': if (available(d, p, c)) {
        const t = await pick(d, p, '刻夜之佐达：返回 1 只怪兽？', d.allMonsters(o).concat(d.allMonsters(p)), 'removal', true);
        if (t) { mark(d, p, c); await d.gBounce(t); }
      } break;
      case 'p73218792': await search(x => other(x) && junk(x), 2); break;
      case 'p65626958': await ss(pl.hand.filter(nordic)); break;
      case 'p40666140': if (normal && d.freeZone(p) >= 0) {
        const list = pl.hand.filter(x => nordic(x) && summonable(x));
        const t = await pick(d, p, '光明精灵：选择等级上限', targets(x => list.some(y => y.def.level <= d.level(x))), 'equip', true);
        if (t) await recruit(d, p, c, list.filter(x => x.def.level <= d.level(t)), {}, false);
      } break;
      case 'p91011603': await search(x => /^Nordic Relic /.test(x.def.en), 2); break;
      case 'p60832978': {
        const t = await pick(d, p, '使 1 只怪兽本回合视为调整？', both(d), 'equip', true);
        if (t) t.tunerTurn = d.turn;
        break;
      }
      case 'p62991792': if (await search(x => other(x) && x.def.race === '恶魔' && x.def.level <= 4)) pl.darkOnly = d.turn; break;
      case 'p92595825': await ss(pl.gy.filter(x => x.def.en === 'Black Rose Dragon' || (plant(x) && x.def.level <= 4)), { negate: true }); break;
      case 'p93708824': await search(x => other(x) && /黑蔷薇龙/.test(x.def.official)); break;
      case 'p11234702': await ss(pl.gy.filter(x => other(x) && tg4(x)), { negate: true }); break;
    }
    if (normal && resonator(c)) {
      const wolf = pl.hand.find(x => x.id === 'p45313993');
      if (wolf && d.freeZone(p) >= 0 && await d.yesNo(p, '通常召唤共鸣者，特殊召唤红莲狼？')) await summon(d, p, wolf, { half: true });
    }
  }

  async function material(d, p, c, sc) {
    const pl = d.P(p);
    if (!sc || !pl.gy.includes(c)) return;
    switch (c.id) {
      case 'p3233859':
        if (available(d, p, c, 2) && d.zoneOf(sc) && await destroy(d, p, c, both(d).filter(x => d.atk(x) < d.atk(sc)))) mark(d, p, c, 2);
        break;
      case 'p5519829': if (d.zoneOf(sc) && pl.lp > 500 && await d.yesNo(p, '支付 500 LP，使同调怪兽本回合攻击力上升 1000？')) {
        pl.lp -= 500; sc.tempAtk += 1000;
      } break;
      case 'p9742784':
        if (available(d, p, c) && await take(d, p, c, pl.deck, x => monster(x) && junk(x))) mark(d, p, c);
        break;
      case 'p11069680':
        if (available(d, p, c, 2) && await recruit(d, p, c, pl.gy.filter(tuner), { pos: 'def', negate: true })) mark(d, p, c, 2);
        break;
      case 'p25652655': {
        const t = await pick(d, p, '变换同步士：改变对方怪兽的表示形式', d.allMonsters(d.opp(p)), 'removal');
        if (t) { t.faceUp = true; t.pos = t.pos === 'atk' ? 'def' : 'atk'; }
        break;
      }
      case 'p48421595':
        if (sc.def.attr === '风' && available(d, p, c, 3) && await recruit(d, p, c, pl.deck.filter(x => plant(x) && x.def.level === 1))) mark(d, p, c, 3);
        break;
      case 'p40348946': if (sc.def.race === '龙' && d.zoneOf(sc)) { sc.atkMod += 800; sc.used.tunerBanish = true; } break;
      case 'p52840598': if (d.zoneOf(sc)) { sc.tempAtk += 600; sc.negTurn = d.turn; } break;
    }
  }

  // toGY 是同步入口。只记录卡片上的标记，等当次动作完成或进入素材、破坏时点再询问。
  async function sent(d) {
    for (const pl of d.players) for (const c of pl.gy.slice()) {
      if (!c.waveSent || d.over()) continue;
      c.waveSent = false;
      const p = pl.idx;
      if (c.id === 'p77360173') await take(d, p, c, pl.gy, x => x.id !== c.id && resonator(x));
      if (c.id === 'p98396890' && available(d, p, c, 2) && await take(d, p, c, pl.deck, x => !monster(x) && /红莲魔龙/.test(x.def.official)))
        mark(d, p, c, 2);
      if (c.id === 'p46435376' && d.handZero(p) && available(d, p, c, 2)) {
        const t = await pick(d, p, '无限狱贤者：从卡组将 1 只永火怪兽送墓？', pl.deck.filter(x => monster(x) && d.isInf(x)), 'discard', true);
        if (t) { mark(d, p, c, 2); mill(d, p, t); }
      }
    }
  }
  async function end(d) {
    await sent(d);
    for (const pl of d.players) {
      const p = pl.idx;
      for (const c of d.allMonsters(p)) {
        if (d.over()) return;
        if (c.used.tunerDestroy) await d.kill(c, '显微镜的结束阶段效果破坏');
        if (c.used.tunerBanish) banish(d, c);
      }
      for (const c of pl.gy.slice()) {
        if (d.over() || c.waveEnd !== d.turn) continue;
        c.waveEnd = -1;
        switch (c.id) {
          case 'p55610595':
            if (available(d, p, c) && await take(d, p, c, pl.deck, x => bw(x) && x.id !== c.id)) mark(d, p, c);
            break;
          case 'p19462747': await d.hurt(p, 1000, c.def.name); break;
          case 'p31383545': await take(d, p, c, pl.deck, saber); break;
          case 'p48633301': await take(d, p, c, pl.deck, x => tg(x) && x.id !== c.id); break;
        }
      }
    }
  }

  function install(Duel) {
    const D = Duel.prototype;
    const base = Object.fromEntries(Object.getOwnPropertyNames(D).map(key => [key, D[key]]));
    D.gIgnitions = function (p) {
      const old = base.gIgnitions.call(this, p);
      if (p !== this.current || this.phase !== 'main' || this.over()) return old;
      const pl = this.P(p);
      if (![pl.hand, pl.monsters, pl.gy].some(zone => zone.some(c => c && rules[c.id]))) return old;
      return old.concat(actions(this, p).map(({ card, key, label, desc }) => ({ card, key, label, desc })));
    };
    D.gIgnite = async function (p, c, key) {
      if (!key.startsWith('g:tuner:')) return base.gIgnite.call(this, p, c, key);
      const action = actions(this, p).find(x => x.card === c && x.key === key);
      if (!action || this.current !== p || this.phase !== 'main' || this.over()) return { ok: false, err: '现在不能发动' };
      if (action.slot) mark(this, p, c, action.slot);
      this.log('✦ ' + c.def.name + '：' + action.label);
      const pl = this.P(p), origin = [pl.hand, pl.gy, pl.monsters].find(zone => zone.includes(c));
      await this.chainRun({ p, card: c, kind: 'monster', name: c.def.name, acts: [], resolve: async () => {
        // 连锁可能已改变区域、丢弃手牌、占满位置或移走唯一对象。重查合法性时跳过本次已登记的同名次数。
        if (!origin?.includes(c) || this.over()) return;
        const current = actions(this, p, c).find(x => x.card === c && x.key === key && x.label === action.label);
        if (!current) { this.log(c.def.name + '：结算条件已不满足'); return; }
        await this.effectFx(c, current.label);
        await current.run();
      } });
      await sent(this);
      this.changed();
      return { ok: true };
    };
    D.resetCard = function (c) {
      base.resetCard.call(this, c);
      c.waveEnd = -1; c.waveSent = c.waveKnight = c.waveSafe = false;
    };
    D.gBounce = async function (c) {
      if (!c || !this.zoneOf(c)) return;
      if (c.banishLeave) { banish(this, c); return; }
      return base.gBounce.call(this, c);
    };
    D.toGY = function (c, why) {
      const field = this.zoneOf(c);
      const result = base.toGY.call(this, c, why);
      if (field && this.P(c.owner).gy.includes(c)) {
        if (['p55610595', 'p19462747', 'p31383545'].includes(c.id)) c.waveEnd = this.turn;
        if (['p77360173', 'p98396890', 'p46435376'].includes(c.id)) c.waveSent = true;
      }
      return result;
    };
    D.gTrig = async function (c, on, ctx) {
      const result = await base.gTrig.call(this, c, on, ctx);
      if (this.over()) return result;
      if (on === 'synMat' && ctx?.synchro) {
        if (c.id === 'p34492631') ctx.synchro.waveSafe = true;
        await material(this, c.owner, c, ctx.synchro);
      }
      if (on === 'synchro' && !darkDragon(c)) this.P(c.owner).otherSynchroTurn = this.turn;
      if (on === 'synMat' || on === 'died') await sent(this);
      if (on === 'summonAny' && live(this, c)) await onSummon(this, this.controllerOf(c), c, c.summonKind === 'normal');
      return result;
    };
    D.gOnSummonTraps = async function (o, c, how) {
      if (c.waveSafe) { c.waveSafe = false; return; }
      return base.gOnSummonTraps.call(this, o, c, how);
    };
    D.gWindow = async function (p, ctx) {
      const result = await base.gWindow.call(this, p, ctx);
      if (ctx.event === 'end' && !this.over()) await end(this);
      return result;
    };
    D.gStandby = async function (p) {
      await base.gStandby.call(this, p);
      const o = this.opp(p);
      for (const c of face(this, p, 'p57869175')) if (this.level(c) < 12) setLevel(this, c, this.level(c) + 1, true);
      for (const c of face(this, o, 'p23093604')) if (c.pos === 'def') await this.hurt(o, 1000, c.def.name);
    };
    D.level = function (c) {
      if (c.def.mtype === 'xyz') return 0;
      if (c.id === 'p10591919' && c.pos === 'def' && live(this, c)) return 4;
      const n = base.level.call(this, c);
      return c.used?.waveDelta ? Math.max(1, n + c.used.waveDelta) : n;
    };
    D.materialLevel = function (c, sc) {
      return c.used?.waveMaterial || base.materialLevel.call(this, c, sc);
    };
    D.synchroCombos = function (p, sc) {
      if (this.P(p).crimsonTurn === this.turn && !darkDragon(sc)) return [];
      return base.synchroCombos.call(this, p, sc).filter(set => set.every(c => {
        if (c.negTurn === this.turn) return true;
        if (c.id === 'p41902352') return c.summonKind !== 'special';
        if (c.id === 'p55610595') return bw(sc);
        if (c.id === 'p61777313') return set.every(nordic);
        return true;
      }));
    };
    D.gAtkBonus = function (c, stat) {
      let n = base.gAtkBonus.call(this, c, stat);
      if (!c.faceUp || c.zeroTurn === this.turn) return n;
      const p = this.controllerOf(c);
      if (p == null) return n;
      if (c.id === 'p57869175' && c.negTurn !== this.turn) n += this.level(c) * 200;
      if (morph(c)) {
        const atk = stat === 'atk';
        n += face(this, p, 'p55119278').filter(x => x.pos === (atk ? 'atk' : 'def')).length * (atk ? 800 : 1000);
      }
      if (stat !== 'atk') return n;
      if (synchro(c)) n += 600 * face(this, p, 'p53623827').length;
      if (plant(c) && this.faceUpMonsters(p).some(synchro)) n += 1000 * face(this, p, 'p92595825').length;
      if (c.id === 'p95621257' && c.negTurn !== this.turn && this.faceUpMonsters(p).some(arch('Ally of Justice'))) n += 400;
      return n;
    };

    D.gHas = function (c, type) {
      if (c?.faceUp && c.negTurn !== this.turn) {
        if (type === 'twice' && c.id === 'p92720564' && c.pos === 'atk') return true;
        if (type === 'noBattleDestroy' && c.id === 'p23093604') return true;
        if (type === 'direct') {
          const p = this.controllerOf(c);
          if (p != null && (c.used.waveDirect || c.id === 'p30348744' || (c.id === 'p18724123' && this.handZero(p))
            || (c.id === 'p90311614' && this.faceUpMonsters(p).every(x => this.level(x) > 0 && this.level(x) <= 2))
            || (morph(c) && face(this, p, 'p48381268').some(x => x.pos === 'atk')))) return true;
        }
      }
      return base.gHas.call(this, c, type);
    };
    D.canAttack = function (p, c) {
      if (!base.canAttack.call(this, p, c)) return false;
      const pl = this.P(p);
      return (pl.waveMagnet !== this.turn || c.uid === pl.magnetUid) && !face(this, p, 'p45593005').some(x => x.pos === 'def');
    };
    D.attackTargets = function (p, c) {
      let list = base.attackTargets.call(this, p, c);
      if (!list.length) return list;
      const opp = this.faceUpMonsters(this.opp(p));
      const guards = opp.filter(x => x.negTurn !== this.turn && ((x.id === 'p29947751' && x.pos === 'def') || (x.id === 'p2250266' && x.pos === 'atk')));
      if (guards.length) list = list.filter(uid => uid === 'direct' || guards.every(x => x.uid === uid));
      if (c.id === 'p29947751' && c.negTurn !== this.turn && opp.length) {
        const max = Math.max(...opp.map(x => this.atk(x)));
        list = list.filter(uid => opp.some(x => x.uid === uid && this.atk(x) === max));
      }
      return list;
    };
    D.attackTrapWindow = async function (p, a, t) {
      const o = this.opp(p), pl = this.P(o);
      const cancel = c => { this.log(c.def.name + ' 无效了攻击'); return { negated: true, noDamage: false }; };
      if (live(this, t)) {
        if (t.id === 'p59575539' && pl.lp > 800 && await this.yesNo(o, '天眼通：支付 800 LP 无效攻击？')) {
          pl.lp -= 800; return cancel(t);
        }
        if (t.id === 'p50604950') {
          const x = await pick(this, o, '加拉哈德：解放其他军刀无效攻击？', this.faceUpMonsters(o).filter(x => x !== t && saber(x)), 'discard', true);
          if (x) { this.toGY(x, '被解放'); await sent(this); return cancel(t); }
        }
      }
      for (const c of face(this, o, 'p78422252')) if (!c.waveKnight && await this.yesNo(o, '佛兰姆骑士：无效这次攻击？')) {
        c.waveKnight = true; return cancel(c);
      }
      if (t?.faceUp && morph(t)) for (const c of face(this, o, 'p92720564')) {
        if (c.pos === 'def' && !c.used.waveCancel && await this.yesNo(o, '收录机：无效这次攻击？')) {
          c.used.waveCancel = true; return cancel(c);
        }
      }
      if (a.id === 'p67270095' && live(this, a) && t?.pos === 'atk' && await this.yesNo(p, '涡轮同步士：使攻击对象变为守备？')) t.pos = 'def';
      return base.attackTrapWindow.call(this, p, a, t);
    };
    D.battleIndestructible = function (c, vs) {
      if (live(this, c) && ((c.id === 'p30276969' && this.level(vs) >= 4) || (c.id === 'p2250266' && c.pos === 'def'))) return true;
      if (morph(c) && face(this, this.controllerOf(c), 'p48381268').some(x => x !== c && x.pos === 'def')) return true;
      return base.battleIndestructible.call(this, c, vs);
    };
    D.hurt = async function (p, n, why) {
      if (n > 0 && this.P(p).mistralTurn === this.turn && /^(战斗|反弹|贯通)$| 直接攻击$/.test(why)) {
        this.P(p).mistralTurn = -1; this.log('银盾的密斯特拉尔：本次战斗伤害为 0'); return 0;
      }
      return base.hurt.call(this, p, n, why);
    };
    D.kill = async function (c, why, style) {
      const p = c && this.controllerOf(c);
      if (p == null || style === 'tribute' || /解放/.test(why)) return base.kill.call(this, c, why, style);
      const pl = this.P(p), battle = /战斗|同归于尽/.test(why);
      if (c.id === 'p77087109' && live(this, c) && c.pos === 'def' && !c.used.waveClock) {
        c.used.waveClock = true; this.log('时钟共鸣者免于破坏'); return;
      }
      if (monster(c) && this.isInf(c) && this.handZero(p)) {
        const bishop = pl.gy.find(x => x.id === 'p54320860');
        if (bishop && await this.yesNo(p, '除外无限狱主教代替破坏？')) { banish(this, bishop); return; }
      }
      const chiwen = yang(c) && pl.gy.find(x => x.id === 'p61488417');
      const allies = saber(c) && battle ? pl.gy.filter(x => x.id === 'p96099959') : [];
      await base.kill.call(this, c, why, style);
      if (this.over() || !this.P(c.owner).gy.includes(c)) return;
      if (['p61488417', 'p25935625'].includes(c.id) && available(this, p, c) && this.freeZone(p) >= 0) {
        const t = await pick(this, p, '从卡组特殊召唤另 1 种龙星？', pl.deck.filter(x => yang(x) && summonable(x) && x.id !== c.id), 'revive', true);
        if (t) { mark(this, p, c); await summon(this, p, t); }
      }
      if (chiwen && available(this, p, chiwen) && this.freeZone(p) >= 0 && await this.yesNo(p, '龙星被破坏，复活光龙星？')) {
        mark(this, p, chiwen); await summon(this, p, chiwen, { banish: true });
      }
      if (c.id === 'p46710683') pl.mistralTurn = this.turn;
      if (c.id === 'p48633301') c.waveEnd = this.turn;
      if (c.id === 'p2377034') {
        if (battle) {
          const t = await pick(this, p, '除外对方墓地 1 张卡', this.P(this.opp(p)).gy, 'removal');
          if (t) banish(this, t);
        } else await take(this, p, c, pl.gy, x => x.id !== c.id && x.def.attr === '火' && x.def.def <= 200, false);
      }
      if (battle && c.id === 'p88845345') await take(this, p, c, pl.banished, x => ['兽', '兽战士', '鸟兽'].includes(x.def.race) && x.def.level <= 3);
      if (battle && saber(c)) {
        for (const side of this.players) for (const x of face(this, side.idx, 'p53100061')) if (this.draw(side.idx)) this.log(x.def.name + '：抽 1 张卡');
        for (const x of allies) if (pl.lp > 500 && this.freeZone(p) >= 0 && await this.yesNo(p, '支付 500 LP 复活帕罗姆罗？')) {
          pl.lp -= 500; await summon(this, p, x);
        }
      }
    };
    D.beforeMonsterDamage = async function (a, t, wasDef) {
      if (await base.beforeMonsterDamage.call(this, a, t, wasDef)) return true;
      for (const [c, x] of [[a, t], [t, a]]) {
        if (c.id === 'p38562933' && live(this, c) && x.faceUp && this.defv(x) <= this.atk(c)) {
          const owner = this.controllerOf(c);
          if (!(await this.destroyNegated(owner, c.def.name, c, 1))) await this.kill(x, '被空风的吉恩破坏');
          return true;
        }
      }
      return false;
    };
    D.duelBonus = function (c, vs, attacking) {
      const bonus = c.id === 'p50604950' && c.negTurn !== this.turn ? (attacking ? 300 : -500) : 0;
      return base.duelBonus.call(this, c, vs, attacking) + bonus;
    };
    D.resolveBattle = async function (p, a, t, res) {
      const wasDef = t.pos === 'def', old = a.presetPierce;
      if (wasDef && a.def.race === '战士' && face(this, p, 'p56286179').length) a.presetPierce = true;
      try { await base.resolveBattle.call(this, p, a, t, res); }
      finally { if (this.zoneOf(a)) a.presetPierce = old; }
      if (!this.over() && wasDef && a.id === 'p78422252' && live(this, a) && this.P(t.owner).gy.includes(t))
        await recruit(this, p, a, this.P(p).gy.filter(x => saber(x) && x.def.level <= 4));
    };
    D.gAfterBattle = async function (p, a, t, info) {
      await base.gAfterBattle.call(this, p, a, t, info);
      if (this.over()) return;
      const o = this.opp(p), pl = this.P(o);
      if (info.counter > 0) {
        if (t.id === 'p36750412' && live(this, t)) t.atkMod += 200;
        if (a.id === 'p67270095' && !info.negA)
          await recruit(this, p, a, this.P(p).hand.filter(x => x.def.atk <= info.counter));
      }
      if (info.dealt > 0) {
        if (a.id === 'p36750412' && live(this, a)) a.atkMod += 200;
        if (!t && a.id === 'p90508760' && live(this, a) && pl.hand.length)
          discard(this, o, pl.hand[Math.floor(this.rand() * pl.hand.length)]);
        if (a.def.race === '战士' && a.presetPierce) for (const c of face(this, p, 'p56286179')) {
          if (!c.used.waveDraw && await this.yesNo(p, '钻头同步士：抽 1 张卡？')) { c.used.waveDraw = true; this.draw(p); }
        }
      }
      for (const [side, source, n] of [[p, a, info.dealt], [o, t, info.counter]]) {
        if (!n || !source || !tg(source)) continue;
        for (const c of face(this, side, 'p30348744')) {
          if (available(this, side, c, 3) && await destroy(this, side, c, this.allMonsters(this.opp(side)))) mark(this, side, c, 3);
        }
      }
      if (!t || this.over()) return;
      if (a.id === 'p26993374' && info.tDestroyed && live(this, a) && this.P(t.owner).gy.includes(t) && await this.yesNo(p, '解放乌鲁兹，使战斗对手返回卡组顶？')) {
        this.toGY(a, '被解放');
        const owner = this.P(t.owner); this.removeFrom(owner.gy, t);
        if (synchro(t)) { t.faceUp = true; owner.extra.push(t); } else owner.deck.unshift(t);
      }
      if (t.id === 'p2250266' && live(this, t) && t.pos === 'def') {
        const x = await pick(this, o, '选择转为守备的怪兽', this.faceUpMonsters(p).filter(x => x.pos === 'atk'), 'removal');
        if (x) x.pos = 'def';
        t.pos = 'atk';
      }
      for (const [c, x, dead] of [[a, t, info.aDestroyed], [t, a, info.tDestroyed]]) {
        if (c.id === 'p2250266' && dead && this.zoneOf(x)) x.atkMod -= 300;
        if (c.id === 'p22837504' && live(this, c) && this.zoneOf(x)) await this.gBounce(x);
      }
    };
  }

  const api = { configure, install };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WaveTuners = api;
})(globalThis);
