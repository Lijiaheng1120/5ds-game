// One WebGL context shared between previews and attacks. No game-state writes.
(function (root) {
  'use strict';
  const palettes = {
    ice: [0xc4ecff, 0x4267a3, 0xf5fcff, 0x42efff],
    ember: [0x392c4a, 0x161329, 0xd14a48, 0xff401e],
    crown: [0x745091, 0x241839, 0xffc254, 0xff4c7a],
    光: [0xf2dbc0, 0x575577, 0xeaae43, 0xffe179],
    暗: [0x625193, 0x281e46, 0xc48af1, 0xea5aff],
    地: [0xaa7645, 0x412839, 0xffce7b, 0xff7028],
    风: [0x4ab5ab, 0x174669, 0xe9ffbd, 0x78ffcf],
    水: [0x4382e4, 0x202d75, 0x8cfffc, 0x30f1ff],
    炎: [0xc34232, 0x3b1b3c, 0xffb15f, 0xff5825],
    steel: [0x8499be, 0x25314e, 0xf1c779, 0x57d4ff],
    rose: [0xce416a, 0x591838, 0xffcf9b, 0xff5581],
    star: [0xd0f8ff, 0x225a76, 0x74efce, 0x87ffeb],
  };
  function design(d) {
    const dragon = /^(龙|海龙|幻龙|恐龙|爬虫类)$/.test(d.race) || /龙骑兵|电子.*龙|之龙神|动力工具龙/.test(d.name);
    let kind = 'knight';
    if (dragon) kind = 'dragon';
    else if (/^(机械|岩石|电子界|雷)$/.test(d.race) || /巨人|魔像/.test(d.name)) kind = 'mech';
    else if (/^(魔法师|天使|念动力|不死|植物|幻想魔|水|炎)$/.test(d.race) || /魔王|术师|共鸣者/.test(d.name)) kind = 'mage';
    else if (/^(兽|鸟兽|鱼|昆虫|幻神兽)$/.test(d.race)) kind = 'beast';
    let key = d.attr;
    if (/星尘|星辉/.test(d.name)) key = 'star';
    else if (/青眼|苍眼/.test(d.name)) key = 'ice';
    else if (d.id === 'p37818794') key = 'crown';
    else if (/真红眼|红莲|黑恶魔|陨星|炼狱/.test(d.name)) key = 'ember';
    else if (/蔷薇/.test(d.name)) key = 'rose';
    else if (/电子|废品/.test(d.name)) key = 'steel';
    else if (key === '火') key = '炎';
    const [base, shade, trim, glow] = palettes[key] || palettes.steel;
    const pattern = /星尘|星辉|太阳龙/.test(d.name) ? 'star' : key === 'ice' || key === '水' ? 'frost'
      : key === 'rose' || /鲜花/.test(d.name) ? 'petal' : ['ember','炎'].includes(key) ? 'fire'
      : kind === 'mage' || key === 'crown' ? 'arcane' : key === 'steel' || kind === 'mech' ? 'pulse' : 'slash';
    return { kind, palette: { base, shade, trim, glow }, pattern };
  }
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = x => (x = clamp(x), x*x*(3-2*x));
  // Animation phases evaluated by time, independent of refresh rate.
  function weights(u) {
    const rise = (a,b) => ease((u-a)/(b-a));
    const hit = rise(.54,.575) * (1-rise(.62,.89));
    return {
      charge: rise(.05,.34)*(1-rise(.34,.49)),
      strike: rise(.345,.49)*(1-rise(.63,.85)),
      flight: rise(.435,.555), hit,
      arc: rise(.36,.55)*(1-rise(.6,.93)),
      beam: rise(.41,.49)*(1-rise(.62,.73)), burst: rise(.53,.566)*(1-rise(.572,.76)),
      progress: clamp((u-.55)/.33), recoil: Math.sin(3.14*rise(.58,.87)),
    };
  }

  function core(T, scene, stage) {
    const obj = new T.Group(); scene.add(obj);
    const light = new T.MeshBasicMaterial({ color: 0xffc282 });
    const gem = stage.mesh(obj, new T.OctahedronGeometry(.58), light, 0, 1.52, 0);
    gem.scale.y = 1.65;
    const orbits = [0,1,2].map(i => stage.mesh(obj, new T.TorusGeometry(.88+i*.16,.024,6,72), light, 0,1.52,0));
    const aura = stage.flare(obj,0xff8751,3.3,1); aura.position.y=1.52;
    return { root: obj, pose(t, charge, strike, hit) {
      gem.rotation.y = 2*t;
      gem.position.y = 1.55 + .09*Math.sin(t*3);
      orbits.forEach((m,i) => m.rotation.set(.6+i,1.4*t+.32*i, .55*t+i));
      aura.material.opacity = .8 + .5*hit;
    } };
  }
  function makeScene(T, data) {
    const scene = new T.Scene(), camera = new T.PerspectiveCamera(32,1,.15,125);
    const stage = root.DuelStage(T, scene), V = T.Vector3;
    const { attacker, target, defending, av, tv } = data;
    const spacing = 2.34;
    const figure = (d, style) => style.kind === 'dragon'
      ? root.DuelEquipment(T,root.DuelDragons(T,d,style.palette),stage,style)
      : root.DuelFigures(T,d,style.palette,style.kind);
    const style = design(attacker);
    if (data.summon) return root.DuelArrival(T,scene,camera,stage,data,figure(attacker,style));
    function actor(d, side) {
      const style = d ? design(d) : { kind: 'core', palette: { glow: 0xff9350 } };
      const { kind, palette } = style;
      const model = d ? figure(d,style) : core(T,scene,stage);
      const node = new T.Group(); node.add(model.root); scene.add(node);
      const size = d ? .88 + Math.min(1, (d.level || 4) / 8) * .14 : 1;
      model.root.scale.setScalar(size);
      const seal = stage.circle(palette.glow, side * spacing, 1.85);
      const yaw = side < 0 ? -.39 : Math.PI + .39;
      function move(t, charge, strike, hit, advance, lift) {
        model.pose(t,charge,strike,hit);
        node.position.set(side * (spacing - advance + .34*hit + .14*charge), lift+.075*hit,0);
        node.rotation.y = yaw - side * .36 * strike;
        node.rotation.z = -side*hit*.16;
        seal.m.rotation.z = t*side*.29;
        seal.m.material.opacity = .66 + .28*charge;
        seal.shadow.position.x = node.position.x;
        seal.shadow.material.opacity = .98 - Math.min(.6,lift);
      }
      return { kind, model, node, glow: palette.glow, move };
    }
    const a = actor(attacker,-1), b = actor(target,1);
    const trail = root.DuelTrail(T,scene,stage,style.pattern,a.glow,a.model.pods);
    const melee = a.kind === 'knight' || a.kind === 'beast';
    const deflect = target && av < tv, draw = target && av === tv;
    const energy = stage.flare(scene,a.glow,1.6,1), white = stage.flare(scene,0xffffff,1,1);
    const impact = stage.flare(scene,0xffb34b,2,1), flash = stage.flare(scene,0xffffff,1,1);
    const light = new T.PointLight(a.glow,0,5); scene.add(light);
    const wave = stage.mesh(scene,new T.TorusGeometry(1,.014,6,64), new T.MeshBasicMaterial({
      color: deflect ? b.glow : a.glow, transparent:true, depthWrite:false, blending:T.AdditiveBlending
    }),0,0,0);
    const shaft = new T.Group(); scene.add(shaft);
    // Twisting filaments wrap the beam. All attack effects attach to moving weapons.
    const filaments = [0,1,2].map(i => {
      const points = Array.from({length:33}, (_,n) => {
        const r = .19 + .038*Math.sin(1.93*n);
        return new V(r*Math.cos(.37*n),n/32,r*Math.sin(.37*n));
      });
      const curve = new T.CatmullRomCurve3(points);
      const m = stage.mesh(shaft, new T.TubeGeometry(curve,42,.011,4),
        new T.MeshBasicMaterial({color:a.glow,transparent:true,blending:T.AdditiveBlending,depthWrite:false}),0,0,0);
      m.rotation.y = i * Math.PI*2/3;
      return m;
    });
    const focusRing = stage.mesh(scene,new T.PlaneGeometry(1,1), new T.MeshBasicMaterial({
      map:stage.sigilMap, transparent:true, blending:T.AdditiveBlending, color:a.glow, side:T.DoubleSide, depthWrite:false,
    }),0,0,0);
    const slash = stage.mesh(scene,new T.RingGeometry(1.21,1.29,36,1,-1.3,2.15),
      new T.MeshBasicMaterial({color:a.glow,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),0,0,0);
    const tubes = [0xffffff,a.glow,a.glow].map((color,i) => {
      const mat = new T.MeshBasicMaterial({color,transparent:true,opacity:[.98,.62,.18][i], depthWrite:false, blending:T.AdditiveBlending});
      const r = [.055,.125,.24][i];
      return stage.mesh(shaft,new T.CylinderGeometry(r,r*.7,1,12),mat,0,.5,0);
    });
    const shards = new T.InstancedMesh(new T.OctahedronGeometry(1),
      new T.MeshBasicMaterial({ color:0xffdfa0, transparent:true, blending:T.AdditiveBlending, depthWrite:false }), 68);
    shards.frustumCulled = false; scene.add(shards);
    const shield = stage.mesh(scene,new T.IcosahedronGeometry(1.46,1),
      new T.MeshBasicMaterial({ wireframe:true,color:0x6de3ff,transparent:true,depthWrite:false,blending:T.AdditiveBlending }),0,0,0);
    const up = new V(0,1,0), origin = new V(), end = new V(), focus = new V(), direction = new V(), shard = new T.Object3D();
    const winds = Array.from({length:shards.count}, (_,i) => {
      const k = i*2.4, z = Math.sin(8.51*i), r = .42 + ((i*17)%29)*.043;
      return new V(Math.cos(k)*r,Math.sin(k)*r+.38,z*r);
    });
    function sample(u, ratio, drag) {
      const t = u * 2.8, w = weights(u), {charge, strike, hit, progress} = w;
      const defend = defending || deflect;
      const kick = deflect ? w.recoil : (draw ? hit*.44 : 0);
      const lift = melee ? .5*Math.sin(Math.PI*clamp((u-.36)/.23)) : 0;
      a.move(t, charge, strike, kick, (melee ? 2.32 : .44)*w.arc, lift);
      b.move(t, 0, 0, hit*(defend ? .34 : 1), 0, 0);
      a.model.muzzle.getWorldPosition(origin);
      end.set(b.node.position.x-(defend ? 1.03 : .54),1.45,.14);
      if (melee) end.x -= .17;
      trail(t,w,origin,end);
      if (defend) {
        shield.position.set(b.node.position.x,1.37,0); shield.rotation.y=t;
        shield.material.opacity = .1*strike + .45*w.burst;
      } else shield.visible = false;
      energy.position.copy(origin); white.position.copy(origin);
      energy.scale.setScalar(1.78*charge+1.15*w.beam);
      white.scale.setScalar(.56*charge+.48*w.beam);
      shaft.visible = !melee && w.beam > .005 && w.flight > 0;
      direction.subVectors(end,origin);
      shaft.position.copy(origin);
      shaft.scale.set(w.beam, direction.length()*w.flight, w.beam);
      shaft.quaternion.setFromUnitVectors(up,direction.normalize());
      filaments.forEach((m,i) => { m.rotation.y = i*2.094+t*11; });
      focusRing.visible = !melee && w.charge+w.beam>.01;
      focusRing.position.copy(origin).addScaledVector(direction,.24);
      focusRing.rotation.set(t*4,1.1,0,'YXZ');
      focusRing.scale.setScalar((a.kind==='mage'?1.6:.84)*(.75*charge+w.beam));
      focusRing.material.opacity=.75*(charge+w.beam);
      slash.visible = melee && w.beam>.01;
      slash.position.set(a.node.position.x+.44,1.72,.39);
      slash.rotation.set(.24,-.23,1.16-2.45*ease((u-.42)/.24));
      slash.material.opacity = w.beam;
      tubes[2].scale.x = 1+.2*Math.sin(t*73);
      impact.position.copy(end); flash.position.copy(end);
      impact.scale.setScalar(4.7*w.burst); flash.scale.setScalar(2.6*w.burst);
      light.position.lerpVectors(origin,end,w.flight);
      light.intensity = 3.7*charge+6*w.beam+16*w.burst;
      wave.visible = shards.visible = progress > 0 && progress < 1;
      if (wave.visible) {
        wave.position.copy(end); wave.scale.setScalar(.32+progress*2.5);
        wave.rotation.y = 1.15-progress*.56; wave.material.opacity = (1-progress)*.86;
        const age = 1-(1-progress)**2;
        winds.forEach((v,i) => {
          shard.position.copy(end).addScaledVector(v, age*1.9);
          shard.position.y -= progress*progress*1.28;
          shard.quaternion.setFromUnitVectors(up,direction.copy(v).normalize());
          shard.scale.set(.025,.18,.025).multiplyScalar(1-progress);
          shard.updateMatrix(); shards.setMatrixAt(i,shard.matrix);
        });
        shards.instanceMatrix.needsUpdate = true;
      }
      stage.sparks.position.y = t*.2;
      stage.sparks.rotation.y = t*.03;
      // Portrait screens see a steeper diagonal view of the same two combatants.
      const portrait = ease((1.26-ratio)/.77), arc = Math.sin(u*3.14);
      const motion = data.steady ? 0 : 1;
      const close = motion * (1-portrait) * (.31*charge+.27*hit);
      const azimuth = motion*(-.18+.36*u-.28*charge+.23*hit) - portrait*.68 + drag;
      const elevation = .071 + motion*(.057*(1-arc)+.045*charge) + .29*portrait;
      const width = Math.max(11.92 - 3.38*portrait, ratio*6.18);
      const dist = Math.max(11.5, width*.84) * (1-motion*(.04*arc+.04*w.burst)-close);
      const shake = motion*.075*w.burst;
      const track = (hit-charge)*(1-portrait)*motion;
      focus.set(1.52*track+Math.sin(t*115)*shake, 1.14 + motion*.09*arc + .3*close + Math.cos(t*77)*shake,0);
      camera.aspect = ratio;
      camera.fov = 360/Math.PI*Math.atan(width/(2*Math.max(11.5,width*.84)*ratio));
      camera.position.set(Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation),Math.cos(azimuth)*Math.cos(elevation));
      camera.position.multiplyScalar(dist).add(focus);
      camera.lookAt(focus); camera.updateProjectionMatrix();
      stage.sky.position.copy(camera.position);
    }
    return { scene, camera, sample };
  }

  function dispose(scene) {
    const resources = new Set();
    scene.traverse(obj => {
      if (obj.isInstancedMesh) resources.add(obj);
      if (obj.geometry) resources.add(obj.geometry);
      if (obj.material) for (const m of [].concat(obj.material)) {
        resources.add(m); if (m.map) resources.add(m.map);
      }
    });
    for (const r of resources) r.dispose();
  }

  let renderer, active = false;
  function loadLibrary() {
    // Browsers cache imported modules, so only the first attack loads Three.
    let timer;
    const limit = new Promise((_,reject) => {
      timer = setTimeout(() => reject(new Error('3D renderer timeout')),4500);
    });
    return Promise.race([import('../vendor/three.min.js'), limit]).finally(() => clearTimeout(timer));
  }
  function context(T) {
    if (renderer?.getContext().isContextLost()) { renderer.dispose(); renderer = null; }
    if (!renderer) {
      const canvas = document.createElement('canvas'), opts = {antialias:true,alpha:false};
      const gl = canvas.getContext('webgl2',opts) || canvas.getContext('webgl',opts);
      if (!gl) throw new Error('WebGL unavailable');
      renderer = new T.WebGLRenderer({ canvas, context:gl, ...opts });
    }
    return renderer;
  }

  // Text is assigned via textContent. The preview never instantiates a duel.
  const cinema = root.DuelCinema;
  function captions(el,data) {
    const stat = (left) => {
      const mine = left ? data.mine : !data.mine;
      const label = left ? 'ATK' : !data.target ? 'LP' : data.defending ? 'DEF' : 'ATK';
      return `<div class="d3-panel ${mine ? 'ally' : 'foe'}"><small>${mine ? '我方' : '对手'}<i></i>${label} <b>${left ? data.av : data.tv}</b></small><strong></strong></div>`;
    };
    el.querySelector('.d3-vitals').innerHTML = `${stat(true)}<em>VS</em>${stat(false)}`;
    const labels = el.querySelectorAll('strong');
    labels[0].textContent = data.attacker.name;
    labels[1].textContent = data.target?.name || '生命核心';
    labels[2].textContent = data.attacker.name;
    const c = data.attacker;
    const rank = c.rank ? '阶级 ' + c.rank : '★ ' + c.level;
    el.querySelector('.d3-arrival small').textContent = `${rank}　·　ATK ${data.av}　/　DEF ${data.dv ?? c.def}`;
    el.querySelector('.d3-arrival div').textContent = (data.materials || []).map(m=>m.def.name).join(' ＋ ');
  }
  function overlay(data) {
    const el = document.createElement('dialog');
    el.className = 'battle3d';
    el.setAttribute('aria-label',data.preview ? '王牌演出预览' : data.summon ? '怪兽登场' : '怪兽战斗');
    el.innerHTML = `<div class="d3-glass"></div>
      <div class="d3-heading"><span></span></div>
      <button type="button" class="d3-sound"></button>
      <button type="button" class="d3-close" autofocus>${data.preview?'关闭  ×':'跳过  »'}</button>
      <div class="d3-vitals"></div>
      <div class="d3-arrival"><small></small><strong></strong><div></div></div>
      ${data.preview ? `<div class="d3-shots"><button data-shot="clash">攻击</button><button data-shot="summon">登场</button>
        ${data.target ? '<button class="d3-swap" aria-label="交换攻守双方">换边</button>' : ''}</div>
        <span class="d3-hint">拖动旋转视角</span>
        <div class="d3-controls"><button class="d3-play">暂停</button><input type="range" aria-label="演出进度" min="0" max="1000" value="0"><button class="d3-replay">重播</button></div>` : ''}`;
    captions(el,data);
    const mute=el.querySelector('.d3-sound');
    function soundLabel() {
      mute.textContent = cinema.prefs.sound ? '音效开' : '已静音';
      mute.setAttribute('aria-pressed',String(cinema.prefs.sound));
    }
    mute.onclick = () => { if (cinema.toggle()) soundLabel(); else mute.textContent='不可用'; };
    soundLabel();
    document.body.appendChild(el);
    return el;
  }

  function animate(T, gl, worlds, data, el) {
    let world = worlds[0], summon = data.summon, pattern = design(data.attacker).pattern;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function labelShot() {
      el.dataset.summon = summon || '';
      el.dataset.trail = pattern;
      el.querySelector('.d3-heading span').textContent = summon ? cinema.summons[summon]
        : data.preview ? '王牌预览' : data.target ? '怪兽战斗' : '直接攻击';
      el.querySelectorAll('[data-shot]').forEach(btn=>btn.setAttribute('aria-pressed',
        String((btn.dataset.shot==='summon')===!!summon)));
    }
    labelShot();
    const screen = gl.domElement;
    el.prepend(screen);
    const exit = el.querySelector('.d3-close'), toggle = el.querySelector('.d3-play'), track = el.querySelector('input');
    const duration = data.preview ? 3600 : Math.max(650, 2130*data.speed);
    return new Promise(resolve => {
      let done = false, id, last, w, h, drag = 0, grab = null, u = 0, paused = false;
      let previous, angle;
      function audio(at, next) {
        if (at < .06 && next >= .06) cinema.sound('charge',pattern);
        if (summon) {
          if (at < .42 && next >= .42) cinema.sound('appear',pattern);
        } else {
          if (at < .4 && next >= .4) cinema.sound('fire',pattern);
          if (at < .55 && next >= .55) cinema.sound(data.target && data.tv>=data.av ? 'ward' : 'impact',pattern);
        }
      }
      const hidden = () => { if (document.hidden && !data.preview) finish(true); };
      const finish = ok => {
        if (done) return;
        done = true; cancelAnimationFrame(id); clearTimeout(limit);
        document.removeEventListener('visibilitychange',hidden);
        screen.removeEventListener('webglcontextlost',lost);
        screen.onpointerdown = screen.onpointermove = screen.onpointerup = screen.onpointercancel = null;
        resolve(ok);
      };
      const lost = () => finish(false);
      // Background tabs and a stalled graphics driver cannot hold a game action open.
      const limit = data.preview ? null : setTimeout(()=>finish(true), duration+1500);
      document.addEventListener('visibilitychange',hidden);
      screen.addEventListener('webglcontextlost',lost);
      const render = () => {
        const width = Math.max(1,el.clientWidth), height = Math.max(1,el.clientHeight);
        if (width !== w || height !== h) {
          w=width; h=height;
          gl.setPixelRatio(Math.min(root.devicePixelRatio || 1, 1.65, Math.sqrt(1800000/(w*h))));
          gl.setSize(w,h,false);
        }
        world.sample(u,w/h,drag); gl.render(world.scene,world.camera);
      };
      const pause = flag => {
        paused = flag; last = null;
        toggle.textContent = u>=1 ? '播放' : paused ? '继续' : '暂停';
      };
      if (data.preview) {
        const reset = () => {
          drag=0; previous=undefined;
          u = reducedMotion ? (summon ? .73 : .25) : 0;
          track.value = Math.round(u*1000);
          pause(reducedMotion);
        };
        const change = next => {
          try {
            const index = next ? 1 : 0;
            if (!worlds[index]) worlds[index] = makeScene(T,{...data,summon:next});
            world=worlds[index]; summon=next; labelShot(); reset();
          } catch (_) { finish(false); }
        };
        reset();
        el.querySelectorAll('[data-shot]').forEach(btn => btn.onclick = () => {
          const next = btn.dataset.shot==='summon' ? cinema.summonType(data.attacker) : null;
          if (!!summon !== !!next) change(next);
        });
        const swap=el.querySelector('.d3-swap');
        if (swap) swap.onclick = () => {
          // Only the local preview descriptor is replaced. Never edit live deck preferences.
          data = { ...data, attacker:data.target, target:data.attacker, av:data.tv, tv:data.av, mine:!data.mine };
          pattern=design(data.attacker).pattern;
          captions(el,data);
          for (const item of worlds) if (item) dispose(item.scene);
          worlds.length=0;
          change(summon ? cinema.summonType(data.attacker) : null);
        };
        toggle.onclick = () => { if (u>=1) u=0; pause(!paused); };
        el.querySelector('.d3-replay').onclick = () => { u=0; pause(false); };
        track.oninput = () => { u=Number(track.value)/1000; pause(true); };
        screen.onpointerdown = e => { screen.setPointerCapture(e.pointerId); grab={x:e.clientX,drag}; };
        screen.onpointermove = e => { if (grab) drag = grab.drag+(grab.x-e.clientX)/w*3.14; };
        screen.onpointerup = screen.onpointercancel = () => { grab=null; };
      }
      exit.onclick = () => finish(true);
      el.oncancel = e => { e.preventDefault(); finish(true); };
      function frame(time) {
        if (done) return;
        try {
          const before = u;
          if (last != null && !paused) u = clamp(u+(time-last)/duration);
          if (u > before) audio(before,u);
          last = time;
          if (u >= 1 && !data.preview) return finish(true);
          if (data.preview && !paused) {
            track.value = Math.round(u*1000);
            if (u>=1) pause(true);
          }
          if (!paused || previous !== u || angle !== drag || w!==el.clientWidth || h!==el.clientHeight) {
            render(); previous=u; angle=drag;
          }
          id=requestAnimationFrame(frame);
        } catch (e) { console.warn('3D 画面绘制失败',e.message); finish(false); }
      }
      el.showModal();
      frame(performance.now());
      last = null;
    });
  }
  async function play(data) {
    if (!data?.attacker || active || !data.speed || (!data.preview && document.hidden)) return false;
    if (!cinema.cinematic(data)) return false;
    data = { ...data, steady:cinema.prefs.steady || matchMedia('(prefers-reduced-motion: reduce)').matches };
    active = true;
    const worlds=[];
    let el, gl;
    try {
      const T = await loadLibrary();
      gl = context(T);
      worlds.push(makeScene(T,data));
      el = overlay(data);
      return await animate(T,gl,worlds,data,el);
    } catch (e) {
      console.warn('无法播放 3D 战斗', e.message);
      return false;
    } finally {
      active=false;
      if (el) { el.close(); el.remove(); }
      for (const world of worlds) if (world) dispose(world.scene);
      if (worlds.length) gl.renderLists.dispose();
      if (gl) gl.domElement.remove();
    }
  }
  const api = { design, weights, play };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Duel3D=api;
})(globalThis);
