(function (root) {
  'use strict';

  // Local X is forward. Each rigid joint gets one faceted surface and, where
  // needed, a second batch of luminous inlays. No external meshes or textures.
  root.DuelDragons = function (THREE, def, palette) {
    const { sin, cos, PI } = Math, V = THREE.Vector3;
    const color = x => new THREE.Color(x);
    const mix = (a, b, w) => a.clone().lerp(b, w);
    const tint = (a, w) => a.clone().multiplyScalar(w);
    const base = color(palette.base), shade = color(palette.shade);
    const trim = color(palette.trim), glow = color(palette.glow);
    const mounted = def?.id === 'p37818794', jet = def?.id === 'p30576089';
    const royal = trim.r > .6 && trim.g > .22 && trim.b < .3 && base.b > base.g;
    const ice = !royal && base.b > .66 && base.g > .5;
    const coal = !ice && !royal && glow.r > .75 && glow.g < .14;
    const white = color(0xffffff), ink = tint(shade, .16), bone = mix(trim, white, .8);
    const plate = mix(base, trim, royal ? .14 : .23);
    const edge = mix(trim, white, ice ? .42 : .12), skin = mix(shade, base, .34);
    const inside = mix(ink, color(0x510d38), .6), accent = mix(glow, white, .19);
    const surface = new THREE.MeshPhongMaterial({
      vertexColors: true, side: THREE.DoubleSide, shininess: ice ? 46 : 32,
      specular: ice ? 0x627a88 : 0x5e505d, flatShading: true,
    });
    const enamel = new THREE.MeshPhongMaterial({
      vertexColors: true, side: THREE.DoubleSide, emissive: glow, emissiveIntensity: .72,
      specular: 0xffffff, shininess: 44, flatShading: true,
    });
    const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
    const lerp = (a, b, k) => add(a, scale(sub(b, a), k));
    const v = a => new V(a[0], a[1], a[2]);
    const sides = [-1, 1], origin = [0, 0, 0];
    const batches = new Map();
    function joint(parent, name, p = origin) {
      const g = new THREE.Group();
      g.name = name;
      g.position.set(...p);
      if (parent) parent.add(g);
      batches.set(g, [null, null]);
      return g;
    }
    function tri(g, a, b, c, ca, cb = ca, cc = ca, lit = false) {
      const parts = batches.get(g);
      const buf = parts[+lit] || (parts[+lit] = { xyz: [], rgb: [] });
      buf.xyz.push(...a, ...b, ...c);
      buf.rgb.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
    }
    function flush() {
      for (const [g, parts] of batches) parts.forEach((part, i) => {
        if (!part) return;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(part.xyz, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(part.rgb, 3));
        geo.computeVertexNormals();
        const mesh = new THREE.Mesh(geo, i ? enamel : surface);
        mesh.name = g.name + (i ? ' · inlay' : ' · shell');
        g.add(mesh);
      });
      batches.clear();
    }

    // Elliptical cross sections follow a centreline. Keeping a consistent
    // lateral vector lets the vertebrae, head and bent talons share this loft.
    function tube(g, knots, paint, n = 7, lit = false, lateral = [0, 0, 1]) {
      const rings = knots.map((p, i) => {
        if (!p[3]) return null;
        const axis = v(knots[Math.min(i + 1, knots.length - 1)]).sub(v(knots[Math.max(0, i - 1)])).normalize();
        const up = v(lateral).cross(axis);
        if (up.lengthSq() < .0001) up.set(1, 0, 0).cross(axis);
        up.normalize();
        const side = axis.clone().cross(up);
        return Array.from({ length: n }, (_, j) => {
          const a = 2 * PI * j / n;
          return v(p).addScaledVector(up, cos(a) * p[3]).addScaledVector(side, sin(a) * (p[4] ?? p[3])).toArray();
        });
      });
      knots.forEach((p, i) => {
        const ring = rings[i], prev = rings[i - 1];
        for (let j = 0; j < n; j++) {
          const col = typeof paint === 'function' ? paint(i, j, cos((j + .5) * 2 * PI / n)) : paint;
          const k = (j + 1) % n;
          if (i && ring && prev) {
            tri(g, prev[j], ring[j], ring[k], col);
            tri(g, prev[j], ring[k], prev[k], col);
          } else if (ring) tri(g, ring[j], ring[k], (knots[i - 1] || p).slice(0, 3), col);
          else if (prev) tri(g, prev[j], p.slice(0, 3), prev[k], col);
          if (ring && i === knots.length - 1) tri(g, ring[j], p.slice(0, 3), ring[k], col);
        }
      });
    }
    function oval(g, p, r, c, n = 8, lit = false) {
      tube(g, [-1, -.65, 0, .65, 1].map(x => {
        const w = Math.sqrt(1 - x * x);
        return [...add(p, [r[0] * x, 0, 0]), r[1] * w, r[2] * w];
      }), c, n, lit);
    }
    function horn(g, a, b, c, r, col = trim, tip = edge, depth = 1) {
      tube(g, [[...a, r, r * depth], [...b, r * .57, r * .57 * depth], [...c, 0]],
        (i, j) => j === 4 ? tint(col, .62) : i === 2 ? tip : col, 6);
    }
    // Chamfered scales, with a darker reverse face when they leave the body.
    function facet(g, rim, peak, c, lit = false) {
      const center = scale(rim.reduce(add, origin), 1 / rim.length);
      const back = lerp(center, peak, -.35);
      const low = tint(c, .64), high = mix(c, white, .082);
      rim.forEach((p, i) => {
        const q = rim[(i + 1) % rim.length];
        tri(g, p, q, peak, i % 3 ? c : high, c, high, lit);
        tri(g, q, p, back, low, low, low, lit);
      });
    }
    const hide = (i, j, h) => h < -.45 ? skin : h < 0 ? mix(skin, base, .52) : h > .7 ? plate : base;
    const beast = joint(null, 'Winged drake');
    const torso = joint(beast, 'Breast');
    tube(torso, [
      [-.96, 1.03, 0, .14], [-.71, 1.05, 0, .32, .33], [-.41, 1.08, 0, .38, .372],
      [-.13, 1.11, 0, .39, .38], [.16, 1.17, 0, .48, .44], [.41, 1.24, 0, .44, .38],
      [.58, 1.29, 0, .28, .26], [.65, 1.31, 0, .12],
    ], hide, 12);
    for (const s of sides) {
      const p = (x, y, z) => [x, y, z * s];
      for (let i = 0; i < 5; i++) {
        const x = .42 - .195 * i, y = 1.2 - .036 * i, z = i < 2 ? .403 : .35;
        facet(torso, [p(x, y + .12, z * .87), p(x - .2, y + .2, z * .84),
          p(x - .36, y + .085, z), p(x - .16, y - .14, z), p(x + .03, y - .18, z * .85)],
        p(x - .12, y + .04, z + .072), i % 2 ? base : plate);
      }
      for (let i = 0; i < 5; i++) {
        const x = .57 - .203 * i, y = .92 - .04 * Math.min(i, 2), z = i < 2 ? .32 : .29;
        facet(torso, [p(x, y + .15, z), p(x - .23, y + .03, z + .04),
          p(x - .27, y - .107, .082), p(x - .04, y - .154, .02)],
        p(x - .057, y - .064, .24), mix(shade, trim, .4));
      }
      facet(torso, [p(.588, 1.29, .04), p(.5, 1.25, .28), p(.53, 1.01, .23), p(.549, .848, 0)],
        p(.661, 1.09, .12), trim);
    }
    facet(torso, [[.645, 1.26, 0], [.646, 1.09, .092], [.602, .945, 0], [.646, 1.09, -.092]],
      [.72, 1.114, 0], glow, true);
    for (let i = 0; i < 5; i++) {
      const x = .18 - .21 * i, y = 1.58 - i * .055;
      horn(torso, [x, y - .08, 0], [x - .117, y + .088, 0], [x - .28, y + .181, 0], .111, plate, trim, .55);
    }

    // Each link extends down its local +X. The pose supplies absolute pitch
    // angles, so lifting the neck needn't throw the aim of the mouth off axis.
    const lengths = [.376, .369, .354], neck = [];
    lengths.forEach((len, i) => {
      const g = joint(neck[i - 1] || torso, 'Neck ' + i, i ? [lengths[i - 1], 0, 0] : [.33, 1.262, 0]);
      neck.push(g);
      const r = .304 - .048 * i;
      tube(g, [[-.09, 0, 0, r], [.07, 0, 0, r + .017], [len - .06, 0, 0, r - .034],
        [len + .083, 0, 0, r - .042]], hide, 10);
      for (const s of sides) {
        for (const a of [0, .176]) {
          facet(g, [[a, -.065, s * r * .9], [a + .178, -.03, s * r * .89],
            [a + .19, -r * .83, 0], [a + .03, -r * 1.08, 0]],
          [a + .096, -r * .78, s * r * .7], mix(shade, trim, i === 2 ? .53 : .68));
        }
        facet(g, [[-.112, r * .84, s * r * .59], [.128, r, 0], [.29, .04, s * r * .89],
          [.1, -.055, s * r], [-.12, .064, s * r * 1.09]],
        [.056, r * .52, s * r * 1.106], plate);
        tri(g, [.092, .018, s * r * 1.07], [.179, .068, s * r * 1.02],
          [-.025, .048, s * r * 1.116], glow, glow, accent, true);
      }
      horn(g, [.165, r * .78, 0], [.047, r + .104, 0], [-.137, r + .205, 0], .104, plate, trim, .62);
    });
    const head = joint(neck[2], 'Crown', [lengths[2], 0, 0]);
    const jaw = joint(head, 'Mandible', [.082, -.081, 0]);
    const muzzle = new THREE.Object3D();
    muzzle.name = 'Breath';
    head.add(muzzle);
    tube(head, [[-.167, .012, 0, .11, .155], [-.076, .052, 0, .209, .235],
      [.108, .08, 0, .211, .243], [.279, .042, 0, .124, .182],
      [.461, .021, 0, .092, .14], [.544, .031, 0, .101, .12], [.588, .015, 0, .067, .089]],
    (i, j, h) => h < -.68 ? inside : h < -.32 ? skin : h > .66 ? plate : base, 10);
    tube(jaw, [[-.078, -.013, 0, .064, .149], [.07, -.032, 0, .079, .18],
      [.285, -.031, 0, .055, .133], [.437, -.011, 0, .05, .107], [.49, .009, 0, .033, .069]],
    (i, j, h) => h > .34 ? inside : h < -.47 ? plate : skin, 8);
    oval(jaw, [.208, .018, 0], [.195, .022, .108], mix(inside, glow, .27));
    oval(head, [.132, -.092, 0], [.086, .048, .088], glow, 7, true);
    for (const s of sides) {
      const p = (x, y, z) => [x, y, z * s];
      // Eye set into a dark angular socket under the projecting brow.
      facet(head, [p(-.118, .128, .185), p(.028, .172, .246), p(.258, .102, .199),
        p(.139, -.058, .216), p(-.201, -.106, .324)], p(-.019, .01, .31), skin);
      facet(head, [p(.01, .176, .26), p(.144, .174, .246), p(.308, .076, .182),
        p(.127, .045, .264)], p(.146, .098, .274), ink);
      facet(head, [p(.049, .151, .268), p(.168, .14, .253), p(.274, .082, .21),
        p(.132, .062, .267)], p(.152, .108, .285), accent, true);
      tri(head, p(.141, .143, .281), p(.17, .128, .286), p(.154, .071, .289), ink);
      facet(head, [p(-.16, .256, .25), p(.14, .228, .191), p(.327, .112, .175),
        p(.141, .153, .276), p(-.081, .186, .305)], p(.043, .242, .29), royal ? trim : plate);
      horn(head, p(-.005, .023, .215), p(-.151, .021, .301), p(-.344, -.085, .384), .084, plate, trim, .72);
      horn(head, p(.056, -.035, .21), p(-.078, -.086, .257), p(-.209, -.194, .286), .07, base, plate, .5);
      facet(head, [p(.263, .106, .156), p(.514, .114, .073), p(.59, .015, .092), p(.323, -.022, .153)],
        p(.443, .052, .162), plate);
      oval(head, p(.501, .086, .119), [.047, .017, .022], ink, 6);
      for (let j = 0; j < 5; j++) {
        const x = .235 + j * .073, z = .158 - .013 * j;
        const len = j === 3 ? .138 : .078 - j * .004;
        horn(head, p(x, -.027, z), p(x + .005, -.067, z), p(x - .016, -.04 - len, z - .006), j === 3 ? .037 : .027, bone, white);
        if (j < 4) horn(jaw, p(x - .045, -.019, z - .015), p(x - .045, .018, z - .014),
          p(x - .058, .059, z - .023), .024, bone, white);
      }
      if (coal) {
        tube(head, [p(-.017, .171, .147).concat(.112), p(-.232, .287, .231).concat(.116),
          p(-.395, .211, .352).concat(.087), p(-.405, .065, .391).concat(.056), p(-.271, -.018, .389).concat(0)],
        i => i === 3 ? trim : i === 4 ? edge : skin);
        horn(head, p(-.065, .212, .113), p(-.204, .417, .171), p(-.34, .536, .108), .089, base, trim);
      } else {
        horn(head, p(.007, .179, .128), p(-.149, .354, .212),
          royal ? p(-.324, mounted ? .501 : .594, .257) : p(-.531, .471, .348), .117, royal ? trim : plate, edge, .67);
        horn(head, p(-.07, .125, .214), p(-.245, .234, .31),
          p(-.459, .273, .419), .08, royal ? trim : base, edge, .6);
      }
      if (ice || royal) {
        facet(head, [p(.098, .204, .12), p(-.146, .299, .112), p(-.254, .539, .18), p(-.044, .336, .185)],
          p(-.119, .383, .19), glow, true);
      }
    }
    horn(head, [.187, .201, 0], [0, .356, 0], royal ? [-.11, mounted ? .547 : .708, 0] : [-.231, .433, 0],
      royal ? .128 : .097, plate, trim, .58);
    facet(head, [[-.069, .337, 0], [.103, .248, .116], [.354, .142, 0], [.103, .248, -.116]],
      [.163, .295, 0], trim);
    facet(head, [[.102, .294, 0], [.169, .273, .058], [.261, .218, 0], [.169, .273, -.058]],
      [.184, .301, 0], accent, true);

    // Radial spars, with a separate curved sail between each pair. The
    // scallops and the shallow camber are actual geometry on both wings.
    const wings = [];
    for (const s of sides) {
      // Leave room over the saddle and open the wing roots for the engines.
      const sweep = mounted ? .429 : jet ? .083 : 0;
      const shoulder = [.226 - sweep, 1.417, s * .302];
      const g = joint(torso, 'Wing ' + s, shoulder);
      const p = (x, y, z) => sub([x - sweep * Math.max(.08, 1 + Math.min(x, 0) * .473), y, z * s], shoulder);
      const elbow = p(-.407, 1.97, .871), wrist = p(.045, 2.524, 1.437);
      const anchor = p(-.77, 1.252, .228);
      const tips = [p(-.303, 3.026, 1.966), p(-1.265, 2.88, 2.088), p(-1.965, 2.325, 2.002),
        p(-2.003, 1.804, 1.542), p(-1.537, 1.432, 1.117)];
      const sailDark = mix(shade, ink, .23), sailMid = mix(shade, glow, ice ? .26 : .14);
      const sailLight = mix(base, glow, ice ? .48 : .64);
      const curve = (a, b, u) => add(lerp(a, b, u), [0, .07 * sin(PI * u), 0]);
      function web(hub, a, b, notch) {
        const grid = [], cols = [];
        for (let i = 0; i <= 5; i++) {
          const u = i / 5;
          const row = [], paints = [];
          for (let j = 0; j <= 6; j++) {
            const f = j / 6, arc = sin(PI * f);
            const h = u * (1 - notch * u ** 3 * arc);
            const pt = curve(hub, lerp(a, b, f), h);
            row.push(add(pt, [0, -.072 * arc * sin(PI * u), .12 * s * arc * sin(PI * u)]));
            const broad = mix(sailDark, sailMid, (.28 + .72 * arc) * Math.min(1, 1.4 * u));
            paints.push(mix(broad, sailLight, Math.pow(u, 2.4) * (.38 + .32 * arc)));
          }
          if (i) for (let j = 1; j < row.length; j++) {
            const prev = grid[i - 1], colors = cols[i - 1];
            tri(g, prev[j - 1], row[j - 1], row[j], colors[j - 1], paints[j - 1], paints[j]);
            if (i > 1) tri(g, prev[j - 1], row[j], prev[j], colors[j - 1], paints[j], colors[j]);
            if (i === 5 && notch) {
              const a = row[j - 1], b = row[j];
              const a1 = lerp(a, prev[j - 1], .115), b1 = lerp(b, prev[j], .115);
              tri(g, a, b, a1, trim, trim, sailLight);
              tri(g, a1, b, b1, sailLight, trim, sailLight);
            }
          }
          grid.push(row); cols.push(paints);
        }
      }
      for (let j = 1; j < tips.length; j++) web(wrist, tips[j - 1], tips[j], j === 1 ? .235 : .164);
      web(wrist, tips[4], elbow, 0);
      web(elbow, tips[4], anchor, .139);
      web(elbow, anchor, origin, 0);
      function spar(a, b, r, end, col = plate) {
        tube(g, [0, .2, .4, .6, .8, 1].map(h => [...curve(a, b, h), r + (end - r) * h]),
          (i, j) => j < 2 ? col : j === 2 ? base : skin, 6);
      }
      for (let i = 0; i < tips.length; i++) {
        const pt = tips[i], lead = i === 0;
        spar(wrist, pt, lead ? .093 : .061, lead ? .035 : .018, lead ? trim : plate);
        const q = add(pt, [.012, .004, 0]);
        horn(g, q, add(q, [-.044, .037, s * .02]), add(q, [-.105, lead ? .12 : .071, s * .033]),
          lead ? .047 : .029, trim, edge);
        if (i > 0) {
          const a = curve(wrist, pt, .31), b = curve(wrist, pt, .86);
          tri(g, add(a, [0, .042, s * .025]), add(a, [.005, -.034, s * .046]),
            add(b, [0, .011, s * .04]), glow, glow, accent, true);
        }
      }
      spar(elbow, tips[4], .065, .015);
      spar(elbow, anchor, .091, .055, base);
      spar(elbow, wrist, .116, .081);
      spar(origin, elbow, .166, .124);
      oval(g, elbow, [.158, .149, .15], plate);
      horn(g, elbow, add(elbow, [-.178, .091, -.021 * s]), add(elbow, [-.444, .154, -.13 * s]),
        .106, base, trim, .66);
      oval(g, wrist, [.16, .135, .155], royal ? trim : plate);
      horn(g, wrist, p(.207, 2.756, 1.471), p(.466, 2.863, 1.464), .096, trim, edge, .72);
      horn(g, wrist, p(.036, 2.775, 1.511), p(.162, 2.97, 1.556), .082, plate, trim, .62);
      facet(g, [p(-.067, 2.608, 1.569), p(.054, 2.669, 1.526), p(.144, 2.505, 1.548),
        p(.014, 2.366, 1.491)], p(.046, 2.543, 1.664), glow, true);
      for (const h of [.22, .48, .7]) {
        const q = curve(elbow, wrist, h);
        horn(g, q, add(q, [-.081, .158, -.043 * s]), add(q, [-.185, .257, -.11 * s]), .09, plate, trim, .51);
      }
      wings.push({ g, s });
    }

    // Plant all four paws on the floor. A two-link solve keeps the elbows
    // and knees bending in opposite directions as the chest moves.
    const legs = [];
    for (const s of sides) for (const front of [false, true]) {
      const stride = s * (front ? .104 : -.125);
      const name = (front ? 'Fore' : 'Hind') + ' ' + s;
      const hip = [(front ? .362 : -.513) + .38 * stride, front ? 1.153 : 1.016, s * (front ? .341 : .327)];
      const ankle = [(front ? .592 : -.649) + stride, .176, .505 * s];
      const upper = joint(beast, name + ' shoulder'), lower = joint(beast, name + ' shank');
      const paw = joint(beast, name + ' paw', ankle);
      const l1 = front ? .561 : .575, l2 = front ? .587 : .593;
      const r = front ? .192 : .248;
      tube(upper, [[-.163, 0, 0, .117], [.024, 0, 0, r * 1.21, r],
        [.228, .007, 0, r * 1.112, r * .94], [l1, 0, 0, .14], [l1 + .079, 0, 0, .087]], hide, 9);
      facet(upper, [[-.17, -.06, s * .112], [.006, -.235, s * .084],
        [.276, -.16, s * .139], [.392, .022, s * .152], [.102, .228, s * .112]],
      [.085, .027, s * (r + .093)], front && royal ? trim : plate);
      facet(upper, [[-.082, 0, s * (r + .006)], [.076, -.087, s * (r + .043)],
        [.267, .019, s * (r + .018)], [.053, .09, s * (r + .052)]],
      [.085, .019, s * (r + .122)], glow, true);
      const h = front ? -1 : 1;
      horn(upper, [.112, h * .145, s * .102], [-.061, h * .232, s * .137],
        [-.27, h * .3, s * .143], .076, plate, trim);
      tube(lower, [[-.122, 0, 0, .061], [0, 0, 0, .136], [.192, 0, 0, .144, .12],
        [.376, 0, 0, .086], [l2, 0, 0, .092]], hide, 8);
      for (let i = 0; i < 3; i++) {
        const x = .069 + i * .136, w = .125 - i * .018;
        facet(lower, [[x - .085, -.118, s * w], [x + .07, -.104, s * w * .71],
          [x + .186, .028, s * w * .81], [x, .151, s * w * .64]],
        [x + .059, .015, s * (w + .056)], i === 2 ? trim : plate);
      }
      horn(lower, [.163, -.073, 0], [.053, -.186, s * .018], [-.096, -.23, s * .027], .074, plate, trim);
      oval(paw, [.044, -.051, 0], [.174, .122, .159], skin);
      for (let i = -1; i <= 1; i++) {
        const x = i ? .214 : .277, z = .106 * i;
        tube(paw, [[.017, -.042, z * .63, .069], [x * .64, -.075, z, .088, .07],
          [x, -.108, z * 1.29, .067, .064]], base, 7);
        horn(paw, [x - .042, -.091, z * 1.27], [x + .046, -.098, z * 1.45],
          [x + .107, -.176, z * 1.72], .055, trim, bone);
      }
      legs.push({ hip: v(hip), ankle: v(ankle), upper, lower, l1, l2, h });
    }

    const path = [[-.724, 1.037, 0], [-1.12, .917, -.078], [-1.486, .638, -.121],
      [-1.818, .395, -.05], [-2.059, .391, .136], [-2.163, .583, .326], [-2.081, .841, .498]];
    const tail = [], radii = [.254, .216, .176, .142, .112, .087, .064];
    for (let i = 0; i < path.length - 1; i++) {
      const g = joint(i ? tail[i - 1] : torso, 'Tail ' + i, i ? sub(path[i], path[i - 1]) : path[0]);
      const d = sub(path[i + 1], path[i]), r = radii[i], w = radii[i + 1];
      tail.push(g);
      tube(g, [[...scale(d, -.14), r * .98], [...scale(d, .22), r], [...scale(d, .86), w],
        [...scale(d, 1.14), w * .9]], hide, 9);
      for (const k of [.2, .68]) {
        const a = lerp(origin, d, k);
        horn(g, add(a, [0, r * .66, 0]), add(a, [-r * .42, r * 1.077, 0]),
          add(a, [-r, r * 1.53, 0]), .44 * r, plate, trim, .62);
      }
      if (i === path.length - 2) {
        const tip = add(d, [.278, .339, .102]);
        facet(g, [add(d, [-.141, .126, 0]), tip, add(d, [.188, .004, 0]), add(d, [-.071, -.152, 0])],
          add(d, [.044, .113, .117]), trim);
        facet(g, [add(d, [-.068, .074, .045]), lerp(d, tip, .84), add(d, [.145, .031, .038]), d],
          add(d, [.05, .095, .131]), glow, true);
      }
    }
    // One seated rider, anchored to the saddle at the hips. The lance turns
    // around the hand and the cloak streams independently from the shoulders.
    let rider, cloak, lance;
    if (mounted) {
      const gold = color(0xffb533), sun = color(0xffea91), brass = color(0xa34f1a);
      const scarlet = color(0xf01b32), wine = color(0x790825), steel = color(0x201d37);
      const saddle = joint(torso, 'Saddle', [.064, 1.623, 0]);
      oval(saddle, [0, -.024, 0], [.325, .123, .287], wine);
      oval(saddle, [0, .028, 0], [.239, .093, .243], steel);
      for (const s of sides) {
        const p = (x, y, z) => [x, y, s * z];
        tube(saddle, [[0, .126, s * .08, .122], [.131, .088, s * .228, .126],
          [.25, -.035, s * .327, .104]], steel);
        oval(saddle, p(.246, -.04, .339), [.104, .107, .083], gold);
        tube(saddle, [[.256, -.04, s * .34, .085], [.181, -.212, s * .444, .092],
          [.13, -.331, s * .474, .065]], (i, j) => j % 3 ? gold : brass);
        horn(saddle, p(.108, -.322, .476), p(.215, -.354, .494), p(.347, -.369, .507), .079, steel, gold);
      }
      rider = joint(saddle, 'Lancer', [0, .088, 0]);
      tube(rider, [[0, -.025, 0, .15, .178], [.011, .178, 0, .112, .152],
        [.046, .384, 0, .172, .209], [.057, .507, 0, .13, .146], [.071, .574, 0, .094]],
      i => [brass, wine, gold, gold, steel][i], 9);
      for (let i = 0; i < 3; i++) {
        const y = .047 + .086 * i, w = .171 + i * .01;
        tube(rider, [[.034, y, 0, .151, w], [.046, y + .066, 0, .135, w * .9]],
          (k, j) => j % 4 === 0 ? brass : i ? gold : steel, 8);
      }
      oval(rider, [.203, .37, 0], [.037, .094, .061], glow, 7, true);
      tube(rider, [[.075, .516, 0, .091], [.081, .64, 0, .164, .15], [.078, .779, 0, .153, .156],
        [.05, .859, 0, .105, .094], [.051, .912, 0, 0]], (i, j) => j === 5 ? brass : gold, 10);
      for (const s of sides) {
        const p = (x, y, z) => [x, y, z * s];
        // Close helm with recessed visor, ridged bevor and swept cheek guards.
        facet(rider, [p(.062, .742, .152), p(.284, .747, 0), p(.278, .568, 0),
          p(.099, .562, .118)], p(.217, .65, .122), steel);
        facet(rider, [p(.05, .736, .164), p(.132, .846, .103), p(.301, .726, 0),
          p(.237, .707, .109)], p(.166, .761, .142), sun);
        facet(rider, [p(.118, .655, .133), p(.286, .637, 0), p(.239, .491, 0),
          p(.054, .577, .142)], p(.209, .593, .115), gold);
        tri(rider, p(.164, .699, .145), p(.273, .682, .047), p(.246, .654, .103), glow, accent, accent, true);
        horn(rider, p(.049, .675, .134), p(-.063, .76, .157), p(-.162, .934, .184), .056, gold, sun);
        // Flared pauldrons over a dark articulated elbow and gilt bracer.
        tube(rider, [[.024, .439, .185 * s, .097], [.09, .237, .274 * s, .08],
          [.254, .302, .293 * s, .077], [.357, .374, .287 * s, .069]], i => i < 2 ? steel : gold, 7);
        facet(rider, [p(-.105, .495, .159), p(.113, .573, .124), p(.218, .423, .214),
          p(.093, .327, .336), p(-.124, .343, .309)], p(.033, .51, .371), gold);
        horn(rider, p(.041, .492, .244), p(-.041, .573, .333), p(-.173, .606, .393), .067, gold, sun);
        oval(rider, p(.362, .367, .287), [.078, .079, .064], steel);
      }
      // Red crest swept back from a brass helmet ridge.
      tube(rider, [[.146, .833, 0, .064, .054], [.052, .976, 0, .087, .062],
        [-.118, 1.046, 0, .087, .054], [-.341, 1.002, 0, .063, .038], [-.518, .887, 0, 0]],
      (i, j) => i === 1 ? gold : j === 4 ? wine : scarlet, 8);
      cloak = joint(rider, 'Crimson mantle', [-.041, .475, 0]);
      for (let i = -4; i < 4; i++) {
        function fold(j, k) {
          const a = j / 4, w = Math.abs(a), pleat = Math.cos(j * PI);
          return [[0, .042 - .051 * w, .19 * a], [-.239, .025 - .068 * w, .29 * a],
            [-.49, -.014 - .125 * w + .025 * pleat, .371 * a],
            [-.84, .043 - .261 * w + .047 * pleat, .462 * a],
            [-1.189 + .21 * w - .115 * pleat, .18 - .476 * w, .501 * a]][k];
        }
        for (let k = 0; k < 4; k++) {
          const a = fold(i, k), b = fold(i + 1, k), c = fold(i + 1, k + 1), d = fold(i, k + 1);
          const cloth = i % 2 ? scarlet : mix(wine, scarlet, .45);
          tri(cloak, a, b, c, wine, cloth, scarlet);
          tri(cloak, c, d, a, scarlet, cloth, cloth);
        }
      }
      lance = joint(rider, 'Gilded lance', [.365, .364, -.287]);
      tube(lance, [[0, -.568, 0, .024], [0, 0, 0, .028], [0, .894, 0, .025]],
        (i, j) => j < 3 ? sun : brass, 6);
      tube(lance, [[0, .115, 0, .094], [0, .169, 0, .048], [0, .277, 0, .029]], gold);
      for (const s of sides) {
        facet(lance, [[0, .761, 0], [-.113, .927, 0], [0, 1.296, 0], [.113, .927, 0]],
          [0, .965, .066 * s], sun);
        facet(lance, [[0, .82, .021 * s], [-.052, .922, .045 * s], [0, 1.201, .022 * s],
          [.052, .922, .045 * s]], [0, .966, .084 * s], glow, true);
        horn(lance, [0, .796, 0], [.1 * s, .834, 0], [.17 * s, .982, 0], .036, gold, sun);
      }
    }
    // The paired nacelles are attached to the shoulder girdle, clear of the
    // flexible wing membranes. The compressor and the plume have local axes.
    const engines = [];
    if (jet) for (const s of sides) {
      const navy = color(0x0a1932), alloy = color(0x829cc4), blue = color(0x204389);
      const g = joint(torso, 'Turbine ' + s, [-.196, 1.683, s * 1.205]);
      g.rotation.set(0, -.058 * s, .239, 'YZX');
      const duct = (x, r, a) => [x, r * cos(a), r * sin(a)];
      function cuff(x1, r1, x2, r2, col, lit) {
        for (let i = 0; i < 16; i++) {
          const a = i * PI / 8, b = (i + 1) * PI / 8;
          const q = duct(x1, r1, a), r = duct(x1, r1, b), u = duct(x2, r2, b), w = duct(x2, r2, a);
          tri(g, q, r, u, col, col, col, lit);
          tri(g, u, w, q, col, col, col, lit);
        }
      }
      // A tapered pylon links the engine to the armoured back.
      tube(g, [[-.25, -.263, -1.023 * s, .151], [-.125, -.205, -.492 * s, .162],
        [.025, -.141, -.124 * s, .138]], alloy, 7, false, [1, 0, 0]);
      tube(g, [[-.74, 0, 0, .175], [-.589, 0, 0, .228], [-.491, 0, 0, .222],
        [-.369, 0, 0, .262], [.212, 0, 0, .318], [.367, 0, 0, .31], [.396, 0, 0, .268]],
      (i, j) => i < 3 ? navy : i === 3 ? blue : j === 5 || j === 10 ? alloy : base, 16);
      cuff(.351, .316, .477, .334, alloy);
      cuff(.435, .335, .471, .337, glow, true);
      cuff(.477, .334, .5, .308, trim);
      cuff(.5, .308, .5, .253, edge);
      cuff(.5, .253, .387, .233, navy);
      cuff(.417, .252, .421, .215, glow, true);
      cuff(.395, .259, .401, .017, navy);
      cuff(-.489, .231, -.558, .233, glow, true);
      cuff(-.589, .231, -.709, .196, alloy);
      cuff(-.709, .196, -.78, .209, blue);
      cuff(-.78, .209, -.795, .159, trim);
      cuff(-.795, .159, -.805, .031, glow, true);
      // Independent crescent vanes just behind the inlet, and a hub cap.
      const fan = joint(g, 'Compressor ' + s, [.444, 0, 0]);
      for (let i = 0; i < 9; i++) {
        const a = i * PI * 2 / 9;
        const tip = duct(-.014, .217, a + .86), foot = duct(.016, .05, a);
        tri(fan, foot, duct(-.013, .204, a + .343), tip, alloy, blue, trim);
        tri(fan, tip, duct(.009, .062, a + .49), foot, base, alloy, base);
      }
      tube(fan, [[-.016, 0, 0, .077], [.038, 0, 0, .062], [.09, 0, 0, 0]], trim, 10);
      tube(fan, [[.031, 0, 0, .065], [.071, 0, 0, .031]], glow, 10, true);
      // Swept vertical stabilizer, longitudinal cooling slot and stepped vanes.
      const q = (x, y, z) => [x, y, s * z];
      facet(g, [q(.209, .263, .056), q(-.391, .592, .071), q(-.72, .608, .086),
        q(-.561, .377, .076), q(-.527, .165, .081)], q(-.226, .297, .142), base);
      tri(g, q(.129, .301, .11), q(-.37, .535, .111), q(-.583, .56, .119), blue, blue, alloy);
      facet(g, [q(.238, .108, .289), q(-.344, .136, .243), q(-.548, .036, .235),
        q(-.323, -.113, .264), q(.219, -.173, .273)], q(-.012, -.031, .364), blue);
      facet(g, [q(.192, .071, .337), q(-.31, .061, .309), q(-.453, .016, .291),
        q(-.24, -.026, .333), q(.199, -.022, .342)], q(-.021, .034, .371), glow, true);
      for (let i = 0; i < 3; i++) {
        const x = -.213 + .168 * i, z = .348 + .011 * i;
        facet(g, [q(x, .075, z), q(x + .061, .082, z), q(x - .041, -.108, z - .019),
          q(x - .112, -.121, z - .038)], q(x - .021, -.019, z + .034), alloy);
      }
      const flame = joint(g, 'Exhaust ' + s, [-.783, 0, 0]);
      tube(flame, [[0, 0, 0, .138], [-.15, 0, 0, .12], [-.352, 0, 0, .075],
        [-.76, 0, 0, 0]], (i, j) => i <= 1 ? white : j % 3 ? glow : accent, 9, true);
      for (let i = 0; i < 6; i++) {
        const a = PI * i / 3;
        tri(flame, duct(0, .165, a), duct(-.074, .177, a + .42),
          duct(-.563, .088, a + .22), glow, accent, base, true);
      }
      engines.push({ fan, flame, s });
    }
    flush();

    // Flex the entire outer wing from the same rest positions, keeping every
    // membrane seam, spar and luminous filament attached even during a lunge.
    for (const wing of wings) {
      wing.flex = wing.g.children.map(mesh => {
        const geo = mesh.geometry, pos = geo.attributes.position;
        pos.setUsage(THREE.DynamicDrawUsage);
        const rest = pos.array.slice(), weight = new Float32Array(pos.count);
        for (let i = 0; i < weight.length; i++) weight[i] = (Math.max(0, Math.abs(pos.getZ(i)) - .38) / 1.45) ** 2;
        return { pos, rest, weight, geo };
      });
    }
    const forward = new V(1, 0, 0), axis = new V(), knee = new V(), hip = new V(), bend = new V();
    function plant(leg) {
      const { ankle, upper, lower, l1, l2, h } = leg;
      hip.copy(leg.hip).applyMatrix4(torso.matrix);
      axis.subVectors(ankle, hip);
      const d = axis.length();
      axis.normalize();
      const u = (d * d + l1 * l1 - l2 * l2) / (2 * d);
      bend.set(-axis.y * h, axis.x * h, 0).normalize();
      knee.copy(hip).addScaledVector(axis, u).addScaledVector(bend, Math.sqrt(Math.max(0, l1 * l1 - u * u)));
      upper.position.copy(hip); lower.position.copy(knee);
      upper.quaternion.setFromUnitVectors(forward, axis.subVectors(knee, hip).normalize());
      lower.quaternion.setFromUnitVectors(forward, axis.subVectors(ankle, knee).normalize());
    }
    function pose(t = 0, charge = 0, strike = 0, hit = 0) {
      const breath = sin(t * 2.21), flap = sin(2.04 * t - .57);
      torso.position.set(-.035 * charge - .009 * strike - .047 * hit, .018 * breath + .029 * charge - .069 * strike, 0);
      torso.rotation.z = .013 * breath + .018 * charge - .047 * strike + .045 * hit;
      if (rider) {
        rider.rotation.z = -.061 + .025 * breath + .061 * charge - .12 * strike + .115 * hit;
        cloak.rotation.z = .048 * sin(3.85 * t) - .061 * charge - .094 * strike;
        cloak.rotation.x = .115 * sin(4.25 * t) + .141 * strike;
        lance.rotation.z = -.288 + .021 * flap + .036 * charge - .167 * strike;
      }
      for (const { fan, flame, s } of engines) {
        fan.rotation.x = s * (t * 5.87 + 1.14 * charge + 3.7 * strike);
        flame.scale.x = 1.07 + .15 * charge + .41 * strike + .063 * sin(t * 29 + s);
        flame.rotation.z = .043 * sin(t * 20 + s);
      }
      torso.updateMatrix();
      for (const leg of legs) plant(leg);
      let last = torso.rotation.z;
      for (let i = 0; i < neck.length; i++) {
        const pitch = [.856, 1.1, .548][i] + .033 * sin(t * 2.21 - i * .51)
          + [.205, .11, .042][i] * charge - [.13, .181, .167][i] * strike + (.092 - .012 * i) * hit;
        neck[i].rotation.z = pitch - last;
        last = pitch;
      }
      const aim = -.105 + .041 * sin(2.21 * t - 1.67) + .118 * charge + .062 * strike + .24 * hit;
      head.rotation.set(.033 * sin(1.47 * t), .064 * sin(1.7 * t), aim - last, 'ZYX');
      const gape = .087 + .039 * breath + .283 * charge + .504 * strike + .166 * hit;
      jaw.rotation.z = -gape;
      muzzle.position.set(.609 - .046 * gape, -.079 - .21 * sin(gape), 0);
      muzzle.rotation.z = -.29 * gape;
      for (const { g, s, flex } of wings) {
        g.rotation.set(-s * (.031 * flap + .043 * charge - .09 * strike - .042 * hit),
          s * (.028 * breath - .035 * charge - .089 * strike), .023 * flap + .044 * strike);
        const bend = .047 * sin(t * 2.04 - 1.58) - .08 * strike - .036 * hit;
        for (const { pos, rest, weight, geo } of flex) {
          for (let i = 0; i < weight.length; i++) pos.array[3 * i + 1] = rest[3 * i + 1] + bend * weight[i];
          pos.needsUpdate = true;
          geo.computeVertexNormals();
        }
      }
      tail.forEach((g, i) => {
        g.rotation.y = .05 * sin(2.462 * t - i * .649) + .037 * charge - .054 * strike;
        g.rotation.z = .017 * cos(2.28 * t - .73 * i) + (i ? 0 : -torso.rotation.z * .67 - .031 * strike);
      });
      enamel.emissiveIntensity = .71 + .087 * breath + 1.06 * charge + 1.32 * strike;
    }
    pose();
    return { root: beast, muzzle, pose };
  };
})(globalThis);
