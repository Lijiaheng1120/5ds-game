'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { CARDS } = require('../src/cards');
const { Duel } = require('../src/engine');
const { setup } = require('../src/tutorial');
const Wave = require('../src/wave-tuners');

const controller = { choose(_d, _p, req) {
  if (req.kind === 'chainResp' || req.kind === 'summonTrap') return [];
  return req.options.slice(0, 1).map(o => o.value);
} };
async function game(a = {}, b = {}) {
  const players = [a, b];
  const decks = players.map((cfg, i) => {
    const cards = [...cfg.hand || [], ...cfg.gy || [], ...cfg.deck || [], ...cfg.monsters || [], ...cfg.st || []].map(x => x.id || x);
    const main = cards.filter(id => CARDS[id].mtype !== 'synchro');
    const extra = cards.filter(id => CARDS[id].mtype === 'synchro').concat(cfg.extra || []);
    const fill = Object.values(CARDS).filter(c => !c.pool && c.kind !== 'monster' && !cards.includes(c.id)).flatMap(c => [c.id, c.id, c.id]);
    return { name: '玩家' + i, main: main.concat(fill).slice(0, 20), extra };
  });
  const d = new Duel({ decks, first: 0, shuffle: false, seed: 123, controllers: [controller, controller], setup: setup({ players }) });
  await d.start();
  return d;
}
const field = (d, id, p = 0) => d.allMonsters(p).find(x => x.id === id);
const has = (list, id) => list.some(x => x.id === id);
const can = (d, id, label = '') => d.ignitions(0).find(ig => ig.card.id === id && ig.label.includes(label));
async function activate(d, id, label) {
  const action = can(d, id, label);
  assert.ok(action, CARDS[id].name + ' 应可发动');
  assert.ok((await d.ignite(0, action.card.uid, action.key)).ok);
}
async function normal(d, id) {
  const c = d.P(0).hand.find(x => x.id === id);
  assert.ok(c, id + ' 应在手牌');
  assert.ok((await d.normalSummon(0, c.uid)).ok);
  return c;
}
async function synchro(d, id, ids) {
  const sc = d.P(0).extra.find(x => x.id === id);
  const result = await d.synchroSummon(0, sc.uid, ids.map(x => field(d, x).uid));
  assert.ok(result.ok, result.err);
  return sc;
}
async function battle(d, id, target) {
  d.turn = 2; d.phase = 'battle';
  const result = await d.attack(0, field(d, id).uid, target ? field(d, target, 1).uid : 'direct');
  assert.ok(result.ok, result.err);
}

test('只更新未实装的效果怪兽，保留卡池原文，重复配置不覆盖既有规则', () => {
  const keep = { mtype: 'effect', impl: 'full', text: '原效果' };
  const other = { mtype: 'synchro', impl: 'none' };
  const pending = { mtype: 'effect', impl: 'partial', official: '原文', notes: ['旧注释'] };
  Wave.configure({ 'p9742784': keep, 'p11069680': other, 'p77152542': pending });
  assert.equal(keep.text, '原效果');
  assert.equal(other.impl, 'none');
  assert.equal(pending.impl, 'custom');
  assert.equal(pending.official, '原文');
  assert.deepEqual(pending.notes, []);
  assert.equal(pending.short, pending.text);
  assert.match(CARDS['p9742784'].official, /同调素材/);
});

test('废品转换者检索同调士，通常召唤复活，调和后再守备复活调整', async () => {
  const d = await game({ hand: ['p11069680', 'p9742784'], deck: ['junk_synchron'], extra: ['junk_warrior'] });
  await activate(d, 'p11069680');
  assert.ok(has(d.P(0).hand, 'junk_synchron'));
  await normal(d, 'junk_synchron');
  const sc = await synchro(d, 'junk_warrior', ['junk_synchron', 'p11069680']);
  assert.equal(d.controllerOf(sc), 0);
  const revived = field(d, 'p9742784');
  assert.equal(revived.pos, 'def');
  assert.equal(revived.negTurn, d.turn);
});

test('喷气同步士的墓地复活和素材检索共用一次限制，离场除外', async () => {
  const d = await game({ hand: ['speed_warrior'], gy: ['p9742784'], monsters: ['max_warrior'], deck: ['p11069680'], extra: ['catastor'] });
  await activate(d, 'p9742784');
  await synchro(d, 'catastor', ['p9742784', 'max_warrior']);
  assert.ok(has(d.P(0).banished, 'p9742784'));
  assert.equal(d.P(0).hand.length, 0);
  const x = await game({ monsters: ['p9742784', 'max_warrior'], deck: ['p11069680'], extra: ['catastor'] });
  await synchro(x, 'catastor', ['p9742784', 'max_warrior']);
  assert.ok(has(x.P(0).hand, 'p11069680'));
  assert.ok(!can(x, 'p9742784'));
});

test('未知同步士只可空场后手登场一次，AI 推演不会污染实战', async () => {
  const d = await game({ hand: ['p15310033', 'p15310033'] }, { monsters: ['max_warrior'] });
  const sim = d.clone();
  await activate(sim, 'p15310033');
  assert.ok(can(d, 'p15310033'));
  await activate(d, 'p15310033');
  await d.gBounce(field(d, 'p15310033'));
  assert.ok(!can(d, 'p15310033'));
  await d.endTurn(); await d.endTurn();
  assert.ok(!can(d, 'p15310033'));
});

test('僵尸带菌者将手牌放回卡组顶，弹回时仍按离场除外', async () => {
  const d = await game({ gy: ['p33420078'], hand: ['max_warrior'] });
  await activate(d, 'p33420078');
  assert.equal(d.P(0).deck[0].id, 'max_warrior');
  await d.gBounce(field(d, 'p33420078'));
  assert.ok(has(d.P(0).banished, 'p33420078'));
  assert.equal(d.P(0).hand.length, 0);
});

test('黑羽沙尘特召加星，精锐返场支付 400，限制按卡名记录', async () => {
  const d = await game({ hand: ['p77152542', 'p77152542'], monsters: ['p55610595'], gy: ['p14785765'] });
  await activate(d, 'p77152542');
  assert.equal(d.level(field(d, 'p77152542')), 5);
  assert.ok(!can(d, 'p77152542'));
  await activate(d, 'p14785765');
  assert.equal(d.P(0).lp, 7600);
  assert.ok(has(d.P(0).hand, 'p55610595'));
  d.toGY(field(d, 'p14785765'));
  assert.ok(!can(d, 'p14785765'));
});

test('黑羽上弦只能同调黑羽，结束阶段检索不同名黑羽', async () => {
  const d = await game({ monsters: ['p55610595', 'p14785765'], deck: ['p77152542'], extra: ['p69031175', 'exploder'] });
  assert.deepEqual(d.synchroOptions(0).map(x => x.sc.id), ['p69031175']);
  await synchro(d, 'p69031175', ['p55610595', 'p14785765']);
  assert.equal(d.P(0).hand.length, 0);
  await d.endTurn();
  assert.ok(has(d.P(0).hand, 'p77152542'));
});

test('深红共鸣者自特召后限制额外，同调暗龙后可继续展开', async () => {
  const d = await game({ hand: ['p34761841'], deck: ['speed_warrior', 'p5780210', 'p77360173'], extra: ['red_dragon', 'stardust'] });
  await activate(d, 'p34761841');
  const c = d.P(0).deck.find(x => x.id === 'speed_warrior');
  d.removeFrom(d.P(0).deck, c); d.place(0, c, 'atk', 'special'); c.lvSet = 6;
  assert.deepEqual(d.synchroOptions(0).map(x => x.sc.id), ['red_dragon']);
  await synchro(d, 'red_dragon', ['p34761841', 'speed_warrior']);
  const x = await game({ monsters: [{ id: 'red_dragon', extra: true }, 'p34761841'], deck: ['p5780210', 'p77360173'] });
  await activate(x, 'p34761841');
  assert.equal(x.allMonsters(0).length, 4);
});

test('红莲狼跟随共鸣者登场，时钟共鸣者守备免破坏仅 1 次', async () => {
  const d = await game({ hand: ['p77087109', 'p45313993'] });
  const clock = await normal(d, 'p77087109'), wolf = field(d, 'p45313993');
  assert.equal(d.atk(wolf), wolf.def.atk / 2);
  clock.pos = 'def';
  await d.kill(clock, '效果破坏'); assert.ok(d.zoneOf(clock));
  await d.kill(clock, '效果破坏'); assert.ok(!d.zoneOf(clock));
});

test('永火系列兼容旧卡，空手展开甲虫，主教代替破坏', async () => {
  const d = await game({ hand: ['p54320860'], monsters: ['p49080532'], deck: ['p49080532', 'p49080532'] });
  assert.ok(d.isInf(field(d, 'p49080532')));
  assert.ok(!can(d, 'p49080532'));
  await activate(d, 'p54320860');
  d.toGY(field(d, 'p54320860'));
  await activate(d, 'p49080532');
  const beetles = d.allMonsters(0);
  assert.equal(beetles.length, 2);
  await d.kill(beetles[0], '被效果破坏');
  assert.ok(d.zoneOf(beetles[0]));
  assert.ok(has(d.P(0).banished, 'p54320860'));
});

test('变形斗士依表示形式切换等级、光环和直击，显微镜特召在结束时破坏', async () => {
  const d = await game({ monsters: ['p10591919', 'p48381268'], hand: ['p55119278'] }, { monsters: ['max_warrior'] });
  const scope = field(d, 'p10591919');
  await activate(d, 'p10591919');
  assert.equal(d.atk(scope), scope.def.atk + 800);
  await d.changePosition(0, scope.uid);
  assert.equal(d.level(scope), 4);
  const board = field(d, 'p48381268');
  d.turn = 2; await d.enterBattle();
  assert.ok(d.attackTargets(0, board).includes('direct'));
  await d.endTurn();
  assert.ok(has(d.P(0).gy, 'p55119278'));
});

test('T.G.复活后暂时无效，齿轮僵尸降低攻击力，螺旋桨海蛇除外调整等级', async () => {
  const d = await game({ hand: ['p11234702', 'p94350039'], gy: ['p48633301'] });
  const sea = await normal(d, 'p11234702');
  assert.equal(field(d, 'p48633301').negTurn, d.turn);
  await activate(d, 'p94350039');
  assert.equal(d.atk(sea), sea.def.atk - 1000);
  d.toGY(sea);
  await activate(d, 'p11234702');
  assert.equal(d.level(field(d, 'p48633301')), 2);
  await d.endTurn();
  assert.equal(d.level(field(d, 'p48633301')), 1);
});

test('T.G.钻头鱼能直接攻击，伤害后选择破坏对方怪兽', async () => {
  const d = await game({ monsters: ['p48633301'], hand: ['p30348744'] }, { monsters: ['max_warrior'] });
  await activate(d, 'p30348744');
  await battle(d, 'p30348744');
  assert.ok(has(d.P(1).gy, 'max_warrior'));
  assert.equal(d.P(1).lp, 8000 - CARDS['p30348744'].atk);
});

test('军刀帕修尔守备时对方准备阶段扣血，战斗破坏免疫', async () => {
  const d = await game({ monsters: ['max_warrior'] }, { monsters: [{ id: 'p23093604', pos: 'def' }] });
  await battle(d, 'max_warrior', 'p23093604');
  assert.ok(field(d, 'p23093604', 1));
  await d.endTurn(); await d.endTurn();
  assert.equal(d.P(1).lp, 6000);
});

test('直接攻击触发军刀随机弃牌，天眼通支付 LP 无效攻击', async () => {
  const d = await game({ monsters: ['p90508760'] }, { hand: ['speed_warrior'] });
  await battle(d, 'p90508760');
  assert.ok(has(d.P(1).gy, 'speed_warrior'));
  const x = await game({ monsters: ['max_warrior'] }, { monsters: ['p59575539'] });
  await battle(x, 'max_warrior', 'p59575539');
  assert.equal(x.P(1).lp, 7200);
  assert.ok(field(x, 'p59575539', 1));
});

test('极星力矮人可以检索极星宝，凡娜迪丝送墓复制等级', async () => {
  const d = await game({ monsters: ['p61777313'], hand: ['p91011603'], deck: ['p65626958', 'p7320132'] });
  await activate(d, 'p91011603');
  assert.ok(has(d.P(0).hand, 'p7320132'));
  await activate(d, 'p61777313');
  assert.equal(d.level(field(d, 'p61777313')), CARDS['p65626958'].level);
});

test('夜蔷薇复活植物并调整等级，蔷薇占术师两项效果互斥', async () => {
  const d = await game({ hand: ['p92595825'], gy: ['p66457407'], monsters: ['p2752099'] });
  await normal(d, 'p92595825');
  assert.equal(field(d, 'p66457407').negTurn, d.turn);
  await activate(d, 'p92595825');
  assert.equal(d.level(field(d, 'p66457407')), CARDS['p66457407'].level + 1);
  await activate(d, 'p2752099');
  assert.ok(!can(d, 'p2752099'));
});

test('光龙星和暗龙星的破坏诱发可展开，命运女郎攻守随等级变化', async () => {
  const d = await game({ monsters: ['p25935625'], deck: ['p61488417'] });
  await d.kill(field(d, 'p25935625'), '被效果破坏');
  assert.ok(field(d, 'p61488417'));
  const x = await game({ monsters: ['p57869175'], hand: ['p36107810'] });
  const past = field(x, 'p57869175');
  assert.equal(x.level(past), 2);
  assert.equal(x.atk(past), 400);
  await activate(x, 'p57869175');
  assert.equal(x.defv(past), 200);
  assert.ok(has(x.P(0).banished, 'p36107810'));
});

test('连锁雷破移走祈祷师的唯一返回对象时，结算不报错且不加攻', async () => {
  const d = await game({ monsters: ['p95443805', 'speed_warrior'] }, { hand: ['quillbolt'], st: ['p4178474'] });
  const target = field(d, 'speed_warrior'), priest = field(d, 'p95443805');
  d.controllers[1] = { choose(_d, _p, req) {
    return [req.options.find(o => o.value === target.uid)?.value ?? req.options[0].value];
  } };
  await activate(d, 'p95443805');
  assert.ok(d.P(0).gy.includes(target));
  assert.equal(d.atk(priest), priest.def.atk);
  assert.equal(d.P(0).hand.length, 0);
  assert.ok(!can(d, 'p95443805'));
});

test('必选目标收到空选择或失效卡号时仍只返回合法对象', async () => {
  for (const answer of [[], [Number.MAX_SAFE_INTEGER]]) {
    const d = await game({ monsters: ['p95443805', 'speed_warrior'] });
    d.controllers[0] = { choose: () => answer };
    const priest = field(d, 'p95443805');
    await activate(d, 'p95443805');
    assert.ok(has(d.P(0).hand, 'speed_warrior'));
    assert.equal(d.atk(priest), priest.def.atk + 500);
    assert.ok(!can(d, 'p95443805'));
  }
});

test('炎狱按本地火属性和炎族分别判定，弃牌加攻、特召和回收均有效', async () => {
  const d = await game({ hand: ['p13761956', 'p66378485'], monsters: ['p2377034', 'p54326448'] });
  const hedgehog = field(d, 'p2377034');
  await activate(d, 'p13761956');
  assert.equal(d.atk(hedgehog), hedgehog.def.atk + 400);
  await activate(d, 'p66378485');
  assert.ok(field(d, 'p66378485'));
  await d.kill(hedgehog, '被效果破坏');
  assert.ok(has(d.P(0).hand, 'p13761956'));
  await activate(d, 'p54326448');
  const origin = field(d, 'p66378485');
  assert.equal(d.atk(origin), origin.def.atk + 800);
});

test('吉恩和里侧怪兽战斗时先翻开再比较守备，钻头同步士提供贯通并抽卡', async () => {
  const d = await game({ monsters: ['p38562933'] }, { monsters: [{ id: 'speed_warrior', pos: 'def', faceUp: false }] });
  await battle(d, 'p38562933', 'speed_warrior');
  assert.ok(has(d.P(1).gy, 'speed_warrior'));
  assert.equal(d.P(1).lp, 8000);
  const x = await game({ monsters: ['p56286179', 'max_warrior'] }, { monsters: [{ id: 'speed_warrior', pos: 'def' }] });
  await battle(x, 'max_warrior', 'speed_warrior');
  assert.equal(x.P(1).lp, 6600);
  assert.equal(x.P(0).hand.length, 1);
});

test('黑羽精锐可以只返回一张表侧永续魔法，不能返回盖卡', async () => {
  const d = await game({ gy: ['p14785765'], st: [{ id: 'p91351370', faceUp: true }] });
  await activate(d, 'p14785765');
  assert.ok(field(d, 'p14785765'));
  assert.ok(has(d.P(0).hand, 'p91351370'));
  const x = await game({ gy: ['p14785765'], st: ['p91351370'] });
  assert.ok(!can(x, 'p14785765'));
});

test('高能与飞行同步士分别赋予结束除外和暂时无效，同调发动后状态按时清除', async () => {
  const d = await game({ monsters: ['p40348946', 'max_warrior'], extra: ['stardust'] });
  const star = await synchro(d, 'stardust', ['p40348946', 'max_warrior']);
  assert.equal(d.atk(star), star.def.atk + 800);
  await d.endTurn();
  assert.ok(d.P(0).banished.includes(star));
  const x = await game({ monsters: ['p52840598', 'max_warrior'], extra: ['stardust'] });
  const sc = await synchro(x, 'stardust', ['p52840598', 'max_warrior']);
  assert.equal(x.atk(sc), sc.def.atk + 600);
  assert.equal(sc.negTurn, x.turn);
  await x.endTurn();
  assert.equal(x.atk(sc), sc.def.atk);
  assert.notEqual(sc.negTurn, x.turn);
});

test('镜共鸣者复制的仅是素材等级，离场时除外', async () => {
  const d = await game({ monsters: ['max_warrior'], gy: ['p40159926'], extra: ['stardust'] },
    { monsters: ['max_warrior', { id: 'red_dragon', extra: true }] });
  await activate(d, 'p40159926');
  await activate(d, 'p40159926');
  const mirror = field(d, 'p40159926');
  assert.equal(d.level(mirror), 1);
  assert.equal(d.materialLevel(mirror, d.P(0).extra[0]), 4);
  await synchro(d, 'stardust', ['max_warrior', 'p40159926']);
  assert.ok(d.P(0).banished.includes(mirror));
});

test('魂灵共鸣者检索恶魔后限制暗属性同调，创造共鸣者随高星同调登场', async () => {
  const d = await game({ hand: ['p62991792', 'p5780210'], deck: ['dark_resonator'], monsters: ['vice_dragon'], extra: ['red_dragon', 'stardust'] });
  await normal(d, 'p62991792');
  assert.ok(has(d.P(0).hand, 'dark_resonator'));
  assert.ok(!can(d, 'p5780210'));
  assert.deepEqual(d.synchroOptions(0).map(x => x.sc.id), ['red_dragon']);
  await synchro(d, 'red_dragon', ['p62991792', 'vice_dragon']);
  await activate(d, 'p5780210');
  assert.ok(field(d, 'p5780210'));
});

test('复制植物的临时等级和领跑者的同调光环相互独立', async () => {
  const d = await game({ monsters: ['p66457407', 'p92595825', 'p53623827', { id: 'stardust', extra: true }] });
  await activate(d, 'p66457407');
  assert.equal(d.level(field(d, 'p66457407')), 3);
  assert.equal(d.atk(field(d, 'stardust')), CARDS.stardust.atk + 600);
  assert.equal(d.atk(field(d, 'p66457407')), CARDS['p66457407'].atk + 1000);
  await d.endTurn();
  assert.equal(d.level(field(d, 'p66457407')), 1);
  d.toGY(field(d, 'p53623827'));
  assert.equal(d.atk(field(d, 'stardust')), CARDS.stardust.atk);
});

test('暗龙星发动后本回合不能再用破坏诱发，特召的龙星结束时除外', async () => {
  const d = await game({ monsters: ['p25935625'], hand: ['p61488417', 'p25935625'], deck: ['p2095764', 'p61488417', 'p35089369'] });
  await activate(d, 'p25935625');
  assert.equal(d.allMonsters(0).length, 3);
  await d.kill(field(d, 'p25935625'), '被效果破坏');
  assert.ok(has(d.P(0).deck, 'p35089369'));
  await d.endTurn();
  assert.equal(d.P(0).banished.length, 2);
});
