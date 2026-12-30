(function (root) {
  'use strict';
  const add = [10248389, 76763417, 95281259, 90579153, 30757127, 90140980, 40391316, 90011152, 37132349];
  const blade = 'p10248389', gymnast = 'p76763417', warrior = 'p95281259', etoile = 'p11460577', skater = 'p97023549';
  const dystopia = 'p90579153', dangerous = 'p30757127', drill = 'p91691605', draw = 'p45809008';
  const king = 'p90140980', knight = 'p40391316', country = 'p90011152', red = 'p37132349', blue = 'p64627453';
  const green = 'p12482652', yellow = 'p42941100', black = 'p79335209', rota = 'p32807846';
  const fusion = ['p24094653', 'p24094653', 'p24094653'];
  const barrier = 'p83326048', pot = 'p55144522', turtle = 'p55063751';
  const decks = {
    cyberBlader: {
      pilot: '明日香', name: '电子冰刀滑雪手', aliases: '天上院明日香 明日香 电子冰刀滑雪手 电子明星 Cyber Blader Alexis Rhodes',
      ace: blade, skill: 'fusion_training',
      plan: '用增援凑齐电子明星和冰刀滑雪手，以融合叫出王牌。对方恰有两只怪兽时攻击力翻倍，先让王牌攻击再用电子体操员清场。',
      main: [etoile, etoile, etoile, skater, skater, skater, gymnast, 'p7572887', warrior, 'p40619825',
        ...fusion, rota, rota, turtle, turtle, pot, pot, pot, 'p14558127', 'p14558127', barrier, barrier],
      extra: [blade, blade, blade],
    },
    destinyHero: {
      pilot: '爱德', name: '命运英雄', aliases: '爱德 菲尼克斯 艾德 反乌托邦 命运英雄 Destiny HERO Aster Phoenix',
      ace: dystopia, skill: 'security',
      plan: '先用命运抽牌把低星英雄送墓，再用两只命运英雄融合，让敌托邦魔侠打出效果伤害。绝命魔侠可以堆墓强化全队。',
      main: [drill, drill, drill, 'p93431862', 'p93431862', 'p54749427', 'p9411399', 'p9411399', 'p40044918', 'p40044918',
        'p56570271', ...fusion, 'p26902560', draw, draw, draw, rota, rota, 'monster_reborn', turtle, turtle, barrier],
      extra: [dystopia, dystopia, dangerous, dangerous],
    },
    ojama: {
      pilot: '万丈目', name: '扰乱怪', aliases: '万丈目准 万丈目闪电 扰乱王 扰乱骑士 Ojama Chazz Princeton',
      ace: king, skill: 'fusion_training',
      plan: '用蓝色找齐绿、黄、黑三兄弟，融合扰乱王封锁怪兽区。素材不足先出扰乱骑士，展开扰乱怪之乡后利用高守备进攻。',
      main: [green, green, yellow, yellow, black, black, blue, blue, blue, red,
        ...fusion, country, country, country, pot, pot, pot, turtle, 'p14558127', 'p14558127', barrier, barrier],
      extra: [king, king, knight, knight],
    },
  };
  const destiny = { kind: 'monster', arch: 'Destiny HERO' };
  const ojama = { kind: 'monster', arch: 'Ojama' };
  const trigger = (on, action, fields) => ({ t: 'trig', on, opt: true, acts: [action], ...fields });
  const active = (action, fields) => trigger('ignite', action, { where: 'field', ...fields });
  const rival = (a, key, label, more) => ({ a, rival: key, label, ...more });
  const boost = rival('mill', 'boost', '丢弃 1 张手牌，把卡组 1 只命运英雄送墓并强化命运英雄', { f: destiny });
  const destroy = { a: 'destroy', what: 'card', side: 'opp' };
  function configure(C) {
    // 自动模板漏掉了墓地发动位置。除外的是本体，每一份可分别发动。
    const malicious = C.p9411399;
    malicious.short = '除外墓地的这张卡，从卡组特殊召唤 1 只同名怪兽。';
    malicious.fx = [{ t: 'trig', on: 'ignite', where: 'gy', perCopy: true, cost: { banishSelf: true },
      acts: [{ a: 'ssFrom', locs: ['deck'], f: { ids: [malicious.id], kind: 'monster' } }] }];
    const set = (id, text, fx, flags = {}) => {
      Object.assign(C[id], { impl: 'custom', text, short: text, notes: [], fx, ...flags });
      delete C[id].trigger;
    };
    const fuse = (id, ids, groups, text, fx = []) => set(id, text, fx, {
      cannotNormal: true, fusionMaterials: ids, fusionGroups: groups,
    });
    fuse(blade, [etoile, skater], null, '电子明星＋冰刀滑雪手。对方场上只有 1 只怪兽时不会被战斗破坏，只有 2 只时攻击力翻倍。');
    set(gymnast, '每回合 1 次，丢弃 1 张手牌，破坏对方 1 只表侧攻击表示怪兽。',
      [active({ a: 'destroy', side: 'opp', what: 'mon', faceUp: true, pos: 'atk' }, { cost: { discard: 1 }, perCopy: true })]);
    set(warrior, '将自己墓地 1 只主卡组的战士族怪兽加入手牌。',
      [{ t: 'act', acts: [{ a: 'salvage', f: { kind: 'monster', race: '战士' } }] }]);

    fuse(dystopia, [drill, 'p93431862'], [destiny, destiny],
      '命运英雄怪兽 2 只。特殊召唤时可选墓地 1 只 4 星以下命运英雄，按其原本攻击力造成伤害。主要阶段，攻击力变化时可破坏对方 1 张卡，成功后本回合将攻击力调回原本数值。两项各同名每回合 1 次。', [
        trigger('ss', rival('burn', 'flame', '按墓地 1 只低星命运英雄的攻击力造成伤害'), { oncePerName: true }),
        active(rival('destroy', 'reset', '破坏对方 1 张卡并恢复原本攻击力', destroy)),
      ]);
    fuse(dangerous, [drill, 'p93431862'], [destiny, { attr: '暗', mtype: 'effect' }],
      '命运英雄怪兽＋暗属性效果怪兽。主要阶段，同名每回合 1 次，丢弃 1 张手牌，从卡组送墓 1 只命运英雄。己方场上每只命运英雄本回合加攻，数值为墓地命运英雄怪兽数 × 200。',
      [active(boost, { cost: { discard: 1 } })]);
    set(drill, '通常或特殊召唤时可以从手牌特殊召唤 1 只原本攻击力 1600 以下的命运英雄，同名每回合 1 次。攻击守备怪兽时造成贯通伤害。',
      [trigger('summonAny', { a: 'handSS', f: { ...destiny, atkMax: 1600 } }, { oncePerName: true }), { t: 'pierce' }], { pierce: true });

    fuse(king, [green, yellow, black], null, '扰乱怪之绿色＋黄色＋黑色。登场时从右侧起封锁对方最多 3 个空怪兽区，表侧存在期间有效。', [{ t: 'ojamaLock', n: 3 }]);
    fuse(knight, [green, yellow], [ojama, ojama], '扰乱怪兽 2 只。登场时从右侧起封锁对方最多 2 个空怪兽区，表侧存在期间有效。', [{ t: 'ojamaLock', n: 2 }]);
    set(country, '使用魔陷区。自己有表侧扰乱怪兽时，双方表侧怪兽的原本攻击力与守备力互换。每回合 1 次，可丢弃手牌 1 张扰乱卡，从墓地特殊召唤 1 只主卡组的扰乱怪兽。',
      [{ t: 'act', acts: [rival('swap', 'country', '展开扰乱怪之乡')] },
        active({ a: 'revive', f: ojama }, { cost: { discard: 1, f: { arch: 'Ojama' } }, perCopy: true })],
      { continuous: true, fieldIgnition: true });
    set(red, '通常召唤时可以从手牌攻击表示特殊召唤最多 4 只扰乱怪兽。',
      [trigger('summon', rival('handSS', 'swarm', '从手牌特殊召唤最多 4 只扰乱怪兽', { f: ojama }))]);
    set(blue, '被战斗破坏送墓时，可从卡组将 2 张扰乱卡加入手牌。',
      [trigger('battleDied', rival('search', 'pair', '检索 2 张扰乱卡', { f: { arch: 'Ojama' } }))]);
  }
  const installed = new WeakSet();
  function install(Duel) {
    const D = Duel.prototype;
    if (installed.has(D)) return;
    installed.add(D);
    const base = Object.fromEntries(Object.getOwnPropertyNames(D).map((k) => [k, D[k]]));
    const active = (d, c) => c?.faceUp && c.negTurn !== d.turn;
    const bladeVs = (d, c, n) => c?.id === blade && active(d, c) && d.zoneOf(c) &&
      d.allMonsters(d.opp(d.controllerOf(c))).length === n;
    D.atk = function (c, ctx) {
      const atk = base.atk.call(this, c, ctx);
      return bladeVs(this, c, 2) ? atk * 2 : atk;
    };
    D.battleIndestructible = function (c, vs) {
      if (bladeVs(this, c, 1)) { this.log(c.def.name + ' 不会被战斗破坏'); return true; }
      return base.battleIndestructible.call(this, c, vs);
    };
    // 封锁的是登场时实际空闲的位置。以后解放或同调腾出的位置仍然可以用。
    const locks = (d, p) => d.P(d.opp(p)).monsters.reduce((v, x) =>
      active(d, x) && x.ojamaSide === p ? v | x.ojamaZones : v, 0);
    D.freeZone = function (p, area) {
      const z = base.freeZone.call(this, p, area);
      if (z < 0 || (area && area !== 'monsters')) return z;
      const blocked = locks(this, p);
      return blocked & (1 << z) ? this.P(p).monsters.findIndex((x, i) => !x && !(blocked & (1 << i))) : z;
    };
    D.place = function (p, c, pos, kind, zone) {
      if (zone != null && (locks(this, p) & (1 << zone))) zone = null;
      const ok = base.place.call(this, p, c, pos, kind, zone);
      if (!ok || (c.id !== king && c.id !== knight)) return ok;
      const q = this.opp(p), slots = this.P(q).monsters;
      let n = 0;
      c.ojamaZones = 0; c.ojamaSide = q;
      const blocked = locks(this, q);
      for (let i = slots.length - 1; i >= 0 && n < c.def.fx[0].n; i--) {
        if (!slots[i] && !(blocked & (1 << i))) { c.ojamaZones |= 1 << i; n++; }
      }
      if (n) this.log(c.def.name + ' 封锁对方 ' + n + ' 个空怪兽区');
      return ok;
    };
    D.gAtkBonus = function (c, stat) {
      const n = base.gAtkBonus.call(this, c, stat);
      if (!c.faceUp || !this.players.some((pl) => pl.st.some((s) => s?.id === country && active(this, s)) &&
          pl.monsters.some((x) => x?.faceUp && x.def.arch === 'Ojama'))) return n;
      return n + (stat === 'def' ? c.def.atk - c.def.def : c.def.def - c.def.atk);
    };
    const victims = (d, p) => d.P(p).gy.filter((x) => x.def.level <= 4 && d.gMatch(x, destiny));
    D.gActsText = function (acts) {
      return acts?.[0]?.rival ? acts[0].label : base.gActsText.call(this, acts);
    };
    D.gCanActs = function (p, acts, c, ctx) {
      const a = acts?.[0];
      switch (a?.rival) {
        case 'country': return !this.P(p).st.some((s) => s?.id === country && s.faceUp);
        case 'flame': return victims(this, p).length > 0;
        case 'reset': return this.atk(c) !== c.def.atk && this.gTargets(p, destroy, c).length > 0;
        case 'pair': return this.P(p).gy.includes(c) && this.gTargets(p, a, c).length >= 2;
        default: return base.gCanActs.call(this, p, acts, c, ctx);
      }
    };
    D.gDoActs = async function (p, acts, c, ctx) {
      const a = acts?.[0], pl = this.P(p);
      switch (a?.rival) {
        case 'country': this.log('扰乱怪之乡开始生效'); return;
        case 'flame': {
          const list = victims(this, p).sort((x,y) => y.def.atk - x.def.atk);
          if (!list.length) return;
          const id = await this.ask1(p, '选择墓地的命运英雄', list.map((x) => ({
            card: x, value: x.uid, label: x.def.name + ' · ' + x.def.atk + ' 伤害',
          })), false, { kind: 'revive' });
          const chosen = list.find((x) => x.uid === id);
          if (chosen) await this.hurt(this.opp(p), chosen.def.atk, c.def.name);
          return;
        }
        case 'reset': {
          const targets = this.gTargets(p, destroy, c);
          await base.gDoActs.call(this, p, [destroy], c, ctx);
          if (this.zoneOf(c) && targets.some((x) => !this.zoneOf(x))) c.tempAtk += c.def.atk - this.atk(c);
          return;
        }
        case 'boost': {
          if (!this.gTargets(p, a, c).length) return;
          await base.gDoActs.call(this, p, [{ a: 'mill', f: destiny }], c, ctx);
          const n = pl.gy.filter((x) => this.gMatch(x, destiny)).length * 200;
          for (const x of this.faceUpMonsters(p)) if (this.gMatch(x, destiny)) x.tempAtk += n;
          this.log('命运英雄本回合攻击力上升 ' + n); return;
        }
        case 'pair': {
          if (!pl.gy.includes(c) || this.gTargets(p, a, c).length < 2) return;
          const search = { a: 'search', f: a.f };
          return base.gDoActs.call(this, p, [search, search], c, ctx);
        }
        case 'swarm': {
          const one = { a: 'handSS', f: ojama };
          for (let i = 0; i < 4 && !this.over() && this.freeZone(p) >= 0 && this.gTargets(p, one, c).length; i++) {
            const n = pl.hand.length;
            await base.gDoActs.call(this, p, [{ ...one, optional: i > 0 }], c, ctx);
            if (pl.hand.length === n) break;
          }
          return;
        }
        default: return base.gDoActs.call(this, p, acts, c, ctx);
      }
    };
  }
  const api = { add, decks, configure, install };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GXRivals = api;
})(globalThis);
