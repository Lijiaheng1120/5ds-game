(function (root) {
  'use strict';
  // 数值挂在各自的玩家上。引擎复制玩家对象时，推演不会消耗实战资源。
  const CAP = 12;
  const ACTIONS = [
    { id: 'shield', cost: 3, label: '护盾', effect: '抵消 1200 伤害' },
    { id: 'draw', cost: 4, label: '补给', effect: '抽 1 张卡' },
    { id: 'strike', cost: 6, label: '冲刺', effect: '造成 1200 伤害' },
  ];
  function init(duel) {
    for (const pl of duel.players) Object.assign(pl, { speedCounters: 2, speedShield: 0, speedTurn: -1, speedSpent: 0 });
  }
  function newTurn(duel) {
    for (const pl of duel.players) pl.speedCounters = Math.min(CAP, pl.speedCounters + 1);
    duel.log('🏁 双方高速计数器 +1 · ' + duel.players.map((pl) => pl.speedCounters).join(' / '));
  }
  function synchro(duel, p) {
    const pl = duel.P(p), gain = Math.min(2, CAP - pl.speedCounters);
    pl.speedCounters += gain;
    if (gain) duel.log('🏁 ' + pl.name + ' 完成调和，高速计数器 +' + gain);
  }
  function absorb(duel, p, damage) {
    const pl = duel.P(p);
    if (!pl.speedShield) return damage;
    const n = Math.min(damage, pl.speedShield);
    pl.speedShield -= n;
    duel.log('◈ ' + pl.name + ' 的护盾抵消 ' + n + ' 点伤害，剩余护盾 ' + pl.speedShield);
    return damage - n;
  }
  function blocked(duel, p, move) {
    if (!move || !duel.riding || duel.over() || duel.current !== p || duel.phase !== 'main') return '请在自己的主要阶段使用';
    const pl = duel.P(p);
    if (pl.speedTurn === duel.turn) return '本回合已使用';
    if (pl.speedCounters < move.cost) return '还差 ' + (move.cost - pl.speedCounters) + ' 点';
    if (move.id === 'draw' && !pl.deck.length) return '卡组已空';
    if (move.id === 'shield' && pl.speedShield) return '护盾尚未耗尽';
    return '';
  }
  async function use(duel, p, id) {
    const move = ACTIONS.find((m) => m.id === id), err = blocked(duel, p, move);
    if (err) return { ok: false, err };
    const pl = duel.P(p);
    pl.speedTurn = duel.turn;
    pl.speedCounters -= move.cost;
    pl.speedSpent += move.cost;
    if (id === 'shield') pl.speedShield = 1200;
    duel.log('🏁 ' + pl.name + ' 消耗 ' + move.cost + ' 点高速计数器，发动「' + move.label + '」');
    if (id === 'draw') {
      duel.draw(p);
      duel.log('🃏 ' + pl.name + ' 补给抽 1 张卡');
      await duel.fx({ type: 'draw', p, card: pl.hand[pl.hand.length - 1] });
    }
    if (id === 'strike') await duel.hurt(duel.opp(p), 1200, '骑乘冲刺');
    duel.changed();
    return { ok: true };
  }
  async function auto(duel, p) {
    const pl = duel.P(p), other = duel.P(duel.opp(p));
    const can = (id) => !blocked(duel, p, ACTIONS.find((a) => a.id === id));
    if (can('strike') && other.lp + other.speedShield <= 1200) return use(duel, p, 'strike');
    if (can('shield') && (pl.lp <= 2200 || pl.speedCounters === 3)) return use(duel, p, 'shield');
    if (can('draw') && pl.hand.length < 5 && pl.deck.length > 2) return use(duel, p, 'draw');
    if (can('strike')) return use(duel, p, 'strike');
    if (can('shield') && !duel.allMonsters(p).length) return use(duel, p, 'shield');
  }
  function render(el, duel, { busy, run, me }) {
    if (!el) return;
    if (!duel.riding) { el.replaceChildren(); return; }
    const mine = duel.P(me);
    const meter = (pl) => `<div class="ride-meter ${pl.idx === me ? 'mine' : 'rival'}" data-speed-side="${pl.idx}">
      <span>${pl.idx === me ? '我方' : '对手'}</span><strong>${pl.speedCounters}<small>/${CAP}</small></strong>
      <div class="ride-steps" aria-hidden="true">${Array.from({ length: CAP }, (_, i) => '<i' + (i < pl.speedCounters ? ' class="lit"' : '') + '></i>').join('')}</div>
      <span class="ride-shield">护盾 ${pl.speedShield}</span></div>`;
    const status = mine.speedTurn === duel.turn ? '本回合已使用' : '主要阶段限 1 次';
    el.innerHTML = `<section class="ride-panel" aria-label="骑乘决斗"><header><b>高速计数器</b><span>${status}</span></header>
      ${meter(mine)}${meter(duel.P(duel.opp(me)))}
      <div class="ride-actions">${ACTIONS.map((a) => {
        const reason = blocked(duel, me, a);
        return `<button type="button" data-ride="${a.id}" title="${reason || a.effect}" ${busy || reason ? 'disabled' : ''}>
          <b>${a.cost} · ${a.label}</b><small>${a.effect}</small></button>`;
      }).join('')}</div>
      <footer>每回合双方 +1 · 每次同调自己 +2</footer></section>`;
    for (const button of el.querySelectorAll('[data-ride]')) {
      button.onclick = () => run(() => use(duel, me, button.dataset.ride));
    }
  }
  const api = { CAP, ACTIONS, init, newTurn, synchro, absorb, use, blocked, auto, render };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.YGORiding = api;
})(this);
