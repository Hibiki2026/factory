"use strict";
const DIRECTIONS = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]], DECK = .43, R = .151, HALF = .192, PRESS = [1, -1], SOURCE = [-4, -1], MAX_CANS = 60;
const WORLD_X=10,WORLD_Z=6,WORLD_W=2*WORLD_X+1,WORLD_D=2*WORLD_Z+1,MAX_MACHINES=180,MAX_SPARES=240;
const PLATE_HALF=.035;
const cellKey = (x, z) => x+','+z, cellAt = (x, z) => [Math.floor(x+.5), Math.floor(z+.5)];
const PRESS_CYCLE=1.04, BASE_PROCESS_SECONDS=3;
function modelRate(type){return typeof industryData==='undefined'||typeof industryRules==='undefined'?1:industryRules.rate(industryData,{type});}
function isPressCell(s,x,z){
  return (x===PRESS[0]&&z===PRESS[1])||(typeof industryMachineAt==='function'&&industryMachineAt(s,x,z)?.type==='press');
}
function advancePress(s,cycle,dt,x,z,onEvent){
  if(!cycle)return null;
  cycle.time+=dt;
  if(!cycle.paid&&cycle.time>=.48){
    cycle.paid=true;s.plates++;onEvent('plate',x,z);
  }
  if(cycle.time>=.92&&!cycle.emitted){
    cycle.emitted=true;
    const d=pressExitDirection(x,z);
    createLoosePlate(s,[x+d[0]*.75,DECK+.06,z+d[2]*.75],[d[0]*1.05,.12,d[2]*1.05]);
    onEvent('eject',x,z);
  }
  return cycle.time>PRESS_CYCLE?null:cycle;
}
function takePressCan(s,x,z,held,onEvent,exclude=null){
  const expanded=!!s.orders.counts[0];
  const b=s.cans.find(c=>c!==held&&(!exclude||!exclude.has(c))&&Math.abs(c.p[0]-x)<(expanded?.49:.37)&&Math.abs(c.p[2]-z)<(expanded?.48:.38)&&c.p[1]<DECK+.31&&c.p[1]>DECK-.02);
  if(!b)return null;
  s.cans.splice(s.cans.indexOf(b),1);onEvent('press',x,z);
  return {time:0,skin:b.skin,paid:false,emitted:false};
}
function emptyState() {
  return {
    belts: new Map([['-3,-1', 0], ['-2,-1', 0]]),
    beltDetails: new Map(),
    beltStock: {},
    cans: [],
    loosePlates: [],
    plates: 0,
    orders: initOrders(null, 0),
    serial: 0,
    feed: 0,
    press: null,
    coins: 0,
    slots: [null]
  }
}
function quatMat(q) {
  const [x, y, z, w] = q;
  return [[1-2*y*y-2*z*z, 2*(x*y+w*z), 2*(x*z-w*y)], [2*(x*y-w*z), 1-2*x*x-2*z*z, 2*(y*z+w*x)], [2*(x*z+w*y), 2*(y*z-w*x), 1-2*x*x-2*y*y]]
}
function turn(q, w, dt) {
  const v = q.slice(0, 3), n = add(v, mul(add(mul(w, q[3]), cross(w, v)), dt*.5)), s = q[3]-dot(w, v)*dt*.5, f = 1/(Math.hypot(...n, s) || 1);
  return [...mul(n, f), s*f]
}
function createCan(s, p, lean = .23) {
  const a = Math.random()*6.28, rot = unit([Math.cos(a), 0, Math.sin(a)]);
  const can = {
    id: ++s.serial,
    p: p.slice(),
    v: [0, 0, 0],
    w: [0, 0, 0],
    q: [...mul(rot, Math.sin(lean/2)), Math.cos(lean/2)],
    skin: (s.serial-1)%4
  };
  s.cans.push(can);
  return can
}
function pressExitDirection(x,z){const v=typeof industryMachineAt==='function'?industryMachineAt(null,x,z):null;return outputDirection(x,z,v?.dir??0);}
function outputDirection(x,z,dir=0){const d=DIRECTIONS[dir]||DIRECTIONS[0];return Math.abs(x+d[0])<=WORLD_X&&Math.abs(z+d[2])<=WORLD_Z?d:DIRECTIONS[(dir+2)%4];}
function createLoosePlate(s,p,v=[0,0,0],n=1,kind='plate'){
  const b={kind,id:++s.serial,p:p.slice(),v:v.slice(),w:[0,0,0],q:[0,0,0,1],skin:0,n};
  s.loosePlates.push(b);return b;
}
function loosePlateCount(s){return s.loosePlates.reduce((a,b)=>a+(b.kind==='plate'?b.n:0),0);}
function collectLoosePlate(s,b){
  const i=s.loosePlates.indexOf(b);if(i<0)return 0;
  if(b.kind!=='plate')return 0;
  s.loosePlates.splice(i,1);s.orders.stock+=b.n;return b.n;
}
function stepLoosePlates(s,dt,held,onEvent){
  const settled=new Map();
  for(const b of s.loosePlates){
    if(b===held)continue;
    b.v[1]-=9.81*dt;
    b.p=add(b.p,mul(b.v,dt));
    const [x,z]=cellAt(b.p[0],b.p[2]),key=cellKey(x,z),deck=deckAt(s,b.p[0],b.p[2]);
    const onDeck=deck&&b.p[1]>=DECK-.018;
    const floor=onDeck?DECK:0;
    if(b.p[1]<=floor+PLATE_HALF){
      const hit=Math.abs(b.v[1]);b.p[1]=floor+PLATE_HALF;b.v[1]=hit>.7?hit*.13:0;
      if(onDeck&&s.belts.has(key)){
        let d=deck.dir;
        if(deck.special){
          const dir=s.belts.get(key),type=beltRules.info(s,key).type,r=b.beltRoute;
          if(!r||r.key!==key||r.type!==type||r.dir!==dir){
            b.beltRoute=beltRules.enter(s,key,dir,b.p[0]-x,b.p[2]-z,b.v[0],b.v[2]);onEvent('movePlate');
          }
          const a=beltRules.steer(b.beltRoute,b.p[0]-x,b.p[2]-z);d=[a[0],0,a[1]];
        }else delete b.beltRoute;
        const a=1-Math.exp(-dt*14);
        b.v[0]+=(d[0]*1.02-b.v[0])*a;b.v[2]+=(d[2]*1.02-b.v[2])*a;
        if(!deck.special){
          const side=[-d[2],0,d[0]],off=(b.p[0]-x)*side[0]+(b.p[2]-z)*side[2];
          b.v[0]-=off*side[0]*dt*4;b.v[2]-=off*side[2]*dt*4;
        }
      }else{
        delete b.beltRoute;
        const drag=Math.exp(-dt*5.5);b.v[0]*=drag;b.v[2]*=drag;
      }
    }
    for(const k of [0,2]){
      const limit=(k===0?WORLD_X:WORLD_Z)+.30;
      if(Math.abs(b.p[k])>limit){b.p[k]=clamp(b.p[k],-limit,limit);b.v[k]*=-.15;}
    }
    // Resting plates form count-preserving stacks. A moving plate or a held stack is never merged.
    if((b.p[1]<PLATE_HALF+.012||onDeck&&!s.belts.has(key)&&Math.abs(b.p[1]-DECK-PLATE_HALF)<.015)&&Math.hypot(...b.v)<.06){
      const cell=b.kind+':'+cellKey(...cellAt(b.p[0],b.p[2])),other=settled.get(cell);
      if(other){other.n+=b.n;b.n=0;onEvent('movePlate');}
      else settled.set(cell,b);
    }
  }
  if(s.loosePlates.some(b=>!b.n))s.loosePlates=s.loosePlates.filter(b=>b.n>0);
}
function deckAt(s, x, z) {
  const [cx, cz] = cellAt(x, z), d = s.belts.get(cellKey(cx, cz));
  if (d !== undefined) {
    const type=beltRules.info(s,cellKey(cx,cz)).type;
    if(type!=='straight')return {h:DECK,dir:[0,0,0],cx,cz,special:true};
    const dir = DIRECTIONS[d], lateral = (x-cx)*dir[2]-(z-cz)*dir[0];
    if (Math.abs(lateral)<.445)
      return {h: DECK, dir, cx, cz}
  }
  const station=typeof industryMachineAt==='function'?industryMachineAt(s,cx,cz):null;
  if ((isPressCell(s,cx,cz)||station&&industryRules.machines[station.type]?.recipes) && Math.abs(z-cz)<.49)
    return {h: DECK, dir: [0, 0, 0], cx, cz};
  return null
}
function allowedCell(x, z) {
  return Number.isInteger(x) && Number.isInteger(z) && Math.abs(x) <= WORLD_X && Math.abs(z) <= WORLD_Z && !(x === SOURCE[0] && z === SOURCE[1]) && !(x === PRESS[0] && z === PRESS[1])
}
const invI = 44;
function impulse(body, r, j) {
  body.v = add(body.v, j);
  body.w = add(body.w, mul(cross(r, j), invI))
}
function resolveSurface(b, r, n, surface, depth, dt) {
  const relative = sub(add(b.v, cross(b.w, r)), surface), vn = dot(relative, n), bias = Math.min(.8, Math.max(0, depth-.003)*.16/dt), denom = 1+invI*dot(cross(r, n), cross(r, n));
  let j = Math.max(0, (-(vn<-.9 ? 1.25: 1)*vn+bias)/denom);
  if (j <= 0)
    return;
  impulse(b, r, mul(n, j));
  const rel = sub(add(b.v, cross(b.w, r)), surface), tan = sub(rel, mul(n, dot(rel, n))), len = Math.hypot(...tan);
  if (len>.0001) {
    const t = mul(tan, 1/len), rt = cross(r, t), fr = Math.min(j*.84, len/(1+invI*dot(rt, rt)));
    impulse(b, r, mul(t, -fr))
  }
}
function endpoints(b) {
  const axis = quatMat(b.q)[1], ext = mul(axis, HALF*.63);
  return [sub(b.p, ext), add(b.p, ext)]
}
function closestPair(a, b, c, d) {
  const u = sub(b, a), v = sub(d, c), w = sub(a, c), A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), E = dot(v, w);
  let s = clamp((B*E-C*D)/(A*C-B*B || 1e-8), 0, 1), t = clamp((B*s+E)/C, 0, 1);
  s = clamp((B*t-D)/A, 0, 1);
  return [add(a, mul(u, s)), add(c, mul(v, t))]
}
function collideCans(a, b) {
  if (Math.abs(a.p[0]-b.p[0])>.6 || Math.abs(a.p[2]-b.p[2])>.6 || Math.abs(a.p[1]-b.p[1])>.6)
    return;
  const [u, v] = closestPair(...endpoints(a), ...endpoints(b)), delta = sub(v, u), len = Math.hypot(...delta), depth = R*1.94-len;
  if (depth <= 0)
    return;
  const n = len>.0001 ? mul(delta, 1/len): [1, 0, 0], at = mul(add(u, v), .5), ra = sub(at, a.p), rb = sub(at, b.p), rel = sub(add(b.v, cross(b.w, rb)), add(a.v, cross(a.w, ra))), vn = dot(rel, n);
  if (vn<0) {
    const k = 2+invI*(dot(cross(ra, n), cross(ra, n))+dot(cross(rb, n), cross(rb, n))), j = mul(n, -1.19*vn/k);
    impulse(a, ra, mul(j, -1));
    impulse(b, rb, j)
  }
  const fix = mul(n, Math.max(0, depth-.002)*.34);
  a.p = sub(a.p, fix);
  b.p = add(b.p, fix)
}
const rimAngles = Array.from( {length: 8}, (_, i) => [Math.cos(i*Math.PI/4)*R, Math.sin(i*Math.PI/4)*R]);
function routeSpecialBelt(s,b){
  const [x,z]=cellAt(b.p[0],b.p[2]),key=cellKey(x,z),dir=s.belts.get(key);
  const type=beltRules.info(s,key).type;
  if(dir===undefined||type==='straight'||b.p[1]<DECK+.065||b.p[1]>DECK+.38){
    delete b.beltRoute;return null;
  }
  const old=b.beltRoute;
  if(!old||old.key!==key||old.dir!==dir||old.type!==type){
    b.beltRoute=beltRules.enter(s,key,dir,b.p[0]-x,b.p[2]-z,b.v[0],b.v[2]);
    dirty=true;
  }
  const [dx,dz]=beltRules.steer(b.beltRoute,b.p[0]-x,b.p[2]-z);
  return [dx,0,dz];
}
function physicalCan(s, b, dt) {
  b.v[1] -= 9.81*dt;
  b.p = add(b.p, mul(b.v, dt));
  b.q = turn(b.q, b.w, dt);
  const special=routeSpecialBelt(s,b);
  const m = quatMat(b.q), hits = [];
  let maxDepth = 0, belt = null;
  for (const h of [-HALF, HALF])
    for (const [x, z] of rimAngles) {
      const r = transform(m, [x, h, z]), wp = add(b.p, r), deck = deckAt(s, wp[0], wp[2]);
      const onDeck = deck && b.p[1]>DECK-.015;
      const floor = onDeck ? DECK: 0, depth = floor-wp[1];
      if (depth<-.002)
        continue;
      if (onDeck && deck.dir.some(Boolean))
        belt = deck;
      hits.push( {r, depth, speed: onDeck ? mul(deck.special&&special?special:deck.dir, 1.02): [0, 0, 0]});
      maxDepth = Math.max(depth, maxDepth)
    }
  hits.sort((a, b) => b.depth-a.depth);
  if (hits.length) {
    const h = hits[0];
    resolveSurface(b, h.r, [0, 1, 0], h.speed, h.depth, dt);
    let second = hits.find(v => Math.hypot(...sub(h.r, v.r))>.13);
    if (second)
      resolveSurface(b, second.r, [0, 1, 0], second.speed, second.depth, dt);
    b.p[1] += Math.max(0, maxDepth-.002)*.39;
    let drag = Math.exp(-dt*(belt||special ? .8: 2.65));
    b.w = mul(b.w, drag);
    if (!belt&&!special) {
      b.v[0] *= Math.exp(-dt*1.6);
      b.v[2] *= Math.exp(-dt*1.6)
    }
  }
  if (belt&&!special) {
    const d = belt.dir, side = [-d[2], 0, d[0]], offset = dot(sub(b.p, [belt.cx, 0, belt.cz]), side), neighbor = deckAt(s, b.p[0]+side[0]*Math.sign(offset)*.29, b.p[2]+side[2]*Math.sign(offset)*.29);
    if (s.orders.counts[1] && Math.abs(offset) > .22) {
      const sideSpeed = dot(b.v,side);
      b.v = sub(b.v, mul(side, (offset * 4.4 + sideSpeed * 2) * dt));
    }
    if (Math.abs(offset)>.30 && Math.abs(offset)<.45 && !(neighbor && (neighbor.cx !== belt.cx || neighbor.cz !== belt.cz))) {
      const outward = dot(b.v, side)*Math.sign(offset);
      if (outward>0)
        b.v = sub(b.v, mul(side, outward*Math.sign(offset)*.58));
      b.v = sub(b.v, mul(side, Math.sign(offset)*Math.min(.065, (Math.abs(offset)-.3)*.5)))
    }
  }
  if(special&&hits.length){
    const a=1-Math.exp(-dt*16);
    b.v[0]+=(special[0]*1.02-b.v[0])*a;
    b.v[2]+=(special[2]*1.02-b.v[2])*a;
    b.w[1]*=Math.exp(-dt*3);
  }
  // Vertical frame faces keep fallen cans from passing through a raised belt.
  if (b.p[1]<DECK-.025) {
    const [cx, cz] = cellAt(b.p[0], b.p[2]);
    for (let x = cx-1; x <= cx+1; x++)
      for (let z = cz-1; z <= cz+1; z++) {
        const dir = s.belts.get(cellKey(x, z)), isPress = isPressCell(s,x,z), isFeed = x === SOURCE[0] && z === SOURCE[1];
        if (dir === undefined && !isPress && !isFeed)
          continue;
        const junction=dir!==undefined&&beltRules.info(s,cellKey(x,z)).type!=='straight';
        const extX = junction?.49:dir === undefined ? .45: dir%2 ? .42: .49, extZ = junction?.49:dir === undefined ? .45: dir%2 ? .49: .42, dx = b.p[0]-x, dz = b.p[2]-z, px = extX+R-Math.abs(dx), pz = extZ+R-Math.abs(dz);
        if (px <= 0 || pz <= 0)
          continue;
        const n = px<pz ? [Math.sign(dx) || 1, 0, 0]: [0, 0, Math.sign(dz) || 1];
        b.p = add(b.p, mul(n, Math.min(px, pz)));
        let vn = dot(b.v, n);
        if (vn<0)
          b.v = sub(b.v, mul(n, 1.22*vn))
      }
  }
  for (const k of [0, 2]) {
    const limit = (k===0?WORLD_X:WORLD_Z)+.38;
    if (Math.abs(b.p[k])>limit) {
      b.p[k] = clamp(b.p[k], -limit, limit);
      b.v[k] *= -.28
    }
  }
}
function stepFactory(s, dt, held, onEvent) {
  s.press=advancePress(s,s.press,dt*PRESS_CYCLE/BASE_PROCESS_SECONDS*modelRate('press'),PRESS[0],PRESS[1],onEvent);
  const free = s.cans.filter(b => b !== held);
  for (const b of free)
    physicalCan(s, b, dt);
  for (let i = 0; i<free.length; i++)
    for (let j = i+1; j<free.length; j++)
      collideCans(free[i], free[j]);
  if(!s.press)s.press=takePressCan(s,PRESS[0],PRESS[1],held,onEvent);
  stepLoosePlates(s,dt,held,onEvent);
  s.feed += dt;
  if (s.feed >= BASE_PROCESS_SECONDS/modelRate('feeder')*(s.orders.counts[2]?1.45/2.5:1) && s.cans.length<MAX_CANS && !s.cans.some(b => Math.hypot(b.p[0]+3.31, b.p[2]+1)<.51)) {
    s.feed = 0;
    const b = createCan(s, [-3.33, .96, -1+(Math.random()-.5)*.13], .4+Math.random()*.85);
    b.v = [.36, -.18, (Math.random()-.5)*.08];
    b.w = [.35, 0, -.7];
    onEvent('feed')
  }
}
