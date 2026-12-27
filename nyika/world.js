// The living country: one 3D scene driven by one shared state.
// World.set(state, derived) is the only way the rest of the app changes it.
const World = (() => {
  const S = 12, MID = [29.2, -19];
  const at = (lon, lat) => [(lon - MID[0]) * .945 * S, -(lat - MID[1]) * S];
  const OUT = [[25.26, -17.8], [25.85, -17.93], [26.7, -18.07], [27.02, -17.96], [27.35, -17.62], [27.8, -17.2], [28.3, -16.85], [28.76, -16.52], [28.9, -16.04], [29.5, -15.65], [30.42, -15.63], [30.42, -16], [31.2, -16.05], [31.9, -16.4], [32.9, -16.7], [32.98, -17.3], [33, -17.95], [32.7, -18.7], [32.9, -19.1], [32.75, -19.75], [32.65, -20.55], [32.3, -21.1], [32.45, -21.3], [31.3, -22.4], [30.3, -22.35], [29.4, -22.19], [29.05, -22.2], [28, -21.57], [27.7, -21.1], [27.7, -20.5], [27.3, -20.5], [26.2, -19.55], [25.97, -19], [25.3, -18.2]];
  let R, scene, cam, sun, hemi, T, host, ok = false, night = 0, nightTo = 0, dirty = true, focus = null, onPick = () => {};
  const spots = {}, live = {}, mats = {};
  const view = { yaw: .12, pitch: .84, dist: 104, x: 0, y: 0, z: -3 }, goal = { ...view };
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const mat = (c, o = {}) => { const k = c + JSON.stringify(o); return mats[k] || (mats[k] = new T.MeshStandardMaterial({ color: c, roughness: .9, flatShading: true, ...o })); };
  const mesh = (g, m, x = 0, y = 0, z = 0, p = scene) => { const o = new T.Mesh(g, typeof m === 'string' ? mat(m) : m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const box = (w, h, d, m, x, y, z, p) => mesh(new T.BoxGeometry(w, h, d), m, x, y + h / 2, z, p);
  const cyl = (a, b, h, n, m, x, y, z, p) => mesh(new T.CylinderGeometry(a, b, h, n), m, x, y + h / 2, z, p);
  const ball = (r, m, x, y, z, p, d = 1) => mesh(new T.IcosahedronGeometry(r, d), m, x, y, z, p);

  function canvasTex(w, h, draw, rep) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep); } return t;
  }

  // Paint the top of the country: grassland, red soils, fields and roads.
  function land() {
    const pts = OUT.map(p => at(...p)), sh = new T.Shape(pts.map(([x, z]) => new T.Vector2(x, -z)));
    const N = 1400, W = 100, px = (x, z) => [(x / W + .5) * N, (z / W + .5) * N];
    const tex = canvasTex(N, N, g => {
      g.fillStyle = '#c9b25a'; g.fillRect(0, 0, N, N);
      const blot = (n, cols, r0, r1, a) => { for (let i = 0; i < n; i++) { g.globalAlpha = a; g.fillStyle = cols[i % cols.length]; g.beginPath(); const x = rnd() * N, y = rnd() * N, r = r0 + rnd() * r1; for (let k = 0; k < 9; k++) { const t = k / 9 * 6.283, q = r * (.7 + rnd() * .5); g.lineTo(x + Math.cos(t) * q * 1.4, y + Math.sin(t) * q); } g.fill(); } };
      blot(90, ['#a9ab52', '#d8c069', '#b99a4c', '#8fa04c', '#c98d4b'], 40, 110, .4);
      blot(260, ['#93a34e', '#dcc877', '#b8743f'], 6, 22, .3);
      const [ex, ey] = px(...at(32.6, -18.9)), hl = g.createRadialGradient(ex, ey, 20, ex, ey, 330);
      hl.addColorStop(0, 'rgba(78,128,66,.85)'); hl.addColorStop(1, 'rgba(78,128,66,0)'); g.globalAlpha = 1; g.fillStyle = hl; g.fillRect(0, 0, N, N);
      for (let i = 0; i < 26; i++) { const [x, y] = px(...at(30.1 + rnd() * 1.6, -17.1 - rnd() * .6)); g.save(); g.translate(x, y); g.rotate(rnd()); g.globalAlpha = .75; g.fillStyle = ['#7f9c3d', '#a8622f', '#d9bf55'][i % 3]; g.fillRect(-26, -16, 52, 32); g.restore(); }
      g.globalAlpha = 1; g.strokeStyle = '#efe0b2'; g.lineWidth = 6; g.lineCap = g.lineJoin = 'round';
      const road = (...ids) => { g.beginPath(); ids.forEach((id, i) => { const p = PLACES[id], [x, y] = px(...at(p.lon, p.lat)); i ? g.quadraticCurveTo(...road.last.map((v, k) => (v + [x, y][k]) / 2 + (k ? 14 : -10)), x, y) : g.moveTo(x, y); road.last = [x, y]; }); g.stroke(); };
      road('falls', 'hwange', 'school', 'home', 'market', 'farm', 'kariba'); road('market', 'gz', 'school');
    });
    const top = new T.ShapeGeometry(sh), uv = top.attributes.uv, ps = top.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / W + .5, ps.getY(i) / W + .5);
    const lid = mesh(top, new T.MeshStandardMaterial({ map: tex, roughness: 1 })); lid.rotation.x = -Math.PI / 2; lid.castShadow = false;
    const side = mesh(new T.ExtrudeGeometry(sh, { depth: 4, bevelEnabled: false }), mat('#a4562f'), 0, -4.03, 0); side.rotation.x = -Math.PI / 2; side.castShadow = false;
    const under = mesh(new T.ExtrudeGeometry(sh, { depth: 2.6, bevelEnabled: false }), mat('#6f3a26'), 0, -6.6, 0); under.rotation.x = -Math.PI / 2; under.scale.set(.985, .985, 1); under.castShadow = false;
  }

  // The Zambezi hugs the northern border and swells into Lake Kariba.
  function river() {
    const p = OUT.slice(0, 11).map(q => at(...q)), w = [.8, 1, 1.2, 2.6, 5, 6, 5.6, 2, 1, 1, .8], v = [], n = p.length;
    const cx = 4, cz = 6, inn = p.map(([x, z], i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)]; let nx = -(b[1] - a[1]), nz = b[0] - a[0]; const l = Math.hypot(nx, nz); nx /= l; nz /= l; if (nx * (cx - x) + nz * (cz - z) < 0) { nx = -nx; nz = -nz; } return [x + nx * w[i], z + nz * w[i]]; });
    for (let i = 0; i < n - 1; i++) { const [a, b, c, d] = [p[i], p[i + 1], inn[i], inn[i + 1]]; v.push(a[0], 0, a[1], c[0], 0, c[1], b[0], 0, b[1], b[0], 0, b[1], c[0], 0, c[1], d[0], 0, d[1]); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
    live.river = mesh(g, new T.MeshStandardMaterial({ color: '#1f8f9c', roughness: .25, metalness: .1, side: T.DoubleSide }), 0, .12, 0); live.river.castShadow = false;
  }

  const spot = id => { const p = PLACES[id], [x, z] = at(p.lon, p.lat), g = new T.Group(); g.position.set(x, 0, z); scene.add(g); spots[id] = g; const h = new T.Mesh(new T.SphereGeometry(5, 8, 6), new T.MeshBasicMaterial({ visible: false })); h.userData.id = id; h.position.y = 2; g.add(h); return g; };
  const windowMat = () => new T.MeshStandardMaterial({ color: '#31454a', emissive: '#ffc34d', emissiveIntensity: 0, roughness: .5 });

  function falls() {
    const g = spot('falls'), rock = mat('#5b4a43'), rock2 = mat('#76604f');
    [[-5, 3.2, 2.6], [-2.6, 3.6, 3], [0, 3.4, 2.8], [2.6, 3.7, 3], [5, 3.1, 2.5]].forEach(([x, h, d], i) => box(2.8, h, d, i % 2 ? rock : rock2, x, 0, -2.2, g));
    box(13, .9, 3.4, rock2, 0, 0, 3.6, g);
    const top = box(12.4, .16, 2.4, mat('#2a9aa6', { roughness: .2 }), 0, 3.66, -2.4, g); top.castShadow = false;
    const tex = canvasTex(256, 128, (c, w, h) => { c.fillStyle = '#d9f3f2'; c.fillRect(0, 0, w, h); for (let i = 0; i < 150; i++) { c.fillStyle = ['#ffffff', '#9ed6da', '#c4ebec'][i % 3]; c.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 20 + rnd() * 60); } }, [1, 1]);
    live.curtain = []; for (let i = 0; i < 9; i++) { const m = mesh(new T.PlaneGeometry(1.34, 3.7), new T.MeshStandardMaterial({ map: tex, transparent: true, opacity: .95, side: T.DoubleSide, roughness: .4 }), -5.36 + i * 1.34, 1.9, -.62 + (i % 2) * .1, g); m.castShadow = false; live.curtain.push(m); }
    live.fallTex = tex;
    const pool = box(12.6, .22, 2.8, mat('#6fc3c6', { roughness: .2 }), 0, 0, .7, g); pool.castShadow = false;
    const n = 170, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (rnd() - .5) * 12; pos[i * 3 + 1] = rnd() * 5; pos[i * 3 + 2] = rnd() * 2.4; }
    const mg = new T.BufferGeometry(); mg.setAttribute('position', new T.BufferAttribute(pos, 3));
    const dot = canvasTex(32, 32, c => { const r = c.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, 32, 32); });
    live.mist = new T.Points(mg, new T.PointsMaterial({ map: dot, size: 1.9, transparent: true, opacity: .4, depthWrite: false })); g.add(live.mist);
    live.bow = new T.Group(); live.bow.position.set(1, .4, 1.8); g.add(live.bow);
    ['#e5533c', '#f6a12c', '#ffe066', '#58b368', '#3f8fd2', '#7a5cc0'].forEach((c, i) => { const m = new T.Mesh(new T.TorusGeometry(4.3 - i * .16, .085, 5, 40, Math.PI), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .5, depthWrite: false })); live.bow.add(m); });
    live.drop = ball(.32, mat('#ffc629'), 5.9, 3.9, .9, g); live.drop.visible = false;
    for (let i = 0; i < 9; i++) ball(.5 + rnd() * .4, mat(i % 2 ? '#4f7d3a' : '#6b9440'), -6 + i * 1.5, 1.2, 4 + rnd() * .8, g);
  }

  function dam() {
    const g = spot('kariba'), con = mat('#d8d4c8'), arc = (r, h, th, m, y = 0) => { const s = new T.Shape(); s.absarc(0, 0, r, .5, Math.PI - .5, false); s.absarc(0, 0, r - th, Math.PI - .5, .5, true); const o = mesh(new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 22 }), m, 0, y, 5.4, g); o.rotation.x = -Math.PI / 2; return o; };
    g.rotation.y = -.35;
    arc(6.4, 4.2, .9, con); arc(6.6, .35, 1.2, mat('#f2eee2'), 4.2);
    [[-6.4, .6], [6.4, .6]].forEach(([x, z]) => { const h = mesh(new T.DodecahedronGeometry(3.1, 0), mat('#8a6a45'), x, .8, z, g); h.scale.y = 1.35; const k = ball(1.2, mat('#6b9440'), x, 5, z, g); k.scale.y = .5; });
    live.lake = mesh(new T.CylinderGeometry(6.6, 6.6, 1, 28), new T.MeshStandardMaterial({ color: '#1f8f9c', roughness: .2, metalness: .1 }), 0, 0, -4.6, g); live.lake.castShadow = false;
    live.jets = [-2.2, 0, 2.2].map(x => { const j = mesh(new T.CylinderGeometry(.22, .62, 3.4, 8), new T.MeshStandardMaterial({ color: '#e6fbfb', transparent: true, opacity: .9 }), x, 1.5, 1.4, g); j.rotation.x = -.75; j.castShadow = false; return j; });
    const out = box(6, .2, 5, mat('#46adb3', { roughness: .2 }), 0, 0, 4, g); out.castShadow = false;
    box(3.2, 1.6, 1.8, mat('#efe7d2'), -4.8, 0, 4.6, g); live.hall = windowMat(); box(2.6, .5, .1, live.hall, -4.8, .7, 5.5, g);
    live.rotor = new T.Group(); live.rotor.position.set(-4.8, 2.5, 4.6); g.add(live.rotor); for (let i = 0; i < 6; i++) { const b = box(.24, .95, .12, mat('#d9472b'), 0, .1, 0, new T.Group()); const h = b.parent; h.rotation.z = i * Math.PI / 3; live.rotor.add(h); }
    // Power lines run from the dam to the city, the homestead and the school.
    live.wire = new T.LineBasicMaterial({ color: '#6b6258' });
    const line = (ids) => { const v = []; for (let k = 0; k < ids.length - 1; k++) { const a = spots0(ids[k]), b = spots0(ids[k + 1]), L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 6); for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t; if (i && i < n) { const p = new T.Group(); p.position.set(x, 0, z); scene.add(p); cyl(.05, .3, 3, 4, '#7b7468', 0, 0, 0, p); box(1.3, .08, .08, '#7b7468', 0, 2.4, 0, p); } if (i < n) for (let s = 0; s < 6; s++) for (const q of [s / 6, (s + 1) / 6]) { const u = t + q / n; v.push(a[0] + (b[0] - a[0]) * u, 2.5 - Math.sin(q * Math.PI) * .7, a[1] + (b[1] - a[1]) * u); } } } const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(v, 3)); scene.add(new T.LineSegments(lg, live.wire)); };
    const spots0 = id => at(PLACES[id].lon, PLACES[id].lat); line(['kariba', 'market']); line(['kariba', 'home', 'school']);
  }

  const hut = (g, x, z, s, band) => { const h = new T.Group(); h.position.set(x, 0, z); h.scale.setScalar(s); g.add(h); cyl(1.25, 1.3, 1.5, 14, '#c98a55', 0, 0, 0, h); cyl(1.29, 1.33, .4, 14, band, 0, .15, 0, h); cyl(.05, 1.95, 1.6, 14, '#b89a57', 0, 1.4, 0, h); box(.6, 1.05, .12, '#4a2c1c', 0, 0, 1.24, h); const w = box(.4, .35, .1, live.homeWin, .85, .75, .95, h); w.rotation.y = .7; };
  const beast = (g, x, z, s, c, big) => { const a = new T.Group(); a.position.set(x, 0, z); a.scale.setScalar(s); g.add(a); const m = mat(c); box(.55, .55, 1.2, m, 0, .6, 0, a); box(.34, .4, .45, m, 0, .95, .75, a); [[-.18, .45], [.18, .45], [-.18, -.45], [.18, -.45]].forEach(([p, q]) => box(.13, .62, .13, m, p, 0, q, a)); if (big === 'mane') ball(.42, mat('#8a4a1e'), 0, 1.12, .62, a, 0); if (big === 'horn') { cyl(.02, .05, .55, 4, '#3b2a20', -.1, 1.3, .72, a); cyl(.02, .05, .55, 4, '#3b2a20', .1, 1.3, .72, a); } a.traverse(o => o.castShadow = false); return a; };

  function home() {
    const g = spot('home'); live.homeWin = windowMat();
    const yard = cyl(5.4, 5.4, .08, 26, '#d9b27a', 0, .02, 0, g); yard.castShadow = false;
    hut(g, -2.6, -1.6, 1.15, '#d9472b'); hut(g, 1.9, -2.3, 1.3, '#0a6c74'); hut(g, 3.3, 1.5, .95, '#ffc629');
    for (let i = 0; i < 5; i++) ball(.16, mat('#6f675e'), Math.cos(i * 1.26) * .5, .15, 1.2 + Math.sin(i * 1.26) * .5, g, 0);
    live.fire = mesh(new T.ConeGeometry(.3, .8, 6), new T.MeshBasicMaterial({ color: '#ff8b2b' }), 0, .45, 1.2, g); live.fire.castShadow = false;
    for (let i = 0; i < 16; i++) { const a = i / 16 * 5.4; cyl(.07, .07, .8, 5, '#6d4a2c', -3.4 + Math.cos(a) * 1.7, 0, 2.6 + Math.sin(a) * 1.7, g); }
    beast(g, -3.6, 2.3, .85, '#8c5a34', 'horn'); beast(g, -2.8, 3, .8, '#e9dfcf', 'horn').rotation.y = 1.4;
  }

  function school() {
    const g = spot('school'); live.schoolWin = windowMat();
    box(8.4, 1.9, 2.5, '#f3e3c0', 0, 0, -1, g); const rf = mesh(new T.CylinderGeometry(1.9, 1.9, 9, 3), mat('#c2452d'), 0, 2.45, -1, g); rf.rotation.set(Math.PI / 2, 0, Math.PI / 2); rf.rotation.set(0, 0, Math.PI / 2); rf.scale.set(.75, 1, .85); rf.rotation.x = Math.PI / 6 * 0;
    for (let i = 0; i < 5; i++) box(.9, .7, .1, live.schoolWin, -3.2 + i * 1.6, .75, .28, g);
    box(3, 1.7, 2.2, '#e8cf9a', 4.4, 0, 2.2, g); box(3.3, .18, 2.5, '#0a6c74', 4.4, 1.7, 2.2, g); box(1.1, .6, .1, live.schoolWin, 4.4, .7, 3.32, g);
    const pn = box(1.8, .06, 1.1, mat('#1d3f6e', { roughness: .2, metalness: .4 }), 4.4, 2.05, 2.2, g); pn.rotation.x = .35;
    cyl(.06, .06, 4.2, 6, '#e8e8e8', -4.3, 0, 2.4, g); ['#2f8a3c', '#ffc629', '#d9352b', '#1c1c1c', '#d9352b', '#ffc629', '#2f8a3c'].forEach((c, i) => box(1.5, .13, .04, c, -3.5, 4 - i * .13, 2.4, g));
    const pitch = box(4.6, .05, 3, '#7ea544', -.6, .02, 3, g); pitch.castShadow = false;
    // Balancing rocks of Matobo, just south of the city.
    const [mx, mz] = at(28.5, -21.25), r = (s, x, y, z, sy = .7) => { const o = mesh(new T.DodecahedronGeometry(s, 1), mat('#9c8d80'), mx + x, y, mz + z); o.scale.y = sy; o.rotation.y = rnd() * 6; }; r(1.7, 0, .8, 0); r(1.2, .2, 2.4, 0, .8); r(1.5, .1, 3.8, .1, .6); r(1.3, 3, .6, .7); r(1, 3.2, 1.8, .6, .8);
  }

  function farm() {
    const g = spot('farm'); const soil = box(9.4, .1, 6.6, '#8a4c2b', 0, .02, 0, g); soil.castShadow = false;
    const geo = new T.ConeGeometry(.24, 1.5, 5), n = 13 * 9; geo.translate(0, .75, 0);
    live.maize = new T.InstancedMesh(geo, new T.MeshStandardMaterial({ color: '#fff', flatShading: true }), n); live.maize.castShadow = true; g.add(live.maize);
    live.cob = new T.InstancedMesh(new T.IcosahedronGeometry(.13, 0), mat('#ffc629'), n); g.add(live.cob);
    live.pivot = new T.Group(); live.pivot.position.set(0, 0, 0); g.add(live.pivot); box(4.6, .1, .1, '#dfe5e2', 2.3, 2.3, 0, live.pivot); [0, 2.2, 4.4].forEach(x => box(.1, 2.3, .1, '#b9c2bf', x, 0, 0, live.pivot));
    live.spray = box(4.4, 1.3, .3, new T.MeshStandardMaterial({ color: '#cdeef0', transparent: true, opacity: .35, depthWrite: false }), 2.4, .95, 0, live.pivot); live.spray.castShadow = false;
    box(2.6, 1.8, 2.2, '#c2452d', -6.4, 0, -1.6, g); const rf = cyl(.1, 2.1, 1.2, 4, '#efe7d2', -6.4, 1.8, -1.6, g); rf.rotation.y = Math.PI / 4; cyl(.8, .8, 3, 12, '#cfd6d4', -6.2, 0, 1.4, g); cyl(.05, .85, .6, 12, '#9aa5a3', -6.2, 3, 1.4, g);
  }

  function market() {
    const g = spot('market'); live.cityWin = windowMat(); const cols = ['#d9472b', '#ffc629', '#0a6c74', '#e98a2e', '#5a8f3c', '#c04a7d'];
    const floor = cyl(6, 6, .08, 26, '#d8c09a', 0, .02, 1.4, g); floor.castShadow = false;
    cols.forEach((c, i) => { const x = (i % 3 - 1) * 3.2, z = i < 3 ? .2 : 3.2; [[-1, -.8], [1, -.8], [-1, .8], [1, .8]].forEach(([p, q]) => cyl(.05, .05, 1.7, 4, '#7a5634', x + p, 0, z + q, g)); const t = cyl(.7, 1.75, .6, 4, c, x, 1.7, z, g); t.rotation.y = Math.PI / 4; box(2, .7, 1, '#a87445', x, 0, z, g); for (let k = 0; k < 6; k++) ball(.2, mat(cols[(i + k) % 6]), x - .75 + k * .3, .82, z + (k % 2) * .28 - .1, g, 0); });
    [[-4, 6.4, 1.7], [-1.6, 9, 1.9], [1, 7.2, 1.7], [3.4, 10.4, 1.6], [5.4, 5.4, 1.6]].forEach(([x, h, w], i) => { box(w, h, w, ['#e6dcc8', '#b7c9c8', '#d9a978', '#9db7bb', '#efe3cd'][i], x, 0, -4.4 - (i % 2), g); for (let y = 1; y < h - .5; y += 1.1) box(w * .75, .42, .08, live.cityWin, x, y, -4.4 - (i % 2) + w / 2 + .02, g); });
    const k = new T.Group(); k.position.set(5.6, 0, 2.4); k.rotation.y = .5; g.add(k); box(1.1, 1, 2.3, '#f7f3ea', 0, .25, 0, k); box(1.14, .25, 2.34, '#0a6c74', 0, .5, 0, k); box(1.13, .35, 1.7, '#2a3b40', 0, .82, .1, k); [[-.5, .7], [.5, .7], [-.5, -.7], [.5, -.7]].forEach(([x, z]) => { const w = cyl(.24, .24, .16, 10, '#222', x, .1, z, k); w.rotation.z = Math.PI / 2; });
  }

  function ruins() {
    const g = spot('gz'); live.stone = canvasTex(512, 256, (c, w, h) => { c.fillStyle = '#7d7267'; c.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let i = -1; i < 17; i++) { c.fillStyle = ['#a99c8c', '#b8ab99', '#998c7e', '#c2b6a3'][Math.floor(rnd() * 4)]; c.fillRect(i * 32 + (r % 2) * 16 + 1, r * 16 + 1, 30, 14); } }, [6, 1]);
    const m = new T.MeshStandardMaterial({ map: live.stone, roughness: 1, side: T.DoubleSide }), ring = (r, h, a0, a1, th) => { const o = mesh(new T.CylinderGeometry(r, r + .15, h, 44, 1, true, a0, a1), m, 0, h / 2, 0, g); const i = mesh(new T.CylinderGeometry(r - th, r - th, h, 44, 1, true, a0, a1), m, 0, h / 2, 0, g); const t = mesh(new T.RingGeometry(r - th, r, 44, 1, a0 - Math.PI / 2, a1), mat('#c2b6a3', { side: T.DoubleSide }), 0, h, 0, g); t.rotation.x = -Math.PI / 2; [o, i, t].forEach(q => q.scale[q === t ? 'y' : 'z'] = .78); };
    ring(6, 2.6, .5, 5.5, .7); ring(3.9, 1.7, 2.4, 3, .5);
    live.tower = mesh(new T.CylinderGeometry(1, 1.6, 4, 24), new T.MeshStandardMaterial({ map: live.stone, roughness: 1 }), -1.4, 2, .2, g);
    [[2.6, 1.6], [4, -1], [-3.6, 2.4]].forEach(([x, z]) => tree(x, z, .8, '#5e8a3b', g));
    const b = new T.Group(); b.position.set(2.9, 0, 4.2); g.add(b); cyl(.28, .36, 1.6, 6, '#8f8f7c', 0, 0, 0, b); const bd = ball(.42, mat('#9c9c86'), 0, 2, 0, b); bd.scale.set(.75, 1.2, .8); ball(.2, mat('#9c9c86'), 0, 2.6, .1, b, 0); const bk = mesh(new T.ConeGeometry(.08, .32, 5), mat('#7d7d6b'), 0, 2.58, .36, b); bk.rotation.x = Math.PI / 2;
  }

  function hwange() {
    const g = spot('hwange'); live.pan = cyl(2.4, 2.4, .08, 22, mat('#3aa0a8', { roughness: .2 }), -2.4, .06, 1.6, g); live.pan.scale.z = .7; live.pan.castShadow = false;
    const mud = cyl(3, 3, .05, 22, '#a77747', -2.4, .02, 1.6, g); mud.scale.z = .74; mud.castShadow = false;
    [[4.6, -3], [-5.2, -2], [1, -4.6]].forEach(([x, z]) => { cyl(.12, .2, 2.4, 6, '#6d4a2c', x, 0, z, g); const c = cyl(1.9, 1.3, .5, 9, '#7f9c3d', x, 2.3, z, g); });
    live.impala = []; live.lions = []; for (let i = 0; i < 16; i++) live.impala.push(beast(g, -4 + rnd() * 9, -3.4 + rnd() * 7, .62, '#c07a3c', 'horn')); for (let i = 0; i < 6; i++) live.lions.push(beast(g, 2 + rnd() * 4, 1 + rnd() * 3, .86, '#dba34d', 'mane'));
    const e = new T.Group(); e.position.set(-4.6, 0, 3.8); e.rotation.y = .7; g.add(e); const m = mat('#7c7a78'); const bd = ball(1.05, m, 0, 1.55, 0, e); bd.scale.set(.85, .95, 1.25); ball(.62, m, 0, 1.9, 1.35, e); [[-.45, .6], [.45, .6], [-.45, -.7], [.45, -.7]].forEach(([x, z]) => cyl(.2, .22, 1.1, 7, m, x, 0, z, e)); const tr = cyl(.1, .2, 1.5, 6, m, 0, .5, 1.9, e); tr.rotation.x = -.15; [-1, 1].forEach(s => { const r = ball(.55, m, s * .62, 1.95, 1.05, e, 0); r.scale.x = .18; const k = cyl(.03, .07, .7, 5, '#f4ead2', s * .22, 1.1, 1.95, e); k.rotation.x = 1; });
  }

  function tree(x, z, s, c, p) { const t = new T.Group(); t.position.set(x, 0, z); t.scale.setScalar(s); (p || scene).add(t); cyl(.12, .2, 1.2, 5, '#5d4030', 0, 0, 0, t); const a = ball(1, mat(c), 0, 1.7, 0, t, 0); a.scale.y = .75; return t; }

  function scatter() {
    const inside = (x, z) => { let c = false; const p = scatter.p || (scatter.p = OUT.map(q => at(...q))); for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
    const cen = Object.values(PLACES).map(p => at(p.lon, p.lat)), free = (x, z, m = 8.2) => inside(x, z) && inside(x * 1.05, z * 1.05) && cen.every(c => Math.hypot(c[0] - x, c[1] - z) > m), N = 300;
    const can = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ color: '#fff', flatShading: true, roughness: .9 }), N), trk = new T.InstancedMesh(new T.CylinderGeometry(.1, .18, 1.2, 5), mat('#5d4030'), N);
    const M = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color(), msasa = ['#b5432b', '#d46a35', '#c9572c', '#8f3a2a', '#7f9c3d', '#5e8a3b', '#93a746']; let i = 0, tries = 0;
    while (i < N && tries++ < 9000) { const x = (rnd() - .5) * 92, z = (rnd() - .5) * 84; if (!free(x, z)) continue; if (z < -18 && x < 0 && !inside(x - 6, z - 8)) continue; const s = .55 + rnd() * .75; M.compose(new T.Vector3(x, 1.25 * s + .35, z), q, new T.Vector3(s, s * .72, s)); can.setMatrixAt(i, M); can.setColorAt(i, c.set(msasa[Math.floor(rnd() * 7)])); M.compose(new T.Vector3(x, .6 * s, z), q, new T.Vector3(s, s, s)); trk.setMatrixAt(i, M); i++; }
    can.count = trk.count = i; can.castShadow = trk.castShadow = true; scene.add(can, trk);
    [[31.2, -21.9], [30.3, -21.8], [29.6, -21.7], [27.9, -18.4], [29.2, -16.6]].forEach(([a, b]) => { const [x, z] = at(a, b), t = new T.Group(); t.position.set(x, 0, z); scene.add(t); cyl(.75, 1.05, 2.6, 9, '#9a7b66', 0, 0, 0, t); for (let k = 0; k < 6; k++) { const br = cyl(.07, .2, 1.4, 5, '#9a7b66', Math.cos(k * 1.05) * .6, 2.4, Math.sin(k * 1.05) * .6, t); br.rotation.set(Math.sin(k * 1.05) * .7, 0, -Math.cos(k * 1.05) * .7); ball(.42, mat('#8aa04a'), Math.cos(k * 1.05) * 1.25, 3.7, Math.sin(k * 1.05) * 1.25, t, 0); } });
    [[32.55, -18.1, 4.6], [32.45, -18.8, 3.6], [32.55, -19.7, 4], [32.2, -19.4, 2.6], [32.3, -20.2, 2.6], [32.6, -17.5, 2.6]].forEach(([a, b, h]) => { const [x, z] = at(a, b); const m = mesh(new T.ConeGeometry(h * .95, h, 7), mat('#5d7d4a'), x, h / 2, z); m.rotation.y = rnd() * 3; const t = mesh(new T.ConeGeometry(h * .4, h * .42, 7), mat('#8d8f86'), x, h * .8, z); t.rotation.y = m.rotation.y; });
    live.clouds = []; const cm = new T.MeshStandardMaterial({ color: '#fff', roughness: 1, transparent: true, opacity: .93, emissive: '#fff', emissiveIntensity: .18 }); live.cloudMat = cm;
    for (let k = 0; k < 11; k++) { const g = new T.Group(); g.position.set((rnd() - .5) * 96, 15 + rnd() * 5, k < 5 ? -46 + rnd() * 10 : -34 + rnd() * 60); g.scale.setScalar(.75); for (let j = 0; j < 4; j++) { const b = ball(1.5 + rnd() * 1.3, cm, j * 1.8 - 2.6, rnd() * .6, rnd() * 1.4, g); b.scale.y = .55; b.castShadow = false; b.receiveShadow = false; } scene.add(g); live.clouds.push(g); }
    const n = 420, v = new Float32Array(n * 6); for (let k = 0; k < n; k++) { const x = (rnd() - .5) * 86, y = rnd() * 15, z = (rnd() - .5) * 78; v.set([x, y, z, x - .12, y - .9, z], k * 6); } const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(v, 3)); live.rain = new T.LineSegments(rg, new T.LineBasicMaterial({ color: '#8fc4d4', transparent: true, opacity: .55 })); scene.add(live.rain);
  }

  function init(el, pick) {
    host = el; onPick = pick; T = window.THREE; if (!T) return false;
    try { R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
    const small = Math.min(innerWidth, innerHeight) < 600; R.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
    el.prepend(R.domElement); R.domElement.setAttribute('aria-hidden', 'true');
    scene = new T.Scene(); cam = new T.PerspectiveCamera(34, 1, 1, 400);
    hemi = new T.HemisphereLight('#dff2ff', '#b98b52', 1.5); scene.add(hemi);
    sun = new T.DirectionalLight('#fff0cf', 3.1); sun.position.set(-46, 62, 34); sun.castShadow = true; const sc = sun.shadow; sc.mapSize.setScalar(small ? 1536 : 2560); Object.assign(sc.camera, { left: -58, right: 58, top: 56, bottom: -56, near: 10, far: 170 }); sc.bias = -.0008; sc.normalBias = .06; scene.add(sun);
    land(); river(); falls(); dam(); home(); school(); farm(); market(); ruins(); hwange(); scatter(); controls(); size(); new ResizeObserver(size).observe(el);
    ok = true; if (!navigator.webdriver) requestAnimationFrame(loop); return true;
  }

  function size() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (!focus) goal.dist = overview(); }
  const overview = () => Math.min(215, Math.max(112, 158 / Math.max(.45, host.clientWidth / host.clientHeight)));

  function controls() {
    const el = R.domElement, pts = new Map(); let moved = 0, pinch = 0;
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; return; } goal.yaw -= dx * .005; goal.pitch = Math.min(1.35, Math.max(.28, goal.pitch + dy * .004)); });
    const up = e => { if (pts.delete(e.pointerId) && moved < 8 && e.type === 'pointerup') { const r = el.getBoundingClientRect(), ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), cam); const hit = ray.intersectObjects(Object.values(spots).map(g => g.children[0]))[0]; if (hit) onPick(hit.object.userData.id); } pinch = 0; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY > 0 ? 1.08 : .93); }, { passive: false });
  }
  const zoom = f => { goal.dist = Math.min(200, Math.max(16, goal.dist * f)); };

  function go(id) {
    focus = id || null;
    if (!id) Object.assign(goal, { yaw: .12, pitch: .84, dist: overview(), x: 0, y: 0, z: -3 });
    else { const p = spots[id].position; Object.assign(goal, { yaw: id === 'kariba' || id === 'farm' ? -.5 : .42, pitch: .5, dist: 31 / Math.min(1.15, Math.max(.72, host.clientWidth / host.clientHeight)), x: p.x, y: 2.1, z: p.z }); }
  }

  // Everything the state changes, in one place.
  function set(s, d) {
    if (!ok) return; const m = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color(), good = new T.Color('#5f9d38'), dry = new T.Color('#c9a94a');
    const f = Math.min(1, d.flow / 2200); live.curtain.forEach((p, i) => { const o = Math.abs(i - 4) / 4; p.visible = f > .12 + o * .35 || i === 4; p.material.opacity = .55 + f * .45; }); live.mist.material.opacity = .06 + f * .5; live.bow.visible = f > .3 && !s.night;
    const lv = .6 + d.lake / 100 * 3.1; live.lake.scale.y = lv; live.lake.position.y = lv / 2; live.river.scale.setScalar(1);
    live.jets.forEach(j => { const g = s.gate / 100; j.visible = g > .03; j.scale.set(.4 + g * 1.1, .5 + g * .7, .4 + g * 1.1); });
    const y = d.yield / 8, n = 13; for (let i = 0; i < n * 9; i++) { const x = (i % n - 6) * .7, z = (Math.floor(i / n) - 4) * .7, h = .22 + y * 1.25 * (.9 + (i * 7 % 5) * .05); m.compose(new T.Vector3(x, .1, z), q, new T.Vector3(.6 + y * .6, h, .6 + y * .6)); live.maize.setMatrixAt(i, m); live.maize.setColorAt(i, c.copy(dry).lerp(good, Math.min(1, y * 1.2))); const k = y > .5 ? .6 + y * .7 : .001; m.compose(new T.Vector3(x + .16, .1 + h * .75, z + .1), q, new T.Vector3(k, k * 1.5, k)); live.cob.setMatrixAt(i, m); } live.maize.instanceMatrix.needsUpdate = live.cob.instanceMatrix.needsUpdate = true; if (live.maize.instanceColor) live.maize.instanceColor.needsUpdate = true;
    live.spray.visible = s.irr > 2; live.spray.material.opacity = .15 + s.irr / 200;
    live.impala.forEach((a, i) => a.visible = i < Math.round(d.impala / 38)); live.lions.forEach((a, i) => a.visible = i < Math.round(d.lions / 5)); live.pan.scale.x = .45 + Math.min(1, s.rain / 900) * .6; live.pan.scale.z = live.pan.scale.x * .7;
    const [H, B, U] = d.tower, k = .52, g = new T.CylinderGeometry(U * k, B * k, H * k, 26); live.tower.geometry.dispose(); live.tower.geometry = g; live.tower.position.y = H * k / 2;
    const w = s.rain / 1200; live.clouds.forEach((o, i) => o.visible = i < 2 + w * 10); live.cloudMat.color.set(w > .72 ? '#c3ccd2' : '#ffffff'); live.rain.visible = w > .66;
    nightTo = s.night ? 1 : 0; live.lit = d.lit; live.gate = s.gate; dirty = true;
  }

  function drop(h, t, done) { if (!ok) return done(); live.drop.visible = true; const a = 3.9 * h / 108, t0 = performance.now(); const f = n => { const p = Math.min(1, (n - t0) / (Math.min(3, t) * 420)); live.drop.position.y = .3 + a * (1 - p * p); if (p < 1) requestAnimationFrame(f); else { live.drop.visible = false; done(); } }; requestAnimationFrame(f); }

  const V = () => new T.Vector3();
  function frame(t = 0, snap) {
    if (!ok) return; const k = snap || calm ? 1 : .075; for (const p in view) view[p] += (goal[p] - view[p]) * k;
    const cp = Math.cos(view.pitch); cam.position.set(view.x + Math.sin(view.yaw) * cp * view.dist, view.y + Math.sin(view.pitch) * view.dist, view.z + Math.cos(view.yaw) * cp * view.dist); cam.lookAt(view.x, view.y, view.z);
    night += (nightTo - night) * (snap ? 1 : .06); sun.intensity = 3.1 - night * 2.2; sun.color.set(night > .5 ? '#9db8ff' : '#fff0cf'); hemi.intensity = 1.5 - night * .72; R.toneMappingExposure = 1.12 - night * .1;
    const L = live.lit || 0; [live.cityWin, live.homeWin, live.schoolWin, live.hall].forEach(m => m.emissiveIntensity = (.12 + night * 2.3) * L); live.wire.color.set(night > .5 && L > .1 ? '#ffd873' : '#6b6258');
    if (!calm) { live.fallTex.offset.y = t * .0009 % 1; live.rotor.rotation.z = t * .00006 * (live.gate || 0); live.pivot.rotation.y = t * .00018; live.fire.scale.y = 1 + Math.sin(t * .012) * .25; live.clouds.forEach((c, i) => { c.position.x += .006 + i * .0008; if (c.position.x > 52) c.position.x = -52; }); if (live.rain.visible) live.rain.position.y = -(t * .012 % 3); const p = live.mist.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + .018; if (y > 5.4) y = 0; p.setY(i, y); } p.needsUpdate = true; live.impala.forEach((a, i) => { a.rotation.y = Math.sin(t * .0003 + i) * 1.6 + i; }); live.lions.forEach((a, i) => { a.rotation.y = Math.sin(t * .0002 + i * 2) + i; }); }
    if (dirty) { R.shadowMap.needsUpdate = true; dirty = false; }
    R.render(scene, cam); labels();
  }
  function labels() { const w = host.clientWidth, h = host.clientHeight, put = []; host.querySelectorAll('.pin').forEach(b => { const g = spots[b.dataset.go], v = V().set(g.position.x, b.dataset.go === 'market' ? 12 : 7, g.position.z).project(cam), half = b.offsetWidth / 2 + 4, x = Math.min(w - half, Math.max(half, (v.x + 1) / 2 * w)), bw = b.offsetWidth, bh = b.offsetHeight + 5; let y = (1 - v.y) / 2 * h; if (!focus) { for (let k = 0; k < 6; k++) { const hit = put.find(q => Math.abs(q[0] - x) < (q[2] + bw) / 2 + 3 && Math.abs(q[1] - y) < bh); if (!hit) break; y = hit[1] - bh; } put.push([x, y, bw]); } b.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; b.style.visibility = focus || v.z > 1 || y < 20 || y > h - 10 ? 'hidden' : 'visible'; }); }
  let last = 0, sleeping = false; function loop(t) { requestAnimationFrame(loop); if (document.hidden || sleeping || !host.clientWidth || t - last < 15) return; last = t; frame(t); }
  return { init, set, go, zoom, drop, frame, get ok() { return ok; }, turn: a => goal.yaw += a, sleep: v => sleeping = v };
})();
