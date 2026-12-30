'use strict';
const { randomBytes, randomInt } = require('node:crypto');
const { Duel } = require('../src/engine');
const { cleanDeck } = require('../src/archive');
const Riding = require('../src/riding');

class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const check = (ok, message, status = 400) => { if (!ok) throw new ApiError(status, message); };
const cancelled = Symbol('duel cancelled');
const turnLimit = 5 * 60 * 1000;
const tick = () => new Promise((resolve) => setImmediate(resolve));

function seat(input) {
  const name = String(input.name || '').trim();
  check(name.length && name.length <= 20 && !/[<>\x00-\x1f]/.test(name), '请填写 1 到 20 个字符的昵称');
  let deck;
  try { deck = cleanDeck(input.deck, true); } catch (e) { throw new ApiError(400, e.message); }
  return { name, token: randomBytes(24).toString('base64url'), deck: { ...deck, name } };
}

// 每次只向当前操作者发送服务端生成的选项，客户端通过序号选择，不能上传局面或执行任意方法。
function moves(d) {
  const p = d.current, pl = d.P(p), foe = d.P(1 - p), list = [];
  const add = (key, label, run, card, reveal = label) => {
    const action = { key, label, run, card, reveal };
    list.push(action);
    return action;
  };
  const move = (key, c, label, run, hidden) => add(key, c.def.name + ' · ' + label, run, c, hidden ? label : label + '「' + c.def.name + '」');
  if (d.phase === 'main') {
    if (d.canUseSkill(p)) add('skill', '发动技能', () => d.useSkill(p));
    if (d.riding) for (const a of Riding.ACTIONS) if (!Riding.blocked(d, p, a)) {
      add('speed', a.label + ' · 消耗 ' + a.cost + ' 点 · ' + a.effect, () => Riding.use(d, p, a.id));
    }
    for (const c of pl.hand) for (const { key, label } of d.handActions(p, c)) {
      if (key === 'summon') move(key, c, label, () => d.normalSummon(p, c.uid));
      if (key === 'set' || key === 'setTribute') move('set', c, label, () => d.normalSummon(p, c.uid, { set: true }), true);
      if (key === 'setST') move(key, c, '盖放魔陷', () => d.setSpellTrap(p, c.uid), true);
      if (key === 'activate') move(key, c, label, () => d.activateSpell(p, c.uid));
    }
    for (const c of pl.st) if (c && c.def.kind === 'spell' && d.canActivateSpell(p, c)) {
      move('activate', c, '发动盖卡', () => d.activateSpell(p, c.uid));
    }
    for (const c of d.allMonsters(p)) {
      if (!c.faceUp && c.setTurn !== d.turn && !c.posChanged) move('flip', c, '反转召唤', () => d.flipSummon(p, c.uid));
      if (c.faceUp && !c.posChanged && c.summonTurn !== d.turn && !c.attacks) {
        move('position', c, c.pos === 'atk' ? '转为守备' : '转为攻击', () => d.changePosition(p, c.uid));
      }
    }
    for (const { sc, combos } of d.synchroOptions(p)) for (const group of combos) {
      move('synchro', sc, '同调 · ' + group.map((m) => m.def.name).join(' + '), () => d.synchroSummon(p, sc.uid, group.map((m) => m.uid)));
    }
    for (const { sc, combos } of d.xyzOptions(p)) for (const group of combos) {
      const names = group.map(m => (pl.monsters.indexOf(m) + 1) + ' 号位 ' + m.def.name);
      move('xyz', sc, '超量 · ' + names.join(' + '), () => d.xyzSummon(p, sc.uid, group.map(m => m.uid)));
    }
  }
  for (const { card, key, label } of d.ignitions(p)) move('effect', card, label, () => d.ignite(p, card.uid, key));
  if (d.phase === 'main' && d.turn > 1 && pl.skipBattle !== d.turn) add('battle', '进入战斗', () => d.enterBattle());
  if (d.phase === 'battle') for (const c of d.allMonsters(p)) for (const target of d.attackTargets(p, c)) {
    const index = foe.monsters.findIndex((m) => m?.uid === target);
    const victim = foe.monsters[index];
    const label = victim ? '攻击 ' + (index + 1) + ' 号位 · ' + (victim.faceUp ? victim.def.name : '里侧怪兽') : '直接攻击';
    const attack = move('attack', c, label, () => d.attack(p, c.uid, target));
    if (target === 'direct') attack.direct = true;
  }
  add('end', '结束回合', () => d.endTurn());
  return list;
}

function playerView(d, pl, me) {
  const mine = pl.idx === me;
  const show = (c) => {
    if (!c) return null;
    const data = { id: c.id, pos: c.pos, faceUp: c.faceUp };
    if (mine) data.uid = c.uid;
    if (c.overlay) data.overlay = c.overlay.map(m => m.id);
    if (c.def.kind === 'monster') Object.assign(data, { atk: d.atk(c), def: d.defv(c), level: d.level(c) });
    return data;
  };
  // 对手的手牌、里侧卡、额外、双方卡组顺序和引擎实例一律不序列化。
  const field = (c) => c && !mine && !c.faceUp ? { hidden: true, pos: c.pos } : show(c);
  return { name: pl.name, lp: pl.lp, skill: pl.skill, used: pl.skillUsed, deckSize: pl.deck.length,
    handSize: pl.hand.length, extraSize: pl.extra.length, hand: mine ? pl.hand.map(show) : undefined,
    extra: mine ? pl.extra.map(show) : undefined, gy: pl.gy.map(show), banished: pl.banished.map(show),
    monsters: pl.monsters.map(field), st: pl.st.map(field), speed: pl.speedCounters, shield: pl.speedShield };
}

class Room {
  constructor(code, host, riding, now, deal) {
    this.deal = deal;
    this.code = code; this.seats = [host]; this.riding = riding; this.now = now;
    this.revision = 1; this.round = 0; this.last = now(); this.log = []; this.ready = new Set(); this.left = new Set();
  }
  touch() { this.revision++; this.last = this.now(); }
  note(text) { this.log = this.log.slice(-23).concat(text); }
  get actor() { return this.pending?.p ?? this.duel?.current; }
  begin() {
    this.round++; this.ready.clear(); this.log = []; this.clash = null;
    const ctl = { choose: (d, p, req) => {
      if (d !== this.duel || d.over() || !req.options.length) return [];
      return new Promise((resolve, reject) => {
        this.pending = { p, req, resolve, reject };
        this.touch();
      });
    } };
    const { seed, first } = this.deal();
    // 只记录伤害计算时已公开的卡。动画由客户端播放，不等客户端确认。
    const onFx = (ev, duel) => {
      if (ev.type !== 'clash' || duel !== this.duel) return;
      const { p, attacker, target, av, tv, defending } = ev;
      if (!attacker?.faceUp || !duel.P(p).monsters.includes(attacker)) return;
      if (target !== null && (!target?.faceUp || !duel.P(1 - p).monsters.includes(target))) return;
      this.clash = { seq: (this.clash?.seq || 0) + 1, p, attacker: attacker.id, target: target?.id ?? null, av, tv, defending };
      this.touch();
    };
    const d = this.duel = new Duel({ decks: this.seats.map((s) => s.deck), riding: this.riding,
      controllers: [ctl, ctl], seed, first, onFx });
    this.note('第 ' + this.round + ' 局 · ' + d.P(d.current).name + ' 先攻');
    this.execute(() => d.start());
  }
  execute(run) {
    const d = this.duel;
    this.busy = true; this.touch();
    Promise.resolve().then(run).then((result) => {
      if (d !== this.duel || this.stopped) return;
      if (result?.ok === false && !d.over()) this.note(result.err || '当前无法执行');
      if (d.over()) this.note(d.P(d.winner).name + ' 获胜 · ' + d.endReason);
      this.busy = false; this.touch();
    }).catch((err) => {
      if (err === cancelled) {
        if (d === this.duel) { this.busy = false; this.touch(); }
        return;
      }
      console.error('对局结算异常', err.message);
      if (d === this.duel) { this.stopped = true; this.touch(); }
    });
  }
  concede(p, reason) {
    const pending = this.pending;
    this.pending = null;
    this.duel.lose(p, reason);
    this.note(this.seats[p].name + ' · ' + reason);
    this.touch();
    pending?.reject(cancelled);
  }
  expire() {
    if (this.duel && !this.duel.over() && this.now() - this.last >= turnLimit) this.concede(this.actor, '操作超时');
  }
  action(p, body) {
    const d = this.duel;
    if (body.op === 'leave') {
      check(d?.over(), '对局进行中，请先认输', 409);
      this.left.add(p); this.ready.clear(); this.touch(); return;
    }
    check(body.revision === this.revision, '局面已更新，请重新选择', 409);
    if (body.op === 'again') {
      check(d?.over() && !this.busy && !this.left.size, '当前不能再战', 409);
      this.ready.add(p); this.touch();
      if (this.ready.size === 2) this.begin();
      return;
    }
    check(d && !d.over() && !this.stopped, '对局尚未开始或已结束', 409);
    if (body.op === 'resign') return this.concede(p, '认输');
    check(this.actor === p, '请等待对方操作', 409);
    if (this.pending) {
      const { req, resolve } = this.pending, values = body.choices;
      check(body.op === 'answer' && Array.isArray(values) && new Set(values).size === values.length &&
        values.every((i) => Number.isInteger(i) && i >= 0 && i < req.options.length)
        && ((req.optional && !values.length) || (values.length >= (req.min ?? 1) && values.length <= (req.max ?? 1))), '请选择有效的目标');
      this.pending = null; this.touch(); resolve(values.map((i) => req.options[i].value));
    } else {
      check(!this.busy && body.op === 'move' && Number.isInteger(body.index), '没有可提交的行动', 409);
      const m = moves(d)[body.index];
      check(m, '未知行动');
      this.note('T' + d.turn + ' · ' + d.P(p).name + '　' + m.reveal);
      this.execute(m.run);
    }
  }
  view(p) {
    const d = this.duel;
    const data = { code: this.code, me: p, names: this.seats.map((s) => s.name), revision: this.revision, riding: this.riding,
      status: this.stopped ? 'closed' : !d ? 'waiting' : d.over() ? 'over' : 'playing', round: this.round };
    if (!d || this.stopped) return data;
    if (this.clash) data.clash = { ...this.clash };
    Object.assign(data, { turn: d.turn, current: d.current, phase: d.phase, actor: this.actor, log: this.log,
      seconds: Math.max(0, Math.ceil((this.last + turnLimit - this.now()) / 1000)),
      players: d.players.map((pl) => playerView(d, pl, p)), winner: d.winner, reason: d.endReason,
      ready: [...this.ready], left: [...this.left], actions: [] });
    if (d.over() || p !== this.actor) return data;
    if (this.pending) {
      const req = this.pending.req, foe = d.P(1 - p);
      data.choice = { prompt: req.prompt, optional: !!req.optional, min: req.min ?? 1, max: req.max ?? 1,
        options: req.options.map((o) => {
          const c = o.card;
          const hidden = c && (foe.hand.includes(c) || foe.deck.includes(c) || foe.extra.includes(c)
            || (!c.faceUp && d.controllerOf(c) === 1 - p));
          const slot = d.players.flatMap((side) => ['monsters', 'st'].map((zone) => ({
            side: side.idx, zone, index: side[zone].findIndex((m) => m && m.uid === o.value),
          }))).find((slot) => slot.index >= 0);
          const position = slot && (slot.side === p ? '己方' : '对方') + (slot.zone === 'monsters' ? '怪兽区' : '魔陷区') + (slot.index + 1) + ' 号位';
          if (hidden || (slot && slot.side !== p && !foe[slot.zone][slot.index].faceUp && !c && /里侧|盖卡/.test(o.label))) {
            return { label: position || '对方里侧卡' };
          }
          return { label: (position && c && c.uid === o.value ? position + ' · ' : '') + o.label, id: c?.id };
        }) };
    } else if (!this.busy) {
      data.actions = moves(d).map(({ key, label, card, direct }) => ({ key, label, uid: card?.uid, id: card?.id, direct }));
    }
    return data;
  }
}

function roomHub({ now = Date.now, deal = () => ({ seed: randomInt(0x100000000), first: randomInt(2) }) } = {}) {
  const rooms = new Map();
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const code = () => Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join('');
  return async function handle(body) {
    for (const [key, r] of rooms) if (now() - r.last > 30 * 60 * 1000) rooms.delete(key);
    let room, p, token;
    if (body.op === 'create') {
      check(rooms.size < 128, '当前房间已满，请稍后再试', 503);
      let id; do { id = code(); } while (rooms.has(id));
      room = new Room(id, seat(body), body.riding === true, now, deal);
      rooms.set(id, room); p = 0; token = room.seats[0].token;
    } else {
      room = rooms.get(body.code);
      check(room, '房间不存在或已经过期', 404);
      room.expire();
      if (body.op === 'join') {
        check(room.seats.length === 1, '房间已满', 409);
        const guest = seat(body);
        check(room.seats[0].name !== guest.name, '请使用不同的昵称');
        room.seats.push(guest); p = 1; token = guest.token; room.begin();
      } else {
        p = room.seats.findIndex((s) => s.token === body.token);
        check(p >= 0, '无效的座位凭据', 403);
        if (body.op === 'close') {
          check(!room.duel || room.stopped, '对战中请先认输', 409);
          rooms.delete(room.code); return { closed: true };
        }
        if (body.op === 'state' && body.since === room.revision) return { same: true };
        if (body.op !== 'state') room.action(p, body);
        if (room.left.size === 2) rooms.delete(room.code);
      }
    }
    await tick();
    return { ...room.view(p), token };
  };
}
module.exports = { roomHub, ApiError, check };
