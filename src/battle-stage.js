// The observatory. Units are shared with the skinned actors, +Y is up.
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;

  // The floor and the two smaller seals share the same polar drafting tools.
  function dial(T, seal) {
    const canvas = document.createElement('canvas'), n = seal ? 512 : 1536;
    canvas.width = canvas.height = n;
    const c = canvas.getContext('2d');
    c.translate(n / 2, n / 2); c.scale(n / 1024, n / 1024);
    function ring(r, line, color, count = 1, fraction = 1) {
      c.lineWidth = line; c.strokeStyle = color;
      for (let i = 0; i < count; i++) {
        c.beginPath(); c.arc(0, 0, r, i * TAU / count, (i + fraction) * TAU / count); c.stroke();
      }
    }
    function spin(count, fn) {
      c.save();
      for (let i = 0; i < count; i++) { fn(i); c.rotate(TAU / count); }
      c.restore();
    }
    function line(x, y, x2, y2, w, color) {
      c.strokeStyle = color; c.lineWidth = w;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
    }
    if (seal) {
      ring(473, 2, '#fff'); ring(450, 10, '#fff', 12, .82); ring(433, 3, '#fff');
      ring(350, 4, '#fff'); ring(342, 2, '#fff'); ring(285, 2, '#fff');
      spin(72, i => line(0, 375, 0, i % 3 ? 402 : 422, i % 3 ? 3 : 8, '#fff'));
      spin(8, () => {
        line(0, 352, 250, -250, 3, '#fff'); line(-35, 394, 0, 476, 5, '#fff');
        line(35, 394, 0, 476, 5, '#fff');
      });
    } else {
      const grad = c.createRadialGradient(0, 0, 0, 0, 0, 512);
      grad.addColorStop(0, '#39527d'); grad.addColorStop(.6, '#253654'); grad.addColorStop(1, '#0e162c');
      c.fillStyle = grad; c.fillRect(-512, -512, 1024, 1024);
      spin(32, i => {
        c.fillStyle = i % 2 ? '#839ada10' : '#090e2016';
        c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 516, 0, TAU / 32); c.fill();
        line(0, 88, 0, 510, 1.6, '#060b1a'); line(1.6, 88, 1.6, 510, 1, '#93bed17f');
        line(0, 158, 119, 294, 1, '#a2b4c885');
        line(-119, 294, 0, 158, 1, '#a2b4c885');
        line(-42, 440, 0, 333, 2, '#ac9f8969'); line(42, 440, 0, 333, 2, '#ac9f8969');
      });
      const gold = '#b59969';
      for (const r of [86, 94, 155, 322, 330, 443, 453, 486, 504]) {
        ring(r, 5, '#0b1022'); ring(r - 2, 1.7, gold);
      }
      ring(479, 4, '#66c9ff', 32, .78);
      ring(312, 2, '#5fa1d6', 64, .62); ring(141, 4, '#799dc3', 64, .5);
      spin(8, () => {
        line(-29, 33, 0, 149, 3, gold); line(29, 33, 0, 149, 3, gold);
        line(0, 48, 0, 121, 2, '#6ea5c2');
      });
      spin(192, () => line(0, 459, 0, 469, 2, gold));
    }
    const map = new T.CanvasTexture(canvas);
    map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
    return map;
  }

  function halo(T) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const c = canvas.getContext('2d'), g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [t, a] of [[0, 1], [.1, .94], [.23, .55], [.46, .22], [.8, .045], [1, 0]]) g.addColorStop(t, 'rgba(255,255,255,' + a + ')');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(canvas);
  }

  function build(T, scene) {
    let seed = 33781;
    const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
    function mesh(parent, geo, mat, x, y, z) {
      const m = new T.Mesh(geo, mat);
      parent.add(m); m.position.set(x, y, z);
      return m;
    }
    const spriteMap = halo(T), sigilMap = dial(T, true);
    function flare(parent, color, size, alpha) {
      const obj = new T.Sprite(new T.SpriteMaterial({ map: spriteMap, transparent: true, color,
        blending: T.AdditiveBlending, depthWrite: false, opacity: alpha, fog: false }));
      obj.scale.setScalar(size); parent.add(obj); return obj;
    }
    const lit = (color, power, x, y, z) => {
      const l = new T.DirectionalLight(color, power); scene.add(l); l.position.set(x, y, z); return l;
    };
    scene.fog = new T.Fog(0x364675, 14, 48);
    scene.add(new T.HemisphereLight(0xc9e5ff, 0x89718d, 1.26));
    lit(0xffead2, 2.15, 2, 6, 4); lit(0x88d8ff, 3.5, -2, 3, -4);
    lit(0xffab75, 1.4, 5, 2, -3);

    // A sky dome behind all the physical scenery. Stars stay at infinity as the camera tracks the strike.
    const sky = mesh(scene, new T.SphereGeometry(80, 48, 32), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false,
      vertexShader: `varying vec3 dir;
        void main(){ dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `varying vec3 dir;
        float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.54);}
        float noise(vec2 p) {
          vec2 a=floor(p),b=fract(p); b=b*b*(3.-2.*b);
          return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
        }
        void main(){
          vec3 v=normalize(dir);
          vec2 q=vec2(atan(v.x,-v.z),v.y);
          float mist=noise(q*9.)*.50+noise(q*23.)*.24+noise(q*45.)*.14+noise(q*93.)*.08;
          float h=v.y+.065*(mist-.48);
          vec3 col=mix(vec3(.19,.26,.58),vec3(.018,.033,.15),smoothstep(-.095,.12,h));
          col=mix(col,vec3(.002,.006,.033),smoothstep(.06,.34,h));
          float veil=exp(-abs(h-.14-.16*sin(4.*q.x+mist))*12.)*mist*mist;
          col+=vec3(.18,.37,.9)*veil;
          col+=vec3(.78,.22,.075)*exp(-abs(h+.10)*17.);
          vec2 s=q*118.; float star=hash(floor(s));
          col+=vec3(.7,.86,1.)*step(.953,star)*(1.-smoothstep(0.,.18,length(fract(s)-.5)))*smoothstep(-.06,.12,h);
          // The brass arcs follow a partially eclipsed planet above the distant ridge.
          vec2 planet=q-vec2(.19,.187);
          float r=length(planet);
          float haze=exp(-abs(r-.09)*46.);
          col+=vec3(.13,.36,.72)*haze;
          if(r<.09) {
            float crescent=smoothstep(.082,.104,length(planet+vec2(.032,-.009)));
            col=vec3(.025,.053,.14)+vec3(.57,.85,1.)*(.18*haze+crescent*(.31+mist));
          }
          float ring=length(vec2(dot(planet,vec2(.948,.317)),dot(planet,vec2(-.317,.948))*4.6));
          if (r>.09 || planet.y<.317*planet.x) {
            col+=vec3(1.,.73,.42)*(.54*exp(-abs(ring-.175)*240.)+.45*exp(-abs(ring-.15)*385.));
          }
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`
    }), 0, 0, 0);
    sky.renderOrder = -5;
    const floor = mesh(scene, new T.CircleGeometry(7.1, 128),
      new T.MeshPhongMaterial({ map: dial(T, false), specular: 0x3b425b, shininess: 80 }), 0, -.02, 0);
    floor.rotation.x = -Math.PI / 2;
    mesh(scene, new T.CylinderGeometry(7.12, 6.9, 1.2, 96), new T.MeshPhongMaterial({ color: 0x172139 }), 0, -.63, 0);
    // Broken spires of the outer ring, batched into a handful of draw calls.
    const stone = new T.MeshPhongMaterial({ color: 0x253251, flatShading: true });
    const brass = new T.MeshPhongMaterial({ color: 0xab7740, specular: 0xffdeb2, shininess: 35 });
    const crystal = new T.MeshBasicMaterial({ color: 0x78caff });
    function instances(geo, mat, count, put) {
      const obj = new T.Object3D(), items = new T.InstancedMesh(geo, mat, count);
      for (let i = 0; i < count; i++) {
        put(obj, i); obj.updateMatrix(); items.setMatrixAt(i, obj.matrix);
      }
      scene.add(items);
    }
    const pillars = Array.from({ length: 20 }, (_, i) => {
      const a = (i + .5) * TAU / 20, r = i % 2 ? 10 : 12;
      return { x: Math.sin(a) * r, z: Math.cos(a) * r, h: .06 + (i % 3 === 0 ? 1.05 : 0) + random() * .38 };
    });
    instances(new T.CylinderGeometry(.51, .79, 1, 8), stone, pillars.length, (o, i) => {
      const { x, z, h } = pillars[i]; o.position.set(x, h / 2 - 1.8, z); o.scale.y = h + 3.6;
    });
    instances(new T.CylinderGeometry(.55,.53,.15,8), brass, pillars.length*2, (o, i) => {
      const { x,z,h } = pillars[i>>1]; o.position.set(x,h-(i%2)*.42,z);
    });
    instances(new T.OctahedronGeometry(.22), crystal, pillars.length, (o, i) => {
      const { x,z,h } = pillars[i]; o.position.set(x,h+.51,z); o.scale.set(.64,1.2,.64);
    });
    for (const {x,z,h} of pillars) flare(scene, 0x379eff, 1.65, .68).position.set(x,h+.51,z+.23);
    instances(new T.DodecahedronGeometry(1), stone, 126, (o, i) => {
      const a = i * 2.4, r = 19 + random()*17;
      o.position.set(Math.cos(a)*r,-6.5,Math.sin(a)*r);
      o.rotation.set(random()*.63,random()*TAU,random()*.62);
      o.scale.set(1.7+random()*3, 5+random()*5.1, 3);
    });
    const starPos = [];
    for (let i=0;i<340;i++) starPos.push(random()*21-10.5,random()*9-.5,random()*12-9);
    const sparks = new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(starPos,3)),
      new T.PointsMaterial({ color: 0xffd799, size: .049, map:spriteMap, transparent:true, blending:T.AdditiveBlending, depthWrite:false }));
    scene.add(sparks);
    function circle(color, x, radius) {
      const m = mesh(scene, new T.PlaneGeometry(2*radius, 2*radius),
        new T.MeshBasicMaterial({ map:sigilMap, transparent:true, blending:T.AdditiveBlending, color, depthWrite:false }),x,.01,0);
      m.rotation.x = -Math.PI/2;
      const shadow = mesh(scene, new T.PlaneGeometry(4.8, 3.5), new T.MeshBasicMaterial({
        map:spriteMap, transparent:true, color:0x010312, depthWrite:false, opacity:.97 }), x,.025,0);
      shadow.rotation.x = -Math.PI/2;
      return { m, shadow };
    }
    return { flare, mesh, circle, sky, sparks, sigilMap };
  }
  root.DuelStage = build;
})(globalThis);

// 时间由对局和预览统一传入。材质、粒子与骨骼全由当前帧求值，向前/向后拖动结果一致。
(function (root) {
  'use strict';
  const tau = Math.PI*2;
  const clamp = x => Math.max(0, Math.min(1,x));
  const blend = x => (x=clamp(x), x*x*(3-2*x));
  const lit = (T,color,props) => new T.MeshBasicMaterial({
    color, transparent:true, blending:T.AdditiveBlending, depthWrite:false, side:T.DoubleSide, ...props
  });
  const elements = {
    fusion: [0xe676ff,0xff973d], synchro: [0x65ffd2,0xe1ffab],
    xyz: [0xffb727,0xfef1a8], ritual: [0x388bff,0x64fbff],
    tribute: [0xffad47,0xfff2a3], special: [0x74cfff,0xdccbff],
  };

  function instances(T,scene,shape,material,count) {
    const mesh = new T.InstancedMesh(shape,material,count), obj = new T.Object3D();
    mesh.frustumCulled = false; scene.add(mesh);
    return (strength, pose) => {
      mesh.visible = strength > .001;
      if (!mesh.visible) return;
      material.opacity = strength;
      for (let i=0; i<count; i++) {
        pose(obj,i,i/count);
        obj.updateMatrix(); mesh.setMatrixAt(i,obj.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
  }

  // Moving equipment sits in local space, so the silhouette follows both
  // the combat pose and the turntable view. A pair of gun pods can fire
  // independently from the main beam, with one shared collision point.
  root.DuelEquipment = function(T,model,stage,{kind,palette,pattern}) {
    if (kind!=='dragon') return model;
    const parent=model.root, pose=model.pose;
    if (pattern==='pulse') {
      const armor = new T.MeshPhongMaterial({color:palette.shade,flatShading:true,specular:0xabc7ff,shininess:65});
      const fins = new T.MeshPhongMaterial({color:palette.base,flatShading:true});
      const nozzle = new T.MeshBasicMaterial({color:palette.glow});
      const pods=[-1,1].map(s=>{
        const group=new T.Group(); parent.add(group);
        const barrel=(x,length,radius,mat) => {
          const part=stage.mesh(group,new T.CylinderGeometry(radius,radius*1.08,length,8),mat,x,0,0);
          part.rotation.z=-Math.PI*.5;
        };
        barrel(0,.84,.155,armor);
        barrel(-.25,.52,.20,fins);
        barrel(-.06,.08,.21,nozzle);
        barrel(.24,.095,.18,fins);
        barrel(.43,.045,.11,nozzle);
        const pin=stage.mesh(group,new T.OctahedronGeometry(.24),fins,-.32,.18,0);
        pin.rotation.z=.64; pin.scale.set(.35,1.8,.29);
        const muzzle = stage.flare(group,palette.glow,.78,.45);
        muzzle.position.x=.49;
        return {group,muzzle,s};
      });
      model.pods=pods.map(o=>o.muzzle);
      model.pose=(t,c,h,r)=>{
        pose(t,c,h,r);
        for (const {group,muzzle,s} of pods) {
          group.position.set(.42+.16*c-.11*h,1.32+.12*Math.sin(4*t+s)+.26*c,s*(1.04+.49*c+.37*h));
          group.rotation.y=s*(.24+.21*h);
          group.rotation.z=.03*Math.sin(3*t);
          muzzle.material.opacity=.36+.64*c+.49*h;
        }
      };
    } else if (pattern==='star' || pattern==='petal') {
      const rose=pattern==='petal';
      const wheel=new T.Group(); parent.add(wheel);
      const color=rose?0xff98c2:0x60ffeb;
      const metal = new T.MeshPhongMaterial({color,emissive:color,emissiveIntensity:.5,flatShading:true});
      const band = stage.mesh(wheel,new T.TorusGeometry(1,.013,5,72),lit(T,color),0,0,0);
      const n=rose?12:8;
      for (let i=0;i<n;i++) {
        const a=tau*i/n;
        const stone=stage.mesh(wheel,new T.OctahedronGeometry(1),metal,Math.cos(a),Math.sin(a),0);
        stone.rotation.z=a;
        stone.scale.set(rose ? .32 : .17,rose ? .14 : .061,.055);
      }
      model.pose=(t,c,h,r)=>{
        pose(t,c,h,r);
        wheel.position.set(-.31,2.44+.12*Math.sin(2.6*t),0);
        wheel.rotation.set(-1.08,.36+.18*h,.8*t,'YXZ');
        wheel.scale.setScalar(.99+.4*c-.09*h);
        band.material.opacity=.44+.53*c;
      };
    }
    return model;
  };
  // Distinct volumes. Fusion spirals converge from opposite directions. Synchro
  // rings rise through the level stars, while Xyz materials orbit a dark core.
  root.DuelArrival = function(T,scene,camera,stage,data,model) {
    const how = data.summon, [a,b] = elements[how] || elements.special;
    const fusion=how==='fusion', synchro=how==='synchro', eclipse=how==='xyz', ritual=how==='ritual';
    const count = Math.min(12, data.attacker.rank || data.attacker.level || 6);
    const base = stage.circle(a,0,2.65);
    const node = new T.Group(); node.add(model.root); scene.add(node);
    const ribbon = (color,side) => {
      const loop = new T.CatmullRomCurve3(Array.from({length:73},(_,i)=>{
        const f=i/72, r = .22 + f*2.6, angle = side*Math.PI + f*tau*1.4;
        return new T.Vector3(Math.cos(angle)*r, f*2.65, Math.sin(angle)*r);
      }));
      return stage.mesh(scene,new T.TubeGeometry(loop,84,.055,6),lit(T,color),0,0,0);
    };
    const paths = fusion ? [ribbon(a,0),ribbon(b,1)] : [];
    const halos = Array.from({length:synchro?4:2},(_,i) =>
      stage.mesh(scene,new T.TorusGeometry(1,.018,6,96),lit(T,i%2?b:a),0,0,0));
    const sigil = stage.mesh(scene,new T.PlaneGeometry(5.8,5.8),lit(T,a,{map:stage.sigilMap}),0,1.7,-1.55);
    const obsidian = eclipse && stage.mesh(scene,new T.SphereGeometry(1,48,36),
      new T.MeshBasicMaterial({color:0x0d0a1c}),0,1.65,-.2);
    const energy = stage.flare(scene,a,6,1), flash = stage.flare(scene,b,5,1);
    const key = new T.PointLight(a,0,6); scene.add(key);
    const beam = instances(T,scene,new T.CylinderGeometry(.008,.045,1,5),lit(T,a),ritual ? 16 : 28);
    const dust = instances(T,scene,new T.OctahedronGeometry(1),lit(T,b),90);
    const motes = Array.from({length:eclipse ? Math.min(data.materials?.length||2,6) : count},(_,i)=>{
      const point = stage.flare(scene,i%2?b:a,.84,.92);
      const gem = stage.mesh(scene,new T.OctahedronGeometry(.1),lit(T,b),0,0,0);
      return {point,gem};
    });
    function sample(u,ratio,drag) {
      const t = u*3, rise=(from,to)=>blend((u-from)/(to-from));
      const open=rise(0,.29), enter=rise(.29,.55), release=rise(.45,.67);
      const power=open*(1-rise(.42,.76)), snap=rise(.31,.42)*(1-rise(.42,.59));
      const after=rise(.56,.86), turn = data.steady ? 0 : 1-rise(0,.74);
      const height = 1.75;
      node.visible=enter>.001;
      node.scale.setScalar(.01+.99*enter);
      node.rotation.y = -.63 - .94*turn;
      node.position.y = .75*(1-release)-.08*Math.sin(Math.PI*after);
      model.pose(t,.86*enter*(1-release),.52*Math.sin(Math.PI*after),0);
      base.m.rotation.z=t*.38; base.m.material.opacity=.48+.48*open;
      base.shadow.material.opacity=.97*release;
      sigil.rotation.set(0,.75*turn,-t*.46,'YXZ');
      sigil.position.y=height;
      sigil.scale.setScalar(.25+.8*open-.28*after);
      sigil.material.opacity=(.68*power+.36*enter)*(1-after*.7);
      key.position.set(0,.9,1.7);
      key.intensity=5*power+18*snap;
      energy.position.set(0,height,-.42); energy.scale.setScalar(6.6*open);
      energy.material.opacity=.89*power+.41*release;
      flash.position.set(0,height,1.13); flash.scale.setScalar(7*snap); flash.material.opacity=.85*snap;
      if (obsidian) { obsidian.visible=power>.01; obsidian.scale.setScalar(1.37*power); }
      for (const arm of paths) {
        arm.rotation.y = -u*tau*1.66;
        arm.position.y = .21 + snap*.42;
        arm.scale.setScalar(.4 + .6*open + .42*release);
        arm.material.opacity=.55*power;
      }
      halos.forEach((ring,i)=>{
        const k = rise(.05+i*.061,.54+i*.047);
        const r = 1.24 + k*1.56;
        ring.rotation.set(eclipse ? .35 : Math.PI*.5,0,t);
        ring.position.set(0,eclipse ? height : .08+k*(synchro ? 3.4 : 1.15),0);
        ring.scale.setScalar(eclipse ? (1.34+i*.14)*power : r);
        ring.material.opacity=.96*power*(1-k);
      });
      motes.forEach(({point,gem},i)=>{
        const angle=t*2+i*tau/motes.length;
        const r = eclipse ? 2.2-.37*power : 2.15*(1-enter)+.62;
        const y=height+Math.sin(angle)*(synchro ? .9 : .57);
        const opacity=eclipse ? open : power;
        point.position.set(Math.cos(angle)*r,y,Math.sin(angle)*r);
        point.material.opacity=opacity;
        gem.position.copy(point.position); gem.rotation.set(t,angle,t);
        gem.scale.set(opacity,1.45*opacity,opacity);
      });
      beam(.58*power,(o,i,f)=>{
        const angle=f*tau, r=ritual ? 2.4 : 1.1+(13*i%19)*.089;
        const h=ritual ? 4.8 : 1+(11*i%13)*.28;
        o.position.set(Math.sin(angle)*r,.05+h*.5,Math.cos(angle)*r);
        o.scale.set(ritual?1.75:1,h,1);
        o.rotation.y=t*.44;
      });
      dust(open*(1-.8*after),(o,i,f)=>{
        const angle=f*tau*19, k=(i*.577 + u*.88)%1, r=.2+k*(2.1+release*1.5);
        o.position.set(Math.cos(angle)*r,4.6*k,Math.sin(angle)*r);
        o.rotation.set(t,angle,angle);
        o.scale.set(.023,.095,.023).multiplyScalar(Math.sin(k*Math.PI));
      });
      stage.sparks.position.y=t*.31; stage.sparks.rotation.y=t*.12;
      const az=.02+drag+.77*turn, el=data.steady ? .10 : .043+.25*(1-enter)+.07*after;
      const distance=10.9;
      const width = Math.max(6.6,ratio*6.36) * (data.steady ? 1 : 1 + .14*turn - .05*after);
      camera.aspect=ratio;
      camera.fov=360/Math.PI*Math.atan(width/(2*distance*ratio));
      camera.position.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el));
      camera.position.multiplyScalar(distance); camera.position.y+=1.35;
      camera.lookAt(0,1.35,0); camera.updateProjectionMatrix();
      stage.sky.position.copy(camera.position);
    }
    return {scene,camera,sample};
  };

  // Attack variants share the same muzzle and collision point, including after dragging the camera.
  root.DuelTrail = function(T,scene,stage,pattern,color,pods=[]) {
    const frost = pattern==='frost', fire=pattern==='fire', petal=pattern==='petal', arcane=pattern==='arcane';
    const circuit=pattern==='pulse', star=pattern==='star';
    const secondary = frost ? 0xa2efff : fire ? 0xff9428 : petal ? 0xff71ae : arcane ? 0xe5adff : star ? 0xffeda8 : color;
    const bits=instances(T,scene,petal ? new T.SphereGeometry(1,6,4) : new T.OctahedronGeometry(1),lit(T,secondary),44);
    const ringCount = arcane ? 3 : circuit ? 6 : 2;
    const rings=Array.from({length:ringCount},(_,i) => stage.mesh(scene,
      arcane ? new T.PlaneGeometry(2,2) : new T.TorusGeometry(1,.027,6,48),
      lit(T,i%2?secondary:color,arcane?{map:stage.sigilMap}:{}),0,0,0));
    const planeNormal = new T.Vector3(0,0,1), axis = new T.Vector3();
    const fireballs = fire ? Array.from({length:9},(_,i) => stage.flare(scene,i%2 ? color : secondary,.9,.7)) : [];
    const podBeams=pods.map(pod=>({
      pod, origin:new T.Vector3(),
      tube:stage.mesh(scene,new T.CylinderGeometry(.026,.065,1,8),lit(T,0x42caff),0,0,0),
    }));
    const up = new T.Vector3(0,1,0);
    return function(t,w,from,to) {
      const amount = Math.min(1,w.charge+w.beam);
      axis.subVectors(to,from).normalize();
      rings.forEach((ring,i)=>{
        const f = (i+1)/(ringCount+1);
        ring.visible=amount>.01;
        ring.position.lerpVectors(from,to,arcane ? f*.42 : f*w.flight);
        ring.quaternion.setFromUnitVectors(planeNormal,axis);
        ring.rotateZ((i%2?1:-1)*t*3);
        ring.scale.setScalar((arcane ? 1.24-.75*f : circuit ? .34+Math.sin(19*t+i)*.12 : .3+.29*f)*amount);
        ring.material.opacity=.72*amount;
      });
      fireballs.forEach((orb,i)=>{
        const f=i/9;
        orb.position.lerpVectors(from,to,f*w.flight);
        orb.position.y+=.125*Math.cos(i*2+t*17);
        orb.scale.setScalar((1-.46*f)*w.beam*1.43);
        orb.material.opacity=.64*w.beam;
      });
      for (const {pod,tube,origin} of podBeams) {
        tube.visible=w.beam>.01 && w.flight>0;
        if (!tube.visible) continue;
        pod.getWorldPosition(origin);
        tube.position.lerpVectors(origin,to,w.flight*.5);
        axis.subVectors(to,origin);
        tube.scale.set(w.beam,axis.length()*w.flight,w.beam);
        tube.quaternion.setFromUnitVectors(up,axis.normalize());
      }
      bits(Math.min(1,amount + w.hit),(o,i,f)=>{
        const k=(f*17+t*1.45)%1, a=f*tau*9+t*(star?2:5);
        const r=(.14+(i%5)*.088)*(w.charge ? 1.9 : 1)+w.hit*k*1.35;
        o.position.lerpVectors(from,to,w.hit ? .65+k*.5 : k*w.flight);
        o.position.y+=r*Math.sin(a);
        o.position.z+=r*Math.cos(a);
        o.rotation.set(a,t+i,star ? a : 1.32+.33*Math.cos(a));
        o.scale.set(petal ? .079 : .036,frost ? .325 : petal ? .14 : .075,.017).multiplyScalar(Math.sin(k*Math.PI));
      });
    };
  };
})(globalThis);
