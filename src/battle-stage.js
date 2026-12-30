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
