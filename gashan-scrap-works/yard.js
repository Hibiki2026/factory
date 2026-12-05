"use strict";
const paint = {
  steel: '#38545a',
  dark: '#223c41',
  metal: '#a8b9b7',
  light: '#dbdfce',
  orange: '#ee7940',
  cream: '#eee1bd',
  gold: '#f4be59',
  teal: '#4fae9d',
  rubber: '#32474b'
};
function arrowMark(m, x, y, z, d, size, col) {
  const f = DIRECTIONS[d], s = [-f[2], 0, f[0]], p = (a, b) => add([x, y, z], add(mul(f, a*size), mul(s, b*size)));
  m.quad(p(-.33, -.09), p(-.33, .09), p(.08, .09), p(.08, -.09), col);
  m.tri(p(0, -.28), p(0, .28), p(.37, 0), col)
}
function stripePanel(m, x, y, z, w) {
  m.box([x, y, z], [w, .13, .035], paint.gold);
  for (let a = -w*.5+.07; a<w*.5-.055; a += .17)
    m.quad([x+a-.04, y-.061, z+.02], [x+a+.035, y-.061, z+.02], [x+a+.12, y+.061, z+.02], [x+a+.047, y+.061, z+.02], paint.dark)
}
function pallet(m, x, z, size = 1, y = 0) {
  for (const a of [-.36, .36])
    m.box([x+a*size, y+.065, z], [.15*size, .13, .88*size], '#9d8059');
  for (let a = -2; a <= 2; a++)
    m.box([x+a*.19*size, y+.16, z], [.17*size, .10, 1*size], '#c7a675')
}
function bale(m, x, y, z, w = .72) {
  m.box([x, y+.17, z], [w, .32, .56], '#b5c4c0');
  for (let j = -2; j <= 2; j++)
    m.box([x+j*w/6, y+.17, z+.285], [.035, .21, .025], j%2 ? '#9badab': '#ccceba');
  for (const t of [-.27, .27]) {
    m.box([x+w*t, y+.335, z], [.045, .013, .59], paint.dark);
    m.box([x+w*t, y+.17, z+.287], [.045, .34, .02], paint.dark)
  }
}
function drum(m, x, z, col) {
  m.tube([x, .025, z], [x, .68, z], .225, col, 14);
  for (const y of [.07, .24, .48, .63])
    m.tube([x, y, z], [x, y+.025, z], .232, paint.steel, 14);
  m.tube([x+.08, .681, z], [x+.08, .695, z], .038, paint.dark, 8)
}
function structure(m) {
  m.box([0, -.48, 0], [75, .37, 75], '#88a39e');
  m.box([0, -.17, 0], [11.2, .33, 7.2], '#737e77');
  m.box([0, -.042, 0], [11.12, .062, 7.12], '#cec7aa');
  for (let x = -5; x <= 5; x++)
    for (let z = -3; z <= 3; z++) {
      const shade = ['#d8d2b9', '#d4cdb3', '#d9d2b8', '#d4ceb5'][Math.abs(x*3+z*7)%4];
      m.box([x, -.012, z], [.994, .024, .994], shade)
    }
  for (const x of [-5.48, 5.48])
    m.box([x, .008, 0], [.045, .009, 6.94], '#f7c367');
  for (const z of [-3.48, 3.48])
    m.box([0, .008, z], [10.95, .009, .045], '#f7c367');
  for (let x = -5; x <= 5; x++) {
    for (let z = -3; z <= 3; z++) {
      m.box([x-.42, .003, z-.42], [.07, .005, .012], '#9caa99');
      m.box([x-.45, .003, z-.393], [.012, .005, .066], '#9caa99')
    }
  }
  for (let i = -6; i <= 6; i++) {
    m.box([i*.85, -.11, 3.609], [.33, .11, .018], i%2 ? '#f2b651': '#33484c')
  }
  // Far wall, strip windows, loading shutters and overhead steelwork.
  m.box([0, 1.65, -7.65], [29, 4, .28], '#719993');
  m.box([0, .32, -7.44], [29, .95, .20], '#4f736f');
  for (let i = -8; i <= 8; i++) {
    const x = i*1.6;
    m.box([x, 2.38, -7.48], [1.54, 1.13, .11], i%3 ? '#abc9bb': '#bdd5c5');
    for (const y of [1.80, 2.37, 2.96])
      m.box([x, y, -7.39], [1.61, .065, .10], paint.steel);
    m.box([x-.79, 2.37, -7.37], [.075, 1.23, .12], paint.steel);
    m.box([x+.015, 2.37, -7.4], [.033, 1.11, .08], '#79958c');
    if (i%3 === 0) {
      m.box([x, 1.5, -7.22], [.18, 3.55, .22], paint.steel);
      m.box([x, 3.45, -7.14], [.31, .19, .36], paint.dark)
    }
  }
  m.box([-3.6, .90, -7.19], [2.73, 2.18, .15], paint.dark);
  for (let i = 0; i<13; i++)
    m.box([-3.6, .02+i*.14, -7.085], [2.55, .125, .08], '#6e8984');
  m.box([-3.6, 1.99, -7.09], [2.89, .16, .26], paint.gold);
  for (let i = 0; i<3; i++) {
    const z = -6.15+i*.24;
    m.tube([1.9, .07, z], [8, .07, z], .108, i === 1 ? '#b87949': '#778a80');
  }
  for (const x of [-5.9, 5.9]) {
    m.box([x, 1.08, -4.05], [.20, 2.80, .25], paint.steel);
    m.box([x, -.18, -4.05], [.49, .20, .48], paint.dark);
    m.beam([x, 1.65, -4.05], [x+(x<0 ? .73: -.73), 2.42, -4.05], .12, .17, paint.steel)
  }
  m.box([0, 2.48, -4.05], [12, .28, .27], '#e6a34c');
  for (const y of [2.32, 2.62])
    m.box([0, y, -4.05], [12.2, .07, .34], paint.gold);
  m.box([-1.9, 2.26, -4.04], [.52, .22, .37], paint.steel);
  for (const x of [-2, -1.80])
    m.tube([x, 1.27, -4.04], [x, 2.18, -4.04], .014, paint.dark, 5);
  m.box([-1.9, 1.23, -4.04], [.29, .15, .20], paint.orange);
  m.tube([-1.9, 1.20, -4.04], [-1.9, 1.01, -4.04], .035, paint.dark);
  m.beam([-1.9, 1.01, -4.04], [-1.78, 1.07, -4.04], .07, .065, paint.dark);
  // Guardrails and stores sit outside the buildable slab.
  for (const [a, b, z] of [[-5.5, -2.7, -3.57], [-.6, 3.9, -3.57]]) {
    for (let i = 0; i<4; i++) {
      const x = mix(a, b, i/3);
      m.box([x, .35, z], [.067, .70, .067], paint.gold);
      m.box([x, .035, z], [.12, .07, .14], paint.dark)
    }
    for (const h of [.35, .67])
      m.beam([a, h, z], [b, h, z], .048, .048, paint.gold)
  }
  for (let i = 0; i<3; i++) {
    const x = -4.7+i*1.18;
    pallet(m, x, -5.35, 1);
    bale(m, x, .22, -5.35, .91);
    if (i !== 1)
      bale(m, x, .56, -5.35, .91)
  }
  for (let i = 0; i<5; i++)
    drum(m, 3.2+i*.50, -4.85, i%2 ? paint.orange: paint.teal);
  for (const x of [6.2, 7.23]) {
    pallet(m, x, -2.1, 1.15, -.26);
    bale(m, x, -.04, -2.1, .91);
    bale(m, x, .30, -2.1, .91)
  }
  for (let i = 0; i<4; i++)
    drum(m, -6.2-Math.floor(i/2)*.48, -1.45+i%2*.50, i%2 ? paint.teal: paint.gold);
  // Floor decals mark the working line.
  for (const x of [-4.54, 1.56])
    for (let i = 0; i<4; i++)
      m.box([x, .011, -1.36+i*.26], [.07, .009, .13], paint.gold);
}
function beltMesh(m, x, z, index) {
  const dir = DIRECTIONS[index], side = [-dir[2], 0, dir[0]], mat = [dir, [0, 1, 0], side], p = (a, y, b) => add([x, y, z], add(mul(dir, a), mul(side, b))), box = (a, y, b, sz, c) => m.box(p(a, y, b), sz, c, mat);
  for (const a of [-.32, .32])
    for (const b of [-.32, .32]) {
      box(a, .12, b, [.07, .24, .07], paint.steel);
      box(a, .025, b, [.14, .04, .14], paint.dark)
    }
  box(0, .27, 0, [.94, .15, .74], paint.steel);
  box(0, .38, 0, [.98, .1, .80], paint.rubber);
  for (const s of [-1, 1]) {
    box(0, .35, s*.425, [.97, .14, .055], '#71aba7');
    for (const a of [-.38, .38]) {
      m.tube(p(a, .35, s*.44), p(a, .35, s*.47), .043, paint.metal, 8);
      box(a, .446, s*.40, [.13, .027, .065], paint.gold)
    }
  }
}
function junctionRoutes(type,dir){
  const p=beltRules.ports(type,dir),routes=[];
  for(const i of p.ins)for(const o of p.outs)routes.push(beltRules.path(i,o));
  return {ports:p,routes};
}
function junctionMesh(m,x,z,type,dir){
  const {ports,routes}=junctionRoutes(type,dir);
  const B=(a,h,b,sz,col)=>m.box([x+a,h,z+b],sz,col);
  for(const a of [-.34,.34])for(const b of [-.34,.34]){
    B(a,.13,b,[.085,.26,.085],paint.steel);B(a,.025,b,[.15,.045,.15],paint.dark);
  }
  B(0,.27,0,[.98,.15,.98],paint.steel);
  B(0,.385,0,[.99,.09,.99],paint.rubber);
  const opened=new Set([...ports.ins,...ports.outs]);
  for(let d=0;d<4;d++){
    if(opened.has(d))continue;
    const f=DIRECTIONS[d],side=[-f[2],0,f[0]];
    m.box([x+f[0]*.462,.438,z+f[2]*.462],[.055,.10,.96],'#71aba7',[f,[0,1,0],side]);
    m.box([x+f[0]*.462,.49,z+f[2]*.462],[.065,.025,.27],paint.gold,[f,[0,1,0],side]);
  }
  const curve=type==='left'||type==='right';
  if(curve){
    const path=routes[0];
    for(let i=1;i<=12;i++){
      const p=beltRules.sample(path,(i-.5)/13),f=[p.dx,0,p.dz],side=[-p.dz,0,p.dx];
      if(Math.abs(p.x)>.43||Math.abs(p.z)>.43)continue;
      m.box([x+p.x,.433,z+p.z],[.095,.012,.60],'#516d6c',[f,[0,1,0],side]);
      for(const sign of [-1,1]){
        const xx=p.x+side[0]*.33*sign,zz=p.z+side[2]*.33*sign;
        if(Math.abs(xx)<.47&&Math.abs(zz)<.47)
          m.box([x+xx,.466,z+zz],[.095,.058,.042],'#80b6ae',[f,[0,1,0],side]);
      }
    }
  }
  for(const d of ports.ins){
    const f=DIRECTIONS[d],side=[-f[2],0,f[0]];
    m.box([x+f[0]*.455,.437,z+f[2]*.455],[.06,.022,.59],'#9db1a6',[f,[0,1,0],side]);
  }
  for(const d of ports.outs){
    const f=DIRECTIONS[d];
    arrowMark(m,x+f[0]*.30,.464,z+f[2]*.30,d,.35,paint.gold);
  }
}
function junctionMotion(m,x,z,type,dir,time){
  const {ports,routes}=junctionRoutes(type,dir),used=new Set();
  for(const route of routes)for(let i=0;i<8;i++){
    const t=((i/8+time*.85)%1);
    const p=beltRules.sample(route,t);
    if(Math.abs(p.x)>.45||Math.abs(p.z)>.45)continue;
    const key=Math.round(p.x*12)+','+Math.round(p.z*12);
    if(used.has(key))continue;used.add(key);
    const f=[p.dx,0,p.dz],side=[-p.dz,0,p.dx];
    m.box([x+p.x,.449,z+p.z],[.019,.008,.39],'#8ba29e',[f,[0,1,0],side]);
  }
  for(const d of ports.outs){
    const f=DIRECTIONS[d];arrowMark(m,x+f[0]*.30,.474,z+f[2]*.30,d,.33,'#f4cf83');
  }
}
function feeder(m) {
  const x = SOURCE[0], z = SOURCE[1], B = (a, y, b, sz, c) => m.box([x+a, y, z+b], sz, c);
  B(0, .13, 0, [.95, .26, .94], paint.dark);
  B(-.07, .53, 0, [.70, .67, .81], paint.teal);
  B(-.08, .91, 0, [.77, .12, .85], '#a1cfaf');
  for (const b of [-.4, .4]) {
    B(-.04, .49, b, [.60, .38, .04], '#3c8079');
    for (let i = 0; i<5; i++)
      B(-.25+i*.10, .49, b*1.055, [.038, .21, .026], paint.dark)
  }
  const top = [[x-.50, 1.44, z-.49], [x+.28, 1.44, z-.49], [x+.28, 1.44, z+.49], [x-.50, 1.44, z+.49]], base = top.map(p => [x-.10+(p[0]-x+.10)*.64, 1.01, z+(p[2]-z)*.69]);
  for (let i = 0; i<4; i++) {
    const j = (i+1)%4;
    m.quad(top[i], top[j], base[j], base[i], i%2 ? '#7fba9e': '#a5ceb1');
    m.beam(top[i], top[j], .049, .05, paint.cream)
  }
  m.quad(...base, '#3b655e');
  for (const b of [-.19, .13]) {
    m.tube([x-.16, 1.13, z+b], [x-.11, 1.33, z+b+.03], .112, paint.orange, 10)
  }
  B(.31, .78, 0, [.27, .43, .55], paint.steel);
  B(.46, .76, 0, [.1, .26, .38], paint.dark);
  m.beam([x+.35, .68, z], [x+.68, .58, z], .045, .45, paint.metal);
  for (const b of [-.22, .22])
    m.beam([x+.34, .75, z+b], [x+.68, .65, z+b], .075, .043, paint.gold);
}
function pressFrame(m) {
  const x = PRESS[0], z = PRESS[1], B = (a, y, b, sz, c) => m.box([x+a, y, z+b], sz, c);
  B(0, .115, 0, [1.12, .23, 1.08], paint.dark);
  B(0, .30, 0, [1.04, .20, 1.01], paint.orange);
  B(0, .405, 0, [1.02, .05, .94], paint.metal);
  B(0, .441, 0, [.68, .018, .72], '#80938e');
  for (const a of [-.39, .39]) {
    B(a, .94, -.40, [.13, 1.1, .16], paint.orange);
    B(a, 1.02, -.405, [.065, .88, .175], '#f7aa59');
    B(a, .54, -.40, [.20, .22, .26], paint.dark)
  }
  B(0, 1.58, -.12, [1.11, .28, .73], paint.orange);
  stripePanel(m, x, 1.57, z+.26, .83);
  B(0, 1.405, -.095, [.86, .065, .57], paint.dark);
  m.tube([x, 1.7, z-.12], [x, 1.92, z-.12], .19, paint.steel, 16);
  m.tube([x, 1.91, z-.12], [x, 1.95, z-.12], .205, paint.gold, 16);
  B(.61, .60, -.25, [.32, .82, .49], '#628f89');
  B(.62, .86, -.245, [.34, .09, .52], paint.cream);
  B(.615, .91, -.23, [.23, .018, .20], paint.steel);
  m.tube([x+.62, .92, z-.20], [x+.62, .955, z-.20], .045, paint.orange);
  B(-.44, 1.75, -.27, [.08, .11, .08], paint.dark);
  m.tube([x-.44, 1.78, z-.27], [x-.44, 1.91, z-.27], .055, '#ffd578', 10);
}
function staticYard(s) {
  const m = new Mesh();
  structure(m);
  feeder(m);
  pressFrame(m);
  if (s.orders.counts[0]) {
    for (const side of [-1,1]) m.beam([.45,.49,-1+side*.47],[.76,.49,-1+side*.34],.06,.08,paint.gold);
  }
  if (s.orders.counts[2]) m.box([-4.23,1.25,-1.42],[.43,.24,.31], paint.orange);
  for (const [k, d] of s.belts) {
    const [x, z] = k.split(',').map(Number);
    const type=beltRules.info(s,k).type;
    if(type!=='straight'){junctionMesh(m,x,z,type,d);continue;}
    beltMesh(m, x, z, d);
    if (s.orders.counts[1]) {
      const [dx,,dz] = DIRECTIONS[d];
      for (const k of [-.43,.43]) m.beam([x-dx*.30-dz*k,.48,z-dz*.30+dx*k],[x+dx*.30-dz*k,.48,z+dz*.30+dx*k],.035,.035,paint.gold);
    }
  }
  return m
}
const skins = ['#f27d4d', '#58b69d', '#edb74c', '#77a8c3'];
function modelCan(m, p, mat, skin) {
  const pt = (x, y, z) => add(p, transform(mat, [x, y, z])), tube = (a, b, r, c, r2 = r) => m.tube(pt(0, a, 0), pt(0, b, 0), r, c, 12, r2);
  tube(-HALF, -HALF+.026, R*.90, paint.metal, R);
  tube(-HALF+.026, HALF-.029, R, skins[skin]);
  tube(HALF-.029, HALF, R, paint.light, R*.91);
  tube(-.125, -.102, R*1.009, '#f6eacd');
  tube(.08, .106, R*1.009, '#f6eacd');
  tube(HALF, HALF+.011, R*.92, paint.metal);
  m.tube(pt(.009, HALF+.012, -.017), pt(.009, HALF+.016, -.017), .045, paint.steel, 8);
  m.tube(pt(.009, HALF+.017, -.008), pt(.009, HALF+.018, -.008), .021, paint.light, 8)
}
const canModels = skins.map((color, index) => {
  const m = new Mesh();
  modelCan(m, [0, 0, 0], ID, index);
  return new Float32Array(m.data)
});
function canMesh(m, p, mat, skin) {
  const src = canModels[skin], a = mat[0], b = mat[1], c = mat[2], out = m.data;
  for (let i = 0; i<src.length; i += 9) {
    const x = src[i], y = src[i+1], z = src[i+2], nx = src[i+3], ny = src[i+4], nz = src[i+5];
    out.push(p[0]+a[0]*x+b[0]*y+c[0]*z, p[1]+a[1]*x+b[1]*y+c[1]*z, p[2]+a[2]*x+b[2]*y+c[2]*z, a[0]*nx+b[0]*ny+c[0]*nz, a[1]*nx+b[1]*ny+c[1]*nz, a[2]*nx+b[2]*ny+c[2]*nz, src[i+6], src[i+7], src[i+8])
  }
}
function contactShadow(m, p, y, rx, rz, col) {
  const center = [p[0]+rx*.26, y+.018, p[2]-rz*.16];
  let last = [center[0]+rx, center[1], center[2]];
  for (let i = 1; i <= 14; i++) {
    let a = i*Math.PI/7, next = [center[0]+rx*Math.cos(a), center[1], center[2]+rz*Math.sin(a)];
    m.tri(center, next, last, col);
    last = next
  }
}
function ring(m, x, y, z, r, col) {
  for (let i = 0; i<20; i++) {
    const a = i*Math.PI/10, b = (i+1)*Math.PI/10;
    m.beam([x+r*Math.cos(a), y, z+r*Math.sin(a)], [x+r*Math.cos(b), y, z+r*Math.sin(b)], .015, .018, col)
  }
}
function liveYard(s, ui, time) {
  const m = new Mesh();
  for (const [k, index] of s.belts) {
    const [x,z]=k.split(',').map(Number),type=beltRules.info(s,k).type;
    if(type!=='straight'){junctionMotion(m,x,z,type,index,time);continue;}
    const dir = DIRECTIONS[index], side = [-dir[2], 0, dir[0]], mat = [dir, [0, 1, 0], side];
    for (let i = 0; i<7; i++) {
      const a = ((i/7+time*.96)%1)-.5;
      m.box([x+a*dir[0], DECK+.005, z+a*dir[2]], [.020, .009, .77], '#687f7c', mat)
    }
    arrowMark(m, x, DECK+.014, z, index, .42, '#d4cd9a')
  }
  const t = s.press?.time ?? 0;
  let stroke = 0;
  if (t>.16 && t<.73)
    stroke = t<.39 ? clamp((t-.16)/.23, 0, 1): 1;
  else if (t >= .73)
    stroke = clamp(1-(t-.73)/.27, 0, 1);
  const y = 1.11-stroke*.58;
  m.tube([1, y+.04, -1.08], [1, 1.42, -1.08], .115, paint.metal, 14);
  m.box([1, y, -1.055], [.64, .12, .57], paint.dark);
  m.box([1, y-.065, -1.055], [.67, .035, .61], paint.metal);
  if (s.press && t<.45) {
    const yScale = 1-stroke*.85;
    const mat = [[1, 0, 0], [0, yScale, 0], [0, 0, 1]];
    canMesh(m, [1, DECK+HALF*yScale, -1], mat, s.press.skin)
  }
  if (s.press && t>.46) {
    let exit = clamp((t-.58)/.46, 0, 1);
    m.box([1+exit*.86, DECK+.055-exit*.17, -1], [.40, .06, .31], paint.metal)
  }
  if (s.orders.stock) {
    const n = Math.min(8, s.orders.stock);
    for (let i = 0; i<n; i++) {
      const z = -1.12+(i%2)*.35;
      m.box([1.91, .05+Math.floor(i/2)*.064, z], [.43, .062, .31], i%3 === 0 ? '#cdd4bf': paint.metal)
    }
  }
  if (renderer.raster) {
    for (const b of s.cans) {
      const deck = deckAt(s, b.p[0], b.p[2]);
      contactShadow(m, b.p, deck?.h || 0, .19, .135, deck ? '#405758': '#9d9e89')
    }
  }
  for (const b of s.cans)
    canMesh(m, b.p, quatMat(b.q), b.skin);
  if (ui.held && ui.drop) {
    const [x,, z] = ui.drop;
    ring(m, x, (deckAt(s, x, z)?.h || 0)+.023, z, .255, paint.gold)
  }
  if (ui.mode !== 'hand') {
    for (let x = -5.5; x <= 5.5; x++)
      m.box([x, .017, 0], [.016, .007, 7], '#80a496');
    for (let z = -3.5; z <= 3.5; z++)
      m.box([0, .017, z], [11, .007, .016], '#80a496');
    if (ui.hover) {
      const [x,z]=ui.hover,key=cellKey(x,z),ok=allowedCell(x,z)&&!industryMachineAt(s,x,z),level=(s.belts.has(key)?DECK:0)+.03;
      const affordable=ui.placingMachine||s.coins>=beltRules.quote(s,key,ui.beltType);
      const c=(!ok||ui.mode==='erase'||!affordable)?'#fa794b':'#338d77';
      for (const i of [-.48, .48]) {
        m.box([x+i, level, z], [.038, .018, .97], c);
        m.box([x, level, z+i], [.97, .018, .038], c)
      }
      if(ok&&ui.mode==='build'){
        if(ui.placingMachine||ui.beltType==='straight')arrowMark(m,x,level+.012,z,ui.dir,.9,c);
        else{
          const p=beltRules.ports(ui.beltType,ui.dir);
          for(const d of p.ins){const f=DIRECTIONS[d];arrowMark(m,x+f[0]*.28,level+.02,z+f[2]*.28,(d+2)%4,.45,'#81c9ba');}
          for(const d of p.outs){const f=DIRECTIONS[d];arrowMark(m,x+f[0]*.28,level+.02,z+f[2]*.28,d,.45,c);}
        }
      }
    }
  }
  if(ui.guideCell&&ui.mode==='build'){
    const [x,z]=ui.guideCell,level=(s.belts.has(cellKey(x,z))?DECK:0)+.045;
    const c='#ffe07a', pulse=.65+.35*Math.sin(time*5);
    for(const i of [-.49,.49]){
      m.box([x+i,level,z],[.055,.025,.95],c);
      m.box([x,level,z+i],[.95,.025,.055],c);
    }
    arrowMark(m,x,level+.03,z,0,.8*pulse,c);
  }
  if (ui.hoverCan && !ui.held && ui.mode === 'hand') {
    const b = ui.hoverCan;
    ring(m, b.p[0], (deckAt(s, b.p[0], b.p[2])?.h || 0)+.02, b.p[2], .235, paint.gold)
  }
  for (const p of ui.particles) {
    const a = p.age/p.life;
    m.box(p.p, [.033*(1-a)+.01, .031, .029], p.color)
  }
  return m
}
