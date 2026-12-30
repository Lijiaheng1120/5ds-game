(function (root) {
  'use strict';
  // 动画演出：引擎每个关键步骤 await duel.fx(ev)，这里播放对应动画后再继续结算
  function createFx(env) {
    const layer = env.layer;
    const cinema = root.DuelCinema;
    const S = () => env.speed() * (cinema.prefs.mode === 'compact' ? .33 : 1);
    const steady = () => cinema.prefs.steady || root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wait = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms * S())));
    const A = (el, kf, ms, opt) => {
      if (!el || !el.animate) return Promise.resolve();
      try { return el.animate(kf, Object.assign({ duration: Math.max(1, ms * S()), fill: 'forwards', easing: 'ease-out' }, opt || {})).finished.catch(() => {}); }
      catch (e) { return Promise.resolve(); }
    };
    const W = () => window.innerWidth, H = () => window.innerHeight;
    function add(cls, html, style) {
      const el = document.createElement('div');
      el.className = cls; if (html != null) el.innerHTML = html;
      if (style) Object.assign(el.style, style);
      layer.appendChild(el);
      return el;
    }
    const center = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    function cardClone(c, size, cx, cy, hidden) {
      const wrap = add('abs fx-card-3d', env.cardHTML(c, { size: size || 'sm', hidden }));
      const w = wrap.offsetWidth, h = wrap.offsetHeight;
      wrap.style.left = (cx - w / 2) + 'px'; wrap.style.top = (cy - h / 2) + 'px';
      return wrap;
    }
    const baseT = (el) => { const t = getComputedStyle(el).transform; return t && t !== 'none' ? t : ''; };
    function shake(px) {
      if (steady()) return;
      const b = env.boardEl(); px = px || 8;
      return A(b, [{ transform: 'translate(0,0)' }, { transform: `translate(${-px}px,${px / 2}px)` }, { transform: `translate(${px}px,${-px / 2}px)` },
        { transform: `translate(${-px / 2}px,${px / 3}px)` }, { transform: 'translate(0,0)' }], 320, { fill: 'none' });
    }
    function sparks(x, y, n, color, dist) {
      const ps = [];
      for (let i = 0; i < n; i++) {
        const s = add('fx-spark abs', null, { left: (x - 8) + 'px', top: (y - 8) + 'px' });
        if (color) s.style.background = `radial-gradient(#fff, ${color} 45%, transparent 70%)`;
        const ang = (Math.PI * 2 * i) / n + Math.random() * 0.4, d = (dist || 90) * (0.6 + Math.random() * 0.6);
        ps.push(A(s, [{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(ang) * d}px,${Math.sin(ang) * d}px) scale(.2)`, opacity: 0 }], 520).then(() => s.remove()));
      }
      return Promise.all(ps);
    }
    function burst(x, y, size, color) {
      const b = add('fx-burst abs', null, { left: x + 'px', top: y + 'px', width: '10px', height: '10px', borderColor: color || '#fff', boxShadow: `0 0 20px ${color || '#9fe8ff'}` });
      return A(b, [{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(-50%,-50%) scale(${(size || 200) / 10})`, opacity: 0 }], 520).then(() => b.remove());
    }
    function floatText(x, y, text, cls) {
      const t = add('fx-num abs ' + (cls || ''), text, { left: x + 'px', top: y + 'px' });
      return A(t, [{ transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-90%) scale(1.15)', opacity: 1, offset: 0.25 },
        { transform: 'translate(-50%,-190%) scale(1)', opacity: 0 }], 1000).then(() => t.remove());
    }
    async function banner(text, sub, color) {
      const strip = add('fx-strip abs ' + (color === 'red' ? 'red' : ''));
      const b = add('fx-banner ' + (color || ''), `${text}${sub ? `<small>${sub}</small>` : ''}`);
      A(strip, [{ transform: 'skewY(-3deg) scaleY(0)', opacity: 0 }, { transform: 'skewY(-3deg) scaleY(1)', opacity: 1, offset: 0.2 }, { transform: 'skewY(-3deg) scaleY(1)', opacity: 1, offset: 0.8 }, { transform: 'skewY(-3deg) scaleY(0)', opacity: 0 }], 1100);
      await A(b, [{ transform: 'translateX(-40%)', opacity: 0 }, { transform: 'translateX(0)', opacity: 1, offset: 0.2 }, { transform: 'translateX(0)', opacity: 1, offset: 0.8 }, { transform: 'translateX(40%)', opacity: 0 }], 1100);
      strip.remove(); b.remove();
    }
    async function typeText(el, text, ms) {
      const n = text.length; if (!n) return;
      const step = (ms * S()) / n;
      for (let i = 1; i <= n; i++) { el.textContent = text.slice(0, i); if (step > 2) await new Promise((r) => setTimeout(r, step)); }
    }
    async function arrival(ev, how) {
      const {d, card, materials} = ev;
      const data = { attacker:card.def, summon:how, materials, speed:S(),
        av:d.atk(card), dv:d.defv(card), mine:env.isMine(ev.p ?? d.controllerOf(card)) };
      if (!cinema.cinematic(data)) return false;
      return root.Duel3D.play(data);
    }

    const H_ = {
      async turn(ev) { const mine = env.isMine(ev.p); await banner(mine ? '你的回合' : '对手的回合', `第 ${ev.d.turn} 回合 · ${ev.d.P(ev.p).name}`, mine ? '' : 'red'); },
      async phase(ev) { await banner(ev.name, '', 'gold'); },
      async skill(ev) { await banner(`技能「${ev.skill.name}」`, ev.skill.text, 'gold'); },

      async draw(ev) {
        const from = env.pileRect(ev.p, 'deck');
        if (!from) return;
        const mine = env.isMine(ev.p);
        const el = mine && ev.card ? env.getEl(ev.card.uid) : null;
        const to = el ? el.getBoundingClientRect() : env.handRect(ev.p);
        if (!to) return;
        if (el) el.style.visibility = 'hidden';
        const f = center(from), t = center(to);
        const c = cardClone(ev.card || { def: {} }, mine ? 'md' : 'sm', f.x, f.y, true);
        await A(c, [{ transform: 'translate(0,0) scale(.5) rotate(-10deg)', opacity: 0.2 }, { transform: `translate(${t.x - f.x}px,${t.y - f.y}px) scale(1) rotate(0)`, opacity: 1 }], 420, { easing: 'cubic-bezier(.2,.8,.3,1)' });
        c.remove();
        if (el) { el.style.visibility = ''; A(el, [{ transform: 'rotateY(90deg)' }, { transform: 'rotateY(0)' }], 220, { fill: 'none' }); await wait(220); }
      },

      async summon(ev) {
        const el = env.getEl(ev.card.uid); if (!el) return;
        if (ev.card.faceUp) env.showPreview(ev.card);
        const r = el.getBoundingClientRect(), p = center(r), base = baseT(el);
        if (ev.how === 'set') {
          cinema.sound('flip');
          await A(el, [{ transform: `${base} translateY(-40px)`, opacity: 0 }, { transform: base, opacity: 1 }], 300, { fill: 'none' });
          return;
        }
        if (ev.card.faceUp && await arrival(ev, ev.how)) {
          burst(p.x,p.y,200,'#bbebff'); return;
        }
        cinema.sound('summon');
        const color = ({tribute:'#f2c14e',fusion:'#ce8bff',synchro:'#ffffff',xyz:'#ffca62',ritual:'#69eeff'})[ev.how] || '#9fe8ff';
        if (ev.how === 'tribute') {
          const pil = add('fx-pillar', null, { left: p.x + 'px', width: '160px', background: 'linear-gradient(90deg, transparent, rgba(255,210,110,.8), transparent)' });
          A(pil, [{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], 800).then(() => pil.remove());
        }
        const label = add('abs', `<div style="font-weight:900;font-size:20px;color:#fff;text-shadow:0 0 10px ${color},0 0 3px #000;white-space:nowrap">${
          cinema.summons[ev.how] || '通常召唤'}！</div>`, { left: p.x + 'px', top: (r.top - 8) + 'px' });
        A(label, [{ transform: 'translate(-50%,0)', opacity: 0 }, { transform: 'translate(-50%,-14px)', opacity: 1, offset: 0.3 }, { transform: 'translate(-50%,-30px)', opacity: 0 }], 1000).then(() => label.remove());
        burst(p.x, p.y, 220, color); sparks(p.x, p.y, 10, color, 100);
        await A(el, [{ transform: `${base} perspective(700px) translateY(-90px) translateZ(130px) rotateX(-22deg) rotateY(16deg) scale(1.9)`, opacity: 0, filter: 'brightness(3)' },
          { transform: `${base} perspective(700px) translateY(-8px) translateZ(26px) rotateX(-4deg) rotateY(-3deg) scale(1.08)`, opacity: 1, filter: 'brightness(1.35)', offset: .72 },
          { transform: base, opacity: 1, filter: 'brightness(1)' }], 620, { fill: 'none', easing: 'cubic-bezier(.2,1.35,.35,1)' });
        await wait(220);
      },

      async flip(ev) {
        const el = env.getEl(ev.card.uid); if (!el) return;
        env.showPreview(ev.card);
        const base = baseT(el);
        await A(el, [{ transform: `${base} rotateY(90deg)` }, { transform: base }], 360, { fill: 'none' });
        await wait(250);
      },

      async effect(ev) {
        env.showPreview(ev.card);
        const el = env.getEl(ev.card.uid);
        if (el) { const r = el.getBoundingClientRect(), p = center(r); burst(p.x, p.y, 160, '#f2c14e'); A(el, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.8) drop-shadow(0 0 12px #f2c14e)' }, { filter: 'brightness(1)' }], 900, { fill: 'none' }); }
        const box = add('fx-effect', `<div>${env.cardHTML(ev.card, { size: 'sm' })}</div>
          <div><div class="lbl">◆ 效果发动</div><div class="nm">${ev.card.def.name}</div><div class="tx">${ev.text}</div></div>`);
        await A(box, [{ transform: 'translate(-50%,-40px)', opacity: 0 }, { transform: 'translate(-50%,0)', opacity: 1 }], 260);
        await wait(1500);
        await A(box, [{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%,-20px)' }], 260);
        box.remove();
      },

      async activate(ev) {
        env.showPreview(ev.card);
        const dim = add('dim'); dim.style.opacity = 0;
        A(dim, [{ opacity: 0 }, { opacity: 0.7 }], 200);
        const kind = ev.card.def.kind === 'spell' ? '魔法' : '陷阱';
        const who = env.isMine(ev.p) ? '你' : '对手';
        const box = add('fx-activate', `${env.cardHTML(ev.card, { size: 'lg' })}<div class="say"><b style="color:${kind === '魔法' ? '#59f5c4' : '#f59ae6'}">${who}发动${kind}「${ev.card.def.name}」！</b><br>${ev.card.def.text}</div>`);
        await A(box, [{ transform: 'translate(-50%,-50%) perspective(800px) rotateY(90deg) scale(.4)', opacity: 0 }, { transform: 'translate(-50%,-50%) perspective(800px) rotateY(0) scale(1)', opacity: 1 }], 480, { easing: 'cubic-bezier(.2,1.3,.4,1)' });
        const bp = box.getBoundingClientRect();
        burst(bp.left + bp.width / 2, bp.top + bp.height * 0.35, 380, kind === '魔法' ? '#59f5c4' : '#f59ae6');
        await wait(1500);
        A(dim, [{ opacity: 0.7 }, { opacity: 0 }], 260);
        await A(box, [{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(.8)' }], 260);
        box.remove(); dim.remove();
      },

      async synchro(ev) {
        const d = ev.d, mats = ev.materials, sc = ev.card;
        env.showPreview(sc);
        const how = mats.length ? 'synchro' : 'special';
        if (await arrival(ev, how)) return;
        cinema.sound('appear');
        if (!mats.some(m=>m.def.tuner) || cinema.prefs.mode === 'compact' || steady())
          return banner(cinema.summons[how], sc.def.name, 'gold');
        const red = sc.id === 'red_dragon' || sc.id === 'exploder';
        const dim = add('dim'); A(dim, [{ opacity: 0 }, { opacity: 1 }], 350);
        const board = env.boardEl();
        if (board) A(board, [{ transform: 'perspective(1200px) translateZ(0) scale(1)', filter: 'brightness(1)' },
          { transform: 'perspective(1200px) translateZ(90px) scale(1.035)', filter: 'brightness(.55) blur(1px)', offset: .45 },
          { transform: 'perspective(1200px) translateZ(0) scale(1)', filter: 'brightness(1)' }], 2800, { fill: 'none', easing: 'ease-in-out' });
        const speedLines = [];
        for (let i = 0; i < 18; i++) {
          const sl = add('fx-speedline'); sl.style.transform = `rotate(${i * 20}deg) translateY(35px) scaleY(.2)`; speedLines.push(sl);
          A(sl, [{ transform: `rotate(${i * 20}deg) translateY(35px) scaleY(.1)`, opacity: 0 },
            { transform: `rotate(${i * 20}deg) translateY(10px) scaleY(1.35)`, opacity: .9, offset: .55 },
            { transform: `rotate(${i * 20}deg) translateY(-40px) scaleY(2)`, opacity: 0 }], 1800, { delay: i * 22 * S() });
        }
        const orbits = [0, 1, 2].map((i) => {
          const o = add('fx-orbit');
          A(o, [{ transform: `translate(-50%,-50%) perspective(700px) rotateX(${66 + i * 8}deg) rotateZ(${i * 38}deg) scale(.25)`, opacity: 0 },
            { transform: `translate(-50%,-50%) perspective(700px) rotateX(${66 + i * 8}deg) rotateZ(${220 + i * 110}deg) scale(${1 + i * .18})`, opacity: .85, offset: .45 },
            { transform: `translate(-50%,-50%) perspective(700px) rotateX(${66 + i * 8}deg) rotateZ(${520 + i * 160}deg) scale(${1.35 + i * .2})`, opacity: 0 }], 2100, { delay: i * 90 * S(), easing: 'ease-in-out' });
          return o;
        });
        const cx = W() / 2, cy = H() * 0.42;
        // 1) 素材飞到中央
        const clones = mats.map((m) => {
          const el = env.getEl(m.uid); const r = el ? el.getBoundingClientRect() : { left: cx, top: cy, width: 0, height: 0 };
          if (el) el.style.visibility = 'hidden';
          const p = center(r);
          return { m, c: cardClone(m, 'md', p.x, p.y), p };
        });
        const gap = 130, x0 = cx - ((clones.length - 1) * gap) / 2;
        await Promise.all(clones.map((o, i) => A(o.c, [{ transform: `perspective(900px) translateZ(${-80 - i * 35}px) rotateY(${i % 2 ? 18 : -18}deg)` },
          { transform: `perspective(900px) translate(${x0 + i * gap - o.p.x}px,${cy - o.p.y}px) translateZ(${20 + i * 8}px) rotateY(0deg)` }], 660, { easing: 'cubic-bezier(.2,1,.3,1)' })));
        await wait(250);
        // 2) 调整化为绿色光环，非调整化为星星
        const tuner = clones.find((o) => o.m.def.tuner), others = clones.filter((o) => o !== tuner);
        const tl = tuner.m.def.level, ringGap = 46, rx0 = cx - ((tl - 1) * ringGap) / 2;
        const lvl = add('abs', `<div style="font-size:24px;font-weight:900;color:#fff;text-shadow:0 0 10px #59f59a;white-space:nowrap">${
          mats.map((m) => `${m.def.tuner ? '<span style="color:#59f59a">' : ''}★${m.def.level}${m.def.tuner ? '</span>' : ''}`).join(' ＋ ')} ＝ ★${sc.def.level}</div>`, { left: cx + 'px', top: (cy - 170) + 'px' });
        A(lvl, [{ transform: 'translate(-50%,0)', opacity: 0 }, { transform: 'translate(-50%,0)', opacity: 1 }], 300);
        await Promise.all(clones.map((o) => A(o.c, [{ transform: o.c.getAnimations()[0] ? getComputedStyle(o.c).transform : 'none', opacity: 1, filter: 'brightness(1)' },
          { transform: `${getComputedStyle(o.c).transform} scale(.3)`, opacity: 0, filter: 'brightness(4)' }], 420)));
        const rings = [];
        for (let i = 0; i < tl; i++) {
          const rg = add('fx-ring abs', null, { left: (rx0 + i * ringGap - 26) + 'px', top: (cy - 100) + 'px', width: '52px', height: '200px' });
          rings.push(rg);
          A(rg, [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], 300, { delay: i * 90 * S() });
        }
        const stars = [];
        others.forEach((o, k) => {
          for (let i = 0; i < o.m.def.level; i++) {
            const sx = x0 + clones.indexOf(o) * gap, sy = cy + (i - (o.m.def.level - 1) / 2) * 34;
            const st = add('fx-star abs', '★', { left: (sx - 15) + 'px', top: (sy - 20) + 'px' });
            stars.push({ st, sx, sy, k, i });
          }
        });
        await wait(300 + tl * 90);
        // 星星穿过光环
        const total = stars.length;
        await Promise.all(stars.map((s, j) => {
          const ty = cy + (j - (total - 1) / 2) * 22;
          return A(s.st, [{ transform: 'translate(0,0) scale(.4)', opacity: 0 }, { transform: `translate(${(cx - 260) - s.sx}px,${ty - s.sy}px) scale(1)`, opacity: 1, offset: 0.35 },
            { transform: `translate(${(cx + 40) - s.sx}px,${cy - s.sy}px) scale(1.3)`, opacity: 1 }], 900, { delay: j * 70 * S(), easing: 'ease-in-out' });
        }));
        rings.forEach((rg) => A(rg, [{ transform: 'scale(1)' }, { transform: 'scale(1.5,1.1)', opacity: 0 }], 380));
        stars.forEach((s) => A(s.st, [{ opacity: 1 }, { opacity: 0 }], 300));
        // 3) 闪光 + 光柱
        const flash = add('fx-flash'); await A(flash, [{ opacity: 0 }, { opacity: 1 }], 140); A(flash, [{ opacity: 1 }, { opacity: 0 }], 500).then(() => flash.remove());
        rings.forEach((r) => r.remove()); stars.forEach((s) => s.st.remove()); clones.forEach((o) => o.c.remove()); lvl.remove();
        const pil = add('fx-pillar'); if (red) pil.style.background = 'linear-gradient(90deg, transparent, rgba(255,120,60,.8), transparent)';
        A(pil, [{ opacity: 0, transform: 'translateX(-50%) scaleX(.2)' }, { opacity: 1, transform: 'translateX(-50%) scaleX(1)' }], 400);
        // 4) 同调怪兽登场 + 口上
        const big = cardClone(sc, 'lg', cx, cy);
        big.style.filter = `drop-shadow(0 0 30px ${red ? '#ff5a2a' : '#9fe8ff'})`;
        sparks(cx, cy, 18, red ? '#ff7a3a' : '#9fe8ff', 260); burst(cx, cy, 600, red ? '#ff7a3a' : '#cfefff');
        A(big, [{ transform: 'perspective(1000px) translateZ(-480px) rotateX(28deg) rotateY(-38deg) scale(.15)', opacity: 0 },
          { transform: 'perspective(1000px) translateZ(90px) rotateX(-5deg) rotateY(4deg) scale(1.16)', opacity: 1, offset: 0.68 },
          { transform: 'perspective(1000px) translateZ(0) rotateX(0) rotateY(0) scale(1)', opacity: 1 }], 820, { easing: 'cubic-bezier(.15,1.25,.25,1)' });
        env.showPreview(sc);
        const chant = add('fx-chant ' + (red ? 'red' : ''), '');
        await typeText(chant, sc.def.chant || `同调召唤！${sc.def.name}！`, 1700);
        await wait(900);
        await Promise.all([A(big, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.6)' }], 380), A(dim, [{ opacity: 1 }, { opacity: 0 }], 420), A(pil, [{ opacity: 1 }, { opacity: 0 }], 420), A(chant, [{ opacity: 1 }, { opacity: 0 }], 380)]);
        big.remove(); dim.remove(); pil.remove(); chant.remove();
        speedLines.forEach((x) => x.remove()); orbits.forEach((x) => x.remove());
        clones.forEach((o) => { const el = env.getEl(o.m.uid); if (el) el.style.visibility = ''; });
      },

      async synchroLand(ev) {
        const el = env.getEl(ev.card.uid); if (!el) return;
        const p = center(el.getBoundingClientRect());
        burst(p.x, p.y, 260, '#ffffff'); sparks(p.x, p.y, 12, '#9fe8ff', 120);
        await A(el, [{ filter: 'brightness(3)', transform: 'scale(1.25)' }, { filter: 'brightness(1)', transform: 'scale(1)' }], 450, { fill: 'none' });
      },

      async declare(ev) {
        const ael = env.getEl(ev.attacker.uid); if (!ael) return;
        env.showPreview(ev.attacker);
        const a = center(ael.getBoundingClientRect());
        const tr = ev.target ? (env.getEl(ev.target.uid) || {}).getBoundingClientRect && env.getEl(ev.target.uid).getBoundingClientRect() : env.lpRect(1 - ev.p);
        if (!tr) return;
        const t = center(tr), dx = t.x - a.x, dy = t.y - a.y, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) * 180 / Math.PI;
        const ar = add('fx-arrow abs', null, { left: a.x + 'px', top: (a.y - 3) + 'px', width: len + 'px' });
        ar.style.transform = `rotate(${ang}deg) scaleX(0)`;
        A(ael, [{ filter: 'drop-shadow(0 0 0 red)' }, { filter: 'drop-shadow(0 0 14px #ff4040)' }, { filter: 'drop-shadow(0 0 0 red)' }], 700, { fill: 'none' });
        await A(ar, [{ transform: `rotate(${ang}deg) scaleX(0)`, opacity: 1 }, { transform: `rotate(${ang}deg) scaleX(1)`, opacity: 1 }], 280);
        await wait(280);
        await A(ar, [{ opacity: 1 }, { opacity: 0 }], 200);
        ar.remove();
      },

      async clash(ev) {
        const d = ev.d, a = ev.attacker, tgt = ev.target;
        if (root.Duel3D && await root.Duel3D.play({
          attacker: a.def, target: tgt?.def, mine: env.isMine(ev.p), speed: S(),
          av: ev.av, tv: ev.tv, defending: ev.defending,
        })) return;
        cinema.sound('fire');
        const ael = env.getEl(a.uid); if (!ael) return;
        const ar = ael.getBoundingClientRect(), ap = center(ar);
        const tel = tgt ? env.getEl(tgt.uid) : null;
        const tr = tel ? tel.getBoundingClientRect() : env.lpRect(1 - ev.p);
        if (!tr) return;
        const tp = center(tr);
        const clone = cardClone(a, 'sm', ap.x, ap.y);
        ael.style.visibility = 'hidden';
        const dx = (tp.x - ap.x) * 0.82, dy = (tp.y - ap.y) * 0.82;
        await A(clone, [{ transform: 'perspective(800px) translate(0,0) translateZ(0) rotateX(0) scale(1)' },
          { transform: `perspective(800px) translate(${-dx * 0.08}px,${-dy * 0.08}px) translateZ(55px) rotateX(-8deg) scale(1.12)`, offset: 0.35 },
          { transform: `perspective(800px) translate(${dx}px,${dy}px) translateZ(120px) rotateX(6deg) scale(1.2)` }], 420, { easing: 'ease-in' });
        cinema.sound('impact');
        burst(tp.x, tp.y, 240, '#ffd56a'); sparks(tp.x, tp.y, 16, '#ffb04a', 140); shake(tgt ? 8 : 12);
        if (tgt) {
          const tv = ev.tv ?? (tgt.pos === 'atk' ? d.atk(tgt) : d.defv(tgt));
          const vs = add('fx-vs', `<b>${ev.av != null ? ev.av : d.atk(a)}</b><i>VS</i><b style="color:${tgt.pos === 'atk' ? '#ffcf5a' : '#7fd4ff'}">${tv}</b><small style="font-size:14px">${tgt.pos === 'atk' ? 'ATK' : 'DEF'}</small>`,
            { left: ((ap.x + tp.x) / 2) + 'px', top: ((ap.y + tp.y) / 2) + 'px' });
          A(vs, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(.5)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1.15)', offset: 0.2 }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', offset: 0.8 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1)' }], 1000).then(() => vs.remove());
        }
        await A(clone, [{ transform: `translate(${dx}px,${dy}px) scale(1.15)` }, { transform: 'translate(0,0) scale(1)' }], 320, { easing: 'ease-out' });
        clone.remove(); ael.style.visibility = '';
        await wait(tgt ? 520 : 100);
      },

      async damage(ev) {
        const lpEl = env.lpEl(ev.p); if (!lpEl) return;
        const r = lpEl.getBoundingClientRect();
        floatText(r.left + r.width / 2, r.top, '-' + ev.n);
        if (env.isMine(ev.p)) { const v = add('fx-vignette'); A(v, [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], 700).then(() => v.remove()); }
        if (ev.n >= 1000) shake(ev.n >= 2000 ? 14 : 9);
        const num = lpEl.querySelector('.lpv') || lpEl;
        const dur = 650 * S(), t0 = performance.now();
        await new Promise((res) => {
          if (dur <= 2) { num.textContent = ev.to; return res(); }
          const tick = (now) => { const k = Math.min(1, (now - t0) / dur); num.textContent = Math.round(ev.from + (ev.to - ev.from) * k); k < 1 ? requestAnimationFrame(tick) : res(); };
          requestAnimationFrame(tick);
        });
        num.style.color = '#ff6b6b'; await wait(200); num.style.color = '';
      },

      async destroy(ev) {
        const el = env.getEl(ev.card.uid); if (!el) return;
        const r = el.getBoundingClientRect(), p = center(r);
        const clone = cardClone(ev.card, 'sm', p.x, p.y, !ev.card.faceUp);
        if (el.classList.contains('def')) clone.firstElementChild.style.transform = 'rotate(-90deg) scale(.86)';
        el.style.visibility = 'hidden';
        if (ev.style === 'tribute') {
          sparks(p.x, p.y, 10, '#f2c14e', 70);
          await A(clone, [{ transform: 'translateY(0)', opacity: 1, filter: 'brightness(1)' }, { transform: 'translateY(-60px) scale(.8)', opacity: 0, filter: 'brightness(3) sepia(1)' }], 520);
          clone.remove(); return;
        }
        await A(clone, [{ transform: 'translateX(0)', filter: 'none' }, { transform: 'translateX(-6px)', filter: 'brightness(1.4) sepia(1) hue-rotate(-40deg) saturate(4)' },
          { transform: 'translateX(6px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)', filter: 'brightness(2) sepia(1) hue-rotate(-40deg) saturate(5)' }], 300);
        const colors = ['#ffcf7a', '#ff6b3a', '#ffffff', '#c46d32', '#ffd9a0'];
        const ps = [];
        for (let i = 0; i < 16; i++) {
          const sh = add('fx-shard abs', null, { left: (p.x - 8 + (Math.random() - 0.5) * r.width * 0.7) + 'px', top: (p.y - 11 + (Math.random() - 0.5) * r.height * 0.7) + 'px', background: colors[i % colors.length] });
          const ang = Math.random() * Math.PI * 2, dist = 80 + Math.random() * 110;
          ps.push(A(sh, [{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(ang) * dist}px,${Math.sin(ang) * dist + 40}px) rotate(${Math.random() * 720 - 360}deg)`, opacity: 0 }], 700, { easing: 'cubic-bezier(.2,.7,.4,1)' }).then(() => sh.remove()));
        }
        burst(p.x, p.y, 180, '#ff7a3a');
        A(clone, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.5)' }], 260).then(() => clone.remove());
        await Promise.all(ps);
      },

      async heal(ev) {
        const lpEl = env.lpEl(ev.p); if (!lpEl) return;
        const r = lpEl.getBoundingClientRect();
        A(lpEl, [{ filter: 'none' }, { filter: 'drop-shadow(0 0 12px #59f59a)' }, { filter: 'none' }], 800, { fill: 'none' });
        await floatText(r.left + r.width / 2, r.top, '+' + ev.n, 'green');
      },

      async buff(ev) {
        const el = env.getEl(ev.card.uid); if (!el) return;
        const r = el.getBoundingClientRect();
        A(el, [{ filter: 'brightness(1)' }, { filter: 'brightness(1.6) drop-shadow(0 0 12px #59f59a)' }, { filter: 'brightness(1)' }], 700, { fill: 'none' });
        await floatText(r.left + r.width / 2, r.top + 20, '+' + ev.n, 'green');
      },
    };

    return async function onFx(ev, duel) {
      if (S() <= 0) return;
      const h = H_[ev.type];
      if (!h) return;
      if (ev.type !== 'summon') cinema.sound(ev.type);
      env.rerender();
      ev.d = duel;
      await h(ev);
    };
  }
  root.YGOFx = { createFx };
})(this);
