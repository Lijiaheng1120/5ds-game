// Procedural articulated pieces. Axes: +X forward, +Y up, +Z weapon side.
(function (scope) {
  'use strict';
  scope.DuelFigures = function (T, def, palette, kind) {
    const mage = kind === 'mage', mech = kind === 'mech', knight = !mage && !mech;
    const { PI, sin, cos } = Math;
    const root = new T.Group();
    root.name = (def?.name || kind) + ' · ' + kind;
    function joint(parent, x, y, z, name) {
      const obj = new T.Group();
      obj.position.set(x, y, z); obj.name = name; parent.add(obj);
      return obj;
    }
    const tint = (c, light, amount) => new T.Color(c).lerp(new T.Color(light), amount);
    function paint(color, gloss, light = 0) {
      return new T.MeshPhongMaterial({ color, flatShading: true, side: T.DoubleSide,
        shininess: gloss, specular: gloss > 30 ? 0x797f92 : 0x151823,
        emissive: light ? palette.glow : 0x000000, emissiveIntensity: light });
    }
    const plate = paint(palette.base, 44);
    const edge = paint(palette.trim, 64);
    const steel = paint(tint(palette.trim, 0xe5f5ff, .65), 78);
    const under = paint(tint(palette.shade, 0x101629, .33), 17);
    const inset = paint(0x080f21, 10);
    const silk = paint(tint(palette.base, knight ? 0x800e2b : 0x302055, .64), 7);
    const light = paint(tint(palette.glow, 0xffffff, .21), 40, .86);
    const core = paint(0xffffff, 52, .86);
    const sides = [-1, 1];

    // Write local triangles straight into one buffer per joint and finish.
    const batches = new Map();
    function mesh(part, mat) {
      if (!batches.has(part)) batches.set(part, new Map());
      const parts = batches.get(part);
      if (!parts.has(mat)) parts.set(mat, []);
      return parts.get(mat);
    }
    function quad(out, a, b, c, d) { out.push(...a, ...b, ...c, ...a, ...c, ...d); }
    function skin(part, mat, rows, caps = true) {
      const out = mesh(part, mat), n = rows[0].length;
      for (let k = 1; k < rows.length; k++) {
        const a = rows[k - 1], b = rows[k];
        for (let j = 0; j < n; j++) quad(out, a[j], b[j], b[(j + 1) % n], a[(j + 1) % n]);
      }
      if (!caps) return;
      const lo = rows[0], hi = rows[rows.length - 1];
      for (let j = 1; j < n - 1; j++) out.push(...lo[0], ...lo[j], ...lo[j + 1], ...hi[0], ...hi[j + 1], ...hi[j]);
    }
    // Rings are [height, half width, half depth, offset X, offset Z].
    function armor(part, mat, rows, n = 8) {
      skin(part, mat, rows.map(([y, w, d, x = 0, z = 0]) => Array.from({ length: n }, (_, i) => {
        const a = (2 * i + 1) * PI / n;
        return [x + w * cos(a), y, z + d * sin(a)];
      })));
    }
    function block(part, mat, x, y, z, w, h, d, bevel = .03) {
      const r = Math.min(bevel, w * .22, h * .28, d * .22), a = w / 2, b = d / 2;
      skin(part, mat, [[-h / 2, r], [-h / 2 + r, 0], [h / 2 - r, 0], [h / 2, r]].map(([dy, v]) => {
        const u = a - v, t = b - v, c = r * .86;
        return [[u,t-c],[u-c,t],[-u+c,t],[-u,t-c],[-u,-t+c],[-u+c,-t],[u-c,-t],[u,-t+c]]
          .map(([i,j]) => [x+i, y+dy, z+j]);
      }));
    }
    function rod(part, mat, a, b, r, end = r, n = 7) {
      const axis = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize();
      const u = new T.Vector3(Math.abs(axis.x) < .9 ? 1 : 0, Math.abs(axis.x) < .9 ? 0 : 1, 0).cross(axis).normalize();
      const v = u.clone().cross(axis);
      skin(part, mat, [a,b].map((p,k) => Array.from({ length: n }, (_, i) => {
        const angle = 2 * i * PI / n, w = k ? end : r;
        return new T.Vector3().fromArray(p).addScaledVector(u, w * cos(angle)).addScaledVector(v, w * sin(angle)).toArray();
      })));
    }
    function gem(part, mat, x, y, z, w, h = w, d = w) {
      armor(part, mat, [[y-h,.002,.002,x,z],[y,w,d,x,z],[y+h,.002,.002,x,z]], 6);
    }
    // Ridged armor panels. The peak gives each face its own normal.
    function ridge(part, mat, peak, ...points) {
      const out = mesh(part, mat);
      points.forEach((p, i) => out.push(...p, ...points[(i + 1) % points.length], ...peak));
    }

    function finish(muzzle, pose) {
      for (const [bone, parts] of batches) for (const [mat, positions] of parts) {
        const geometry = new T.BufferGeometry();
        geometry.setAttribute('position', new T.Float32BufferAttribute(positions,3));
        geometry.computeVertexNormals();
        bone.add(new T.Mesh(geometry,mat));
      }
      batches.clear();
      pose();
      return { root, muzzle, pose };
    }
    if (kind === 'beast') {
      const body = joint(root,0,1.26,0,'spine');
      const head = joint(body,.68,.518,0,'skull');
      const jaw = joint(head,.072,-.155,0,'jaw');
      const tail = joint(body,-.743,.149,0,'tail');
      const plume = joint(tail,-.599,.163,0,'tail blade');
      const muzzle = joint(head,.784,-.137,0,'fang');
      const limbs = [];
      armor(body,under,[[-.364,.576,.32,.178],[-.087,.871,.422],[.29,.923,.446],[.528,.597,.337,.159]],10);
      armor(body,plate,[[-.244,.361,.424,.409],[.221,.556,.526,.38],[.502,.455,.491,.321],[.764,.226,.322,.308]]);
      for (let j=0;j<4;j++) {
        const x = .264-j*.286, y = .624-j*.084;
        rod(body,j===0 ? edge : plate,[x,y-.128,0],[x-.346,y+.316-j*.036,0],.171,.012,5);
      }
      rod(tail,under,[0,0,0],[-.61,.169,0],.15,.071);
      rod(plume,plate,[0,0,0],[-.337,.303,0],.095,.144);
      rod(plume,edge,[-.327,.291,0],[-.528,.718,0],.162,.008,5);
      gem(plume,light,-.343,.331,0,.115,.152,.161);
      armor(head,under,[[-.211,.251,.297,.121],[.016,.44,.374,.091],[.311,.375,.345],[.436,.223,.249,-.065]]);
      armor(head,plate,[[.139,.442,.366,.069],[.319,.427,.336,.039],[.469,.211,.242,-.08]]);
      block(head,plate,.478,-.028,0,.523,.232,.464,.085);
      block(head,inset,.732,.005,0,.126,.133,.292,.035);
      block(jaw,under,.314,-.073,0,.608,.164,.381,.057);
      for (const s of sides) {
        // The long upper canines remain attached to the skull when the jaw opens.
        rod(head,steel,[.612,-.071,.215*s],[.639,-.343,.238*s],.086,.054);
        rod(head,steel,[.639,-.343,.238*s],[.538,-.582,.254*s],.054,.005);
        rod(jaw,steel,[.555,-.015,.142*s],[.57,.104,.145*s],.044,.005);
        rod(head,edge,[.017,.279,.208*s],[-.244,.816,.389*s],.144,.014,5);
        rod(head,light,[.354,.086,.277*s],[.174,.165,.372*s],.041,.064);
        rod(head,core,[.348,.086,.292*s],[.255,.122,.348*s],.022);
        rod(head,edge,[.37,.145,.285*s],[-.135,.301,.464*s],.052,.015);
        for (let i=0;i<3;i++) {
          rod(head,i===1 ? edge : plate,[-.053,.196-i*.126,.287*s],
            [-.538,.357-i*.244,.533*s],.17,.009,5);
        }
        for (const f of sides) {
          const x=f*.585, z=s*.344, fx=x+f*.122-.084*s;
          const high=joint(body,x,0,z,'haunch'), low=joint(high,0,-.611,0,'hock');
          const paw=joint(root,fx,0,z,'paw');
          limbs.push({x,fx,high,low,f});
          armor(high,plate,[[-.686,.139,.131],[-.388,.237,.223],[-.093,.329,.278],[.201,.251,.199]]);
          gem(high,edge,.016,-.158,s*.224,.217,.258,.091);
          gem(high,light,.025,-.162,s*.277,.096,.159,.068);
          armor(low,under,[[-.617,.135,.132],[-.303,.117,.139],[-.035,.172,.15],[.094,.111,.122]]);
          armor(low,edge,[[-.511,.154,.151],[-.409,.146,.155]]);
          block(paw,plate,.065,.116,0,.395,.232,.342,.071);
          for (let i=-1;i<=1;i++) rod(paw,steel,[.218,.108,i*.104],[.387,.026,i*.115],.059,.005,5);
        }
      }
      return finish(muzzle,function (t=0,c=0,s=0,h=0) {
        const breath=sin(3*t), a=.054*c-.073*s+.145*h;
        body.position.set(-.146*c+.247*s-.149*h,1.26+.021*breath-.266*c-.084*s-.128*h,0);
        body.rotation.z=a;
        head.rotation.z=.181*c-.06*s+.265*h+.031*breath;
        jaw.rotation.z=-.056-.495*c-.186*s-.323*h;
        tail.rotation.z=-.18*sin(4*t)-.443*c+.504*s;
        plume.rotation.z=.239*sin(4*t-1)-.175*c;
        for (const {x,fx,high,low,f} of limbs) {
          const dx=fx-x*cos(a)-body.position.x, dy=body.position.y+x*sin(a)-.137;
          const bend=-f*Math.acos(Math.min(1,Math.hypot(dx,dy)/1.222));
          high.rotation.z=Math.atan2(dx,dy)+bend-a;
          low.rotation.z=-2*bend;
        }
        light.emissiveIntensity=.86+.123*breath+.79*c+s;
      });
    }
    const pelvis = joint(root, 0, 1.16, 0, 'hips');
    const chest = joint(pelvis, 0, .06, 0, 'torso');
    const head = joint(chest, .06, mech ? 1.01 : 1.045, 0, 'head');
    const legs = [], arms = [];
    for (const s of sides) {
      const z = s * (mech ? .29 : .21), x = s * (mech ? -.33 : mage ? -.175 : -.29);
      const foot = joint(root, x, 0, z, 'boot');
      foot.rotation.y = -.14 * s;
      const thigh = joint(pelvis, 0, 0, z, 'thigh'), shin = joint(thigh, 0, -.56, 0, 'shin');
      legs.push({ thigh, shin, x });
      if (mech) {
        block(foot, under, .055, .07, 0, .61, .14, .41);
        block(foot, plate, .055, .19, 0, .56, .18, .38, .06);
        block(foot, edge, .33, .17, 0, .042, .085, .32);
        block(thigh, under, 0, -.25, 0, .36, .52, .35);
        block(thigh, plate, .076, -.22, s*.063, .34, .34, .34, .055);
        block(shin, plate, -.03, -.29, 0, .4, .46, .38, .07);
        block(shin, under, -.21, -.33, 0, .13, .36, .32);
        block(shin, steel, .135, -.23, 0, .115, .38, .30);
        rod(shin, edge, [0,0,-.188], [0,0,.188], .143);
        rod(shin, under, [0,0,s*.18], [0,0,s*.211], .097);
        rod(shin, light, [0,0,s*.208], [0,0,s*.216], .052);
        block(shin, under, 0, -.53, 0, .24, .18, .24);
      } else {
        armor(foot, under, [[0,.245,.153,.064],[.107,.24,.142,.065],[.22,.147,.136]], 8);
        armor(foot, plate, [[.046,.17,.146,.151],[.131,.153,.121,.145],[.181,.095,.11,.09]]);
        armor(thigh, under, [[-.57,.115,.12],[-.17,.156,.15],[.06,.137,.13]]);
        armor(shin, plate, [[-.57,.104,.113],[-.4,.12,.12],[-.16,.16,.15],[-.06,.128,.151]]);
        armor(shin, edge, [[-.182,.163,.153],[-.125,.159,.154]]);
        if (knight) {
          gem(shin, steel, .073,-.024,0,.137,.164,.143);
          armor(thigh, plate, [[-.404,.14,.149],[-.12,.174,.174]]);
          rod(shin, edge, [.121,-.48,0], [.15,-.14,0], .019);
        }
      }
    }
    armor(pelvis, under, [[-.14,.196,.31],[.1,.24,.36],[.23,.197,.275]]);
    armor(chest, plate, [[.023,.213,.28],[.27,.232,.293],[.57,.338,.445],[.788,.294,.427],[.936,.18,.225]]);
    armor(chest, under, [[.798,.173,.184],[1.092,.145,.151]]);
    armor(chest, edge, [[.01,.235,.344],[.107,.24,.346]]);
    for (let i=0; i<3; i++) {
      const y = .134 + i*.102;
      armor(chest, i === 1 ? plate : under, [[y,.24+i*.027,.31+i*.04],[y+.095,.26+i*.025,.34+i*.035]]);
    }
    block(chest, under, .224,.056,0,.073,.119,.2);
    gem(chest, light, .27,.056,0,.036,.063,.071);
    for (const s of sides) {
      const z = s * (mech ? .55 : mage ? .385 : .438);
      const arm = joint(chest, .014,.763,z,'upper arm');
      const fore = joint(arm, 0,-.43,0,'elbow');
      const hand = joint(fore, 0,-.41,0,'wrist');
      const pad = joint(chest, 0,.788,z,'pauldron');
      arms.push({ arm, fore, hand, pad });
      rod(arm, under, [0,.032,0], [0,-.443,0], mech ? .165 : .121);
      if (mech) {
        block(arm, plate, 0,-.26,0,.312,.246,.354);
        block(pad, under, -.026,.015,0,.59,.422,.461,.068);
        block(pad, plate, 0,.072,s*.048,.633,.345,.466,.066);
        for (const i of [-1,0,1]) block(pad, i ? edge : light, i*.115,.084,s*.286,.065,.132,.021);
        rod(fore, inset, [0,0,-.178], [0,0,.178], .161);
        block(fore, plate, 0,-.205,0,.313,.34,.322);
        block(hand, under, 0,0,0,.25,.233,.27);
        if (s < 0) {
          for (const i of [-1,1]) block(hand, steel, .07,i*.109,0,.19,.094,.25);
        }
      } else {
        armor(arm, mage ? silk : plate, [[-.399,.11,.118],[-.208,.157,.151],[-.083,.111,.136]]);
        armor(fore, mage ? silk : plate, [[-.39,.104,.099],[-.153,mage ? .2 : .146,mage ? .204 : .142],[.033,.114,.127]]);
        armor(fore, edge, [[-.369,.115,.117],[-.306,.121,.131]]);
        gem(hand, under, 0,-.004,0,.135,.142,.121);
        armor(pad, edge, [[-.147,.245,.207,0,s*.061],[-.084,.269,.223,0,s*.064]]);
        armor(pad, plate, [[-.09,.274,.224,0,s*.064],[.079,.252,.22],[.198,.135,.121,-.046]]);
        gem(pad, edge, .034,.007,s*.252,.139,.142,.064);
        gem(pad, light, .036,.012,s*.287,.071,.089,.056);
        if (knight) {
          // Swept shoulder flange, knee-length belt lames and breastplate seams.
          ridge(pad, steel, [-.161,.131,s*.186], [.038,.133,s*.154],[-.372,.276,s*.162],[-.246,-.061,s*.159],[-.028,.024,s*.2]);
          for (const i of [0,1]) {
            const y = -.31 + i*.137;
            armor(pelvis, plate, [[y,.229,.146,0,s*(.286-i*.052)],[y+.17,.19,.115,0,s*(.23-i*.05)]]);
          }
        }
      }
      ridge(chest, mech ? steel : plate, [.345,.641,s*.156],
        [.305,.429,0],[.272,.528,s*.295],[.104,.823,s*.414],[.286,.785,0]);
      rod(chest, edge, [.332,.592,0], [.161,.839,s*.373], .034, .047);
    }
    gem(chest, under, .339,.623,0,.09,.203,.167);
    gem(chest, edge, .372,.643,0,.078,.132,.128);
    gem(chest, light, .407,.643,0,.065,.095,.079);

    let cape, hem;
    if (!mech) {
      cape = joint(chest, -.224,.826,0,'mantle');
      hem = joint(cape, -.252,-.698,0,'cape hem');
      const corner = (y,x,w,bottom=false) => (k) =>
        [x + Math.abs(k)*.044 - (k%2 ? .046 : 0), y - (bottom && k%2 ? .121 : 0), w*k/3];
      for (let i=-3; i<3; i++) {
        const cloth = i===-3 || i===2 ? under : silk;
        const strip = (obj, mat, a, b) => quad(mesh(obj,mat),a(i),a(i+1),b(i+1),b(i));
        strip(cape, cloth, corner(0,-.013,.41), corner(-.698,-.252,.54));
        const length = mage ? -.48 : -.794;
        strip(hem, cloth, corner(0,0,.54), corner(length,-.24,.684,true));
        strip(hem, edge, corner(length,-.24,.684,true),corner(length-.043,-.248,.684,true));
      }
      armor(chest, silk, [[.857,.239,.366],[.945,.29,.377],[1.024,.203,.289]]);
    }
    if (mage) {
      armor(pelvis, under, [[-.951,.53,.55,.04],[-.638,.484,.463,.081],[-.291,.349,.402,.037],[.074,.236,.31]],10);
      armor(pelvis, edge, [[-.916,.539,.552,.04],[-.866,.531,.542,.046]],10);
      for (const s of sides) {
        ridge(pelvis, silk, [.46,-.56,s*.274], [.241,.04,0],[.06,-.065,s*.349],
          [.066,-.831,s*.531],[.55,-.989,s*.213]);
        rod(pelvis, edge, [.244,.046,s*.04],[.55,-.956,s*.212],.022,.013);
        gem(pelvis, light, .529,-.796,s*.207,.035,.084,.043);
      }
    }
    // Distinct head shapes: a crested sallet, a vaulted hood and a sensor turret.
    if (mech) {
      block(head, under, .023,.125,0,.56,.401,.473,.079);
      block(head, plate, .017,.26,0,.548,.219,.517,.06);
      block(head, inset, .296,.152,0,.065,.135,.427);
      block(head, light, .329,.163,0,.023,.049,.371);
      block(head, steel, .297,.036,0,.113,.10,.215);
      for (const s of sides) {
        block(head, plate, .095,.072,s*.233,.287,.196,.077);
        block(head, light, .19,.173,s*.242,.187,.036,.061);
        rod(head, edge, [-.115,.152,s*.252],[-.203,.473,s*.286],.047,.015);
        block(chest, under, -.343,.685,s*.291,.338,.878,.297,.043);
        block(chest, plate, -.367,1.066,s*.309,.352,.269,.325);
        for (let i=0; i<3; i++) block(chest, i===1 ? light : edge, -.384,.604+i*.112,s*.452,.201,.049,.025);
        rod(chest, inset, [-.401,.378,s*.292],[-.507,.206,s*.292],.127,.093);
        rod(chest, light, [-.505,.21,s*.292],[-.523,.175,s*.292],.076);
      }
    } else {
      armor(head, inset, [[-.026,.175,.151,.051],[.148,.257,.216,.05],[.328,.203,.199,.013]]);
      if (mage) {
        armor(head, silk, [[-.018,.253,.34,-.083],[.172,.263,.315,-.067],[.34,.317,.293,-.031],
          [.48,.216,.196,-.111],[.61,.115,.10,-.218],[.64,.011,.011,-.417]]);
        gem(head, edge, .256,.313,0,.061,.171,.106);
        gem(head, light, .309,.343,0,.037,.073,.056);
      } else {
        armor(head, plate, [[.188,.299,.251],[.321,.283,.254],[.429,.187,.168,-.053],[.471,.048,.064,-.092]]);
        armor(head, edge, [[.194,.307,.258],[.243,.306,.26]]);
        ridge(head, silk, [-.187,.478,0], [.173,.321,0],[.011,.621,0],[-.256,.668,0],[-.647,.475,0],[-.348,.435,0],[-.396,.299,0]);
        rod(head, edge, [.192,.298,0],[-.001,.539,0],.043,.022);
      }
      for (const s of sides) {
        const z = (n) => s*n;
        ridge(head, mage ? steel : plate, [.265,.054,z(.148)], [.327,.092,0],[.171,.083,z(.199)],
          [.082,.006,z(.174)],[.215,-.119,z(.054)],[.304,-.064,0]);
        rod(head, light, [.318,.142,z(.018)],[.206,.183,z(.185)],.025,.036);
        rod(head, core, [.316,.142,z(.022)],[.251,.163,z(.13)],.016);
        rod(head, edge, [.32,.154,0],[.272,-.093,z(.017)],.026,.011);
        if (mage) {
          rod(head, edge, [.186,.085,z(.213)],[.201,.332,z(.22)],.023,.041);
          rod(head, edge, [.201,.332,z(.22)],[.015,.555,z(.305)],.051,.007);
          gem(head, light, .125,.357,z(.254),.031,.079,.04);
        } else {
          gem(head, edge, -.07,.135,z(.216),.135,.16,.069);
          ridge(head, steel, [-.143,.281,z(.263)], [-.038,.125,z(.242)],[-.364,.391,z(.234)],[-.186,.064,z(.223)]);
          for (const x of [.189,.225,.261]) rod(head,inset,[x,.055,z(.173-(x-.187))],[x-.023,-.019,z(.16-(x-.187))],.009);
        }
      }
    }

    const weapon = joint(arms[1].hand,0,0,0,'weapon');
    const muzzle = new T.Object3D();
    muzzle.name = 'muzzle';
    let rotor, barrel;
    if (knight) {
      rod(weapon, inset, [-.259,0,0],[.15,0,0],.042);
      gem(weapon, edge,-.252,0,0,.085,.073,.067);
      for (const s of sides) {
        rod(weapon, edge,[.083,.029*s,0],[.192,.233*s,0],.052,.021);
        const line = (x, v, w) => [x,s*v,w];
        ridge(weapon, steel,line(.496,.039,.061),line(.146,0,0),line(.186,.093,0),line(.762,.061,0),line(1.021,0,0));
        ridge(weapon, steel,line(.496,.039,-.061),line(.146,0,0),line(.186,.093,0),line(.762,.061,0),line(1.021,0,0));
        rod(weapon, light, [.209,0,s*.019],[.496,0,s*.064],.018);
        rod(weapon, light, [.496,0,s*.064],[.913,0,s*.018],.018,.005);
      }
      gem(weapon,edge,.135,0,0,.155,.117,.102);
      gem(weapon,light,.143,0,0,.083,.071,.122);
      weapon.add(muzzle); muzzle.position.x = 1.021;
    } else if (mage) {
      rod(weapon, under,[-1.052,0,0],[.736,0,0],.031,.046);
      for (const x of [-.955,-.286,.181,.48,.652]) rod(weapon,edge,[x,0,0],[x+.054,0,0],.055,.056);
      gem(weapon,edge,-1.033,0,0,.105,.053,.058);
      for (const s of sides) {
        rod(weapon, edge, [.544,0,0],[.812,s*.249,0],.041,.034);
        rod(weapon, edge, [.809,s*.249,0],[1.073,s*.164,0],.037,.008);
      }
      rotor = joint(weapon,.894,0,0,'astrolabe');
      for (let i=0; i<8; i++) {
        const p = (j) => [.171*cos(j*PI/4),.171*sin(j*PI/4),0];
        rod(rotor, i%2 ? light : edge, p(i),p(i+1),.014);
        if (!(i%2)) gem(rotor,steel,...p(i),.046,.046,.041);
      }
      gem(weapon,light,.894,0,0,.111,.128,.109);
      gem(weapon,core,.894,0,0,.046,.054,.128);
      weapon.add(muzzle); muzzle.position.x = .918;
    } else {
      block(weapon,under,-.085,0,0,.569,.44,.427,.07);
      block(weapon,plate,-.084,.039,0,.524,.391,.459,.054);
      for (const s of sides) {
        for (let i=0; i<3; i++) block(weapon,light,-.242+i*.123,.045,s*.228,.061,.123,.022);
        block(weapon,edge,.323,.103,s*.149,.596,.092,.079);
        block(weapon,plate,.278,-.122,s*.124,.622,.136,.144);
      }
      barrel = joint(weapon,.114,0,0,'recoil');
      const barrelRing = (x1,x2,r,mat) => rod(barrel,mat,[x1,0,0],[x2,0,0],r,r,10);
      barrelRing(0,.709,.138,inset);
      barrelRing(.269,.64,.151,light);
      for (const x of [.31,.423,.537,.648]) barrelRing(x,x+.061,.178,under);
      barrelRing(.703,.878,.231,plate);
      barrelRing(.804,.872,.244,steel);
      barrelRing(.871,.904,.176,inset);
      barrelRing(.905,.91,.128,light);
      barrelRing(.912,.918,.076,core);
      barrel.add(muzzle); muzzle.position.x = .923;
    }
    // Solve each leg in the sagittal plane. The boots stay planted during recoil.
    function pose(t = 0, charge = 0, strike = 0, hit = 0) {
      const sway = sin(t * (mech ? 2.8 : 3.4));
      const tilt = .018*sway + .125*charge - .115*strike + .283*hit;
      pelvis.position.set(-.085*charge + .111*strike - .12*hit,
        1.16 + .011*sway - .078*charge - .023*strike - .094*hit,0);
      for (const { thigh, shin, x } of legs) {
        const dx = x - pelvis.position.x, dy = pelvis.position.y - .169;
        const bend = Math.acos(Math.min(1,Math.hypot(dx,dy)/1.12));
        thigh.rotation.z = Math.atan2(dx,dy)+bend;
        shin.rotation.z = -2*bend;
      }
      chest.rotation.z = tilt;
      chest.rotation.y = -.163*charge + .074*strike + .068*hit;
      head.rotation.z = -.62*tilt - .072*charge + .224*hit + .021*cos(t*2.7);
      head.rotation.y = -.73*chest.rotation.y - .04;
      if (cape) {
        cape.rotation.z = -.1 + .066*sin(t*3) + .215*charge - .386*strike + .182*hit;
        hem.rotation.z = -.098 + .108*sin(t*3-.94) - .216*strike;
      }
      for (let i=0; i<2; i++) {
        const { arm, fore, hand, pad } = arms[i], s = i ? 1 : -1;
        const a = i ? (mech ? .3 : mage ? .187 : .092) + (knight ? .998 : mage ? .392 : -.238)*charge
          + (mech ? .097 : mage ? .318 : .275)*strike - .562*hit : .332 - .491*strike + .585*charge + .294*hit;
        const f = i ? 1.28 + (knight ? 1.196 : mage ? .567 : .155)*charge + .168*strike - .46*hit
          : 1.178 + .586*charge + (mage ? .416 : -.505)*strike + 1.14*hit;
        const upperAngle = a + .039*sway*s;
        arm.rotation.z = upperAngle - tilt;
        fore.rotation.z = f - upperAngle;
        hand.rotation.z = -f;
        pad.rotation.z = .235*upperAngle;
        pad.rotation.x = s*(.049+.096*charge);
      }
      const idle = knight ? .824 : mage ? 1.202 : .023;
      const raised = knight ? 1.486 : mage ? 1.17 : .237;
      weapon.rotation.z = idle + (raised-idle)*charge + ((mech ? .017 : .051)-idle)*strike - .476*hit + .026*sway;
      if (rotor) { rotor.rotation.z = t*1.58 + 1.75*charge + 2.524*strike; rotor.scale.setScalar(1+.219*charge); }
      if (barrel) barrel.position.x = .114 + .041*charge - .085*strike;
      light.emissiveIntensity = .77 + .102*sway + .725*charge + 1.21*strike;
      core.emissiveIntensity = .98 + 1.084*charge + 1.405*strike;
    }
    return finish(muzzle,pose);
  };
})(globalThis);
