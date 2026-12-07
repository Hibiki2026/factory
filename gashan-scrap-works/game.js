"use strict";
const $ = s => document.querySelector(s), cv = $('#world'), storageKey = 'gashan.recycle.yard.v1';
const paths = {
  coin: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12 M12 9v6',
  ingot: 'M3 15l4-8h10l4 8-3 3H5z M3 15h18 M8 8l-1 7',
  sound: 'M3 9h4l5-4v14l-5-4H3z M15 8q4 4 0 8 M18 5q7 7 0 14',
  mute: 'M3 9h4l5-4v14l-5-4H3z M16 9l5 6m0-6l-5 6',
  help: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20 M9 9a3 3 0 1 1 5 2c-2 1-2 2-2 3 M12 17h.01',
  clipboard: 'M8 5H5v16h14V5h-3 M8 3h8v5H8z M8 12h8m-8 4h6',
  hand: 'M6 13V8a1.5 1.5 0 0 1 3 0v4-7a1.5 1.5 0 0 1 3 0v7-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7l1-2c1-2 4-1 3 1l-3 6q-1 3-5 3h-2q-3 0-5-3l-4-5q-1-3 1-3z',
  belt: 'M5 10h14a4.5 4.5 0 0 1 0 9H5a4.5 4.5 0 0 1 0-9z M5 14.5h.01m5 0h.01m5 0h.01m4 0h.01 M8 5h7v5H8z M5 20v2m14-2v2',
  remove: 'M4 7h16 M9 7V4h6v3 M6 7l1 14h10l1-14 M10 10v8m4-8v8',
  rotate: 'M5 11a7 7 0 1 1 1 6 M5 5v6h6',
  home: 'M3 12l9-8 9 8 M6 10v10h12V10 M10 20v-6h4v6',
  settings: 'M10 1h4l.7 2.6 2.2 1.3 2.6-.7 2 3.5-1.9 1.9v2.6l1.9 1.9-2 3.5-2.6-.7-2.2 1.3L14 23h-4l-.7-2.6-2.2-1.3-2.6.7-2-3.5 1.9-1.9v-2.6L2.5 9.6l2-3.5 2.6.7 2.2-1.3L10 3z M12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'
};
function icon(k) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
}
for (const i of document.querySelectorAll('[data-icon]'))
  i.innerHTML = icon(i.dataset.icon);
let renderer;
try {
  renderer = new Renderer(cv)
}catch (err) {
  $('#error').hidden = false;
  $('#error').textContent = '工場の描画を開始できなかった。ページを再読み込みしてね。';
  throw err
}
const ui = {
  mode: 'hand',
  dir: 0,
  beltType: 'straight',
  erasePolicy: 'refund',
  placingMachine: false,
  hover: null,
  hoverCan: null,
  held: null,
  drop: null,
  particles: [],
  selected: 0,
  selectedMaterial: null
};
const prices = [15, 35, 65, 100, 150], coinReward = 5;
const state = emptyState(), keys = new Set(), stickInput = [0, 0];
let gesture = null, stickId = null, soundOn = true, osc = null, dirty = false, lastSave = 0, paused = false, toastTimer = 0, frame = 0, simTime = 0, prev = 0, acc = 0, saveOK = true;
const worldTouches=new Map();
let pinch=null;
let resetEpoch='',resetting=false;
function finiteVec(v, len, lim = 60) {
  return Array.isArray(v) && v.length === len && v.every(n => Number.isFinite(n) && Math.abs(n) <= lim)
}
function restore() {
  try {
    const d = JSON.parse(localStorage.getItem(storageKey));
    if (!d || d.v !== 1 || !Array.isArray(d.belts))
      return false;
    resetEpoch=typeof d.resetEpoch==='string'?d.resetEpoch:'';
    state.belts.clear();
    state.beltDetails.clear();
    state.beltStock=beltRules.restoreStock(d.beltStock);
    for (const row of d.belts) {
      if (!Array.isArray(row))
        continue;
      const [x, z, dir, type, paid, next] = row;
      if (allowedCell(x, z) && Number.isInteger(dir) && dir >= 0 && dir<4) {
        const k=cellKey(x,z);
        state.belts.set(k,dir);
        state.beltDetails.set(k,beltRules.normalize({type,paid,next}));
      }
    }
    state.plates = Number.isSafeInteger(d.plates) && d.plates >= 0 ? d.plates: 0;
    state.orders = initOrders(d.orders, state.plates);
    restoreIndustry(d.industry);
    soundOn = d.sound !== false;
    state.coins = Number.isSafeInteger(d.coins) && d.coins >= 0 ? d.coins: state.plates*coinReward;
    if (Array.isArray(d.slots) && d.slots.length) {
      state.slots = d.slots.slice(0, 6).map(item => item && Number.isInteger(item.skin) && item.skin >= 0 && item.skin<skins.length ? {skin: item.skin, q: finiteVec(item.q, 4, 1.01) ? item.q: [0, 0, 0, 1]}: null);
      ui.selected = clamp(Math.trunc(d.selected) || 0, 0, state.slots.length-1)
    }
    if (finiteVec(d.view, 3)) {
      camera.x = clamp(d.view[0], -WORLD_X-.5, WORLD_X+.5);
      camera.z = clamp(d.view[2], -WORLD_Z-.5, WORLD_Z+.5)
    }
    for (const v of (Array.isArray(d.cans) ? d.cans: []).slice(0, MAX_CANS+prices.length+12)) {
      if (!finiteVec(v.p, 3) || !finiteVec(v.q, 4, 1.01) || !finiteVec(v.v, 3) || !finiteVec(v.w, 3))
        continue;
      const b = createCan(state, v.p);
      b.q = v.q;
      b.v = v.v;
      b.w = v.w;
      b.skin = Number.isInteger(v.skin) ? clamp(v.skin, 0, 3): 0;
      const key=cellKey(...cellAt(b.p[0],b.p[2])),d=state.belts.get(key),type=beltRules.info(state,key).type,r=v.route;
      if(r && d!==undefined && type!=='straight' && r.key===key && r.dir===d && r.type===type) {
        const ports=beltRules.ports(type,d);
        if(ports.ins.includes(r.entry)&&ports.outs.includes(r.exit)&&Number.isFinite(r.t))
          b.beltRoute={key,dir:d,type,entry:r.entry,exit:r.exit,t:clamp(r.t,0,1)};
      }
    }
    for(const v of (Array.isArray(d.loosePlates)?d.loosePlates:[])){
      if(!finiteVec(v.p,3)||!finiteVec(v.v,3)||!Number.isSafeInteger(v.n)||v.n<1)continue;
      const b=createLoosePlate(state,[clamp(v.p[0],-WORLD_X-.3,WORLD_X+.3),clamp(v.p[1],PLATE_HALF,10),clamp(v.p[2],-WORLD_Z-.3,WORLD_Z+.3)],v.v,v.n,Object.hasOwn(industryRules.items,v.kind)?v.kind:'plate');
      const r=v.route,key=cellKey(...cellAt(b.p[0],b.p[2])),dir=state.belts.get(key),type=beltRules.info(state,key).type;
      if(r&&dir!==undefined&&r.key===key&&r.dir===dir&&r.type===type&&Number.isFinite(r.t)){
        const ports=beltRules.ports(type,dir);if(ports.ins.includes(r.entry)&&ports.outs.includes(r.exit))b.beltRoute={key,dir,type,entry:r.entry,exit:r.exit,t:clamp(r.t,0,1)};
      }
    }
    if (d.press && Number.isFinite(d.press.time) && d.press.time<1.04 && d.press.time >= 0)
      state.press = {time: d.press.time, skin: clamp(Math.trunc(d.press.skin) || 0, 0, 3), paid: !!d.press.paid, emitted:d.press.emitted===undefined?!!d.press.paid:!!d.press.emitted};
    return true
  }catch {
    return false
  }
}
function snapshot(s,industry,view,selected,sound,epoch){
  return {
    v:1, resetEpoch:epoch,
    belts:[...s.belts].map(([k,d])=>{
      const a=beltRules.info(s,k);
      return [...k.split(',').map(Number),d,a.type,a.paid,a.next];
    }),
    cans:s.cans.map(({p,q,v,w,skin,beltRoute})=>({p,q,v,w,skin,route:beltRoute})),
    loosePlates:s.loosePlates.map(b=>({kind:b.kind,p:b.p,v:b.v,n:b.n,route:b.beltRoute})),
    beltStock:s.beltStock,press:s.press,plates:s.plates,orders:s.orders,
    industry,view,coins:s.coins,slots:s.slots,selected,sound
  };
}
function pauseForReload(){
  resetting=true;paused=true;dirty=false;keys.clear();resetStick();cancelGesture();
}
function save(){
  if(resetting)return false;
  try{
    const stored=localStorage.getItem(storageKey);
    if(stored){
      let epoch='';
      try{const d=JSON.parse(stored);epoch=typeof d?.resetEpoch==='string'?d.resetEpoch:'';}catch{}
      if(epoch!==resetEpoch){pauseForReload();window.location.reload();return false;}
    }
    localStorage.setItem(storageKey,JSON.stringify(snapshot(state,industrySnapshot(),[camera.x,0,camera.z],ui.selected,soundOn,resetEpoch)));
    dirty=false;lastSave=performance.now();return true;
  }catch{
    if(saveOK){notice('このブラウザでは自動保存できないよ');saveOK=false;}
    return false;
  }
}
function seedStarterCans(s){
  createCan(s,[-1.73,.26,.69],1.51);
  createCan(s,[-1.20,.34,.96],.18);
  createCan(s,[-.78,.3,.60],1.30);
  createCan(s,[-2.95,.75,-1],.2);
}
if(!restore())seedStarterCans(state);
function notice(t) {
  const el = $('#notice');
  el.textContent = t;
  el.style.opacity = 1;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.style.opacity = 0, 1800)
}
function audioReady() {
  if (!soundOn || osc)
    return;
  try {
    const A = window.AudioContext || window.webkitAudioContext;
    if (A)
      osc = new A()
  }catch {
  }
}
function ping(hz, duration, volume = .028, type = 'triangle', end = hz*.58) {
  if (!soundOn || !osc || osc.state !== 'running')
    return;
  const a = osc.createOscillator(), g = osc.createGain(), t = osc.currentTime;
  a.type = type;
  a.frequency.setValueAtTime(hz, t);
  a.frequency.exponentialRampToValueAtTime(end, t+duration);
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(.0001, t+duration);
  a.connect(g);
  g.connect(osc.destination);
  a.start(t);
  a.stop(t+duration+.01)
}
document.addEventListener('pointerdown', () => {
  audioReady();
  if (osc?.state === 'suspended')
    osc.resume().catch (() => {
    })
}, {passive: true});
let gainSequence=0,lastGainSound=-1000;
function gainFx(label,x=null,z=null,kind='product'){
  const layer=$('#gainLayer');if(!layer)return;
  while(layer.children.length>=14)layer.children[0].remove();
  const el=document.createElement('span');el.className='gain-pop '+kind;el.textContent=label;
  if(Number.isFinite(x)&&Number.isFinite(z)){
    const p=camera.screen([x,.95,z]);
    if(p[0]<0||p[0]>cv.clientWidth||p[1]<0||p[1]>cv.clientHeight)return;
    el.style.left=p[0]+'px';el.style.top=p[1]+'px';
  }else{el.style.left='78%';el.style.top='20%';}
  el.style.setProperty('--gain-offset',((gainSequence++%3)-1)*15+'px');
  layer.append(el);setTimeout(()=>el.remove(),1150);
}
function gainSound(){
  const t=performance.now();if(t-lastGainSound<160)return;lastGainSound=t;
  ping(620,.095,.018,'sine',860);ping(920,.16,.013,'triangle',1220);
}
function updateScore() {
  const book = state.orders;
  const total = book.counts.reduce((a,b) => a+b, 0);
  $('#count').textContent = state.plates;
  $('#goal').textContent = book.job ? recipes[book.job.product].name + ' · ' + stageNames[book.job.stage] : '注文を選んで部品をつくる';
  $('#progress').textContent = '納品 ' + total + ' 件';
  $('#openBench').textContent = book.job ? '手加工を続ける' : '手加工台';
  $('#stockCount').textContent = book.stock + ' 枚';
  $('#shippedCount').textContent = total + ' 件';
  updateHint();
}
function factoryEvent(kind,x=PRESS[0],z=PRESS[1]) {
  dirty = true;
  if (kind === 'plate') {
    // Plates become inventory only when physically picked up.
    state.coins += coinReward;
    gainFx('+'+coinReward+' C',x,z,'coin');
    updateScore();
    refreshWallet();
    ping(135, .22, .085, 'triangle', 42);
    ping(510, .13, .024, 'square', 170);
    for (let i = 0; i<10; i++)
      ui.particles.push( {
        p: [x, .59, z],
        v: [(Math.random()-.5)*2, .65+Math.random()*1.1, (Math.random()-.5)*2],
        age: 0,
        life: .28+Math.random()*.15,
        color: i%2 ? paint.gold: paint.light
      })
  } else if(kind==='eject'){gainFx('アルミ板 +1',x,z);refreshWallet();}
  else if (kind === 'press')
    ping(215, .10, .014);
  else if (kind === 'feed')
    ping(200, .065, .009)
}
function updateHint() {
  const hasItem = state.slots.some(Boolean);
  if(ui.mode==='hand'&&ui.selectedMaterial){$('#hint').textContent=industryRules.items[ui.selectedMaterial].name+'：床・ベルト・機械をタップして1個置く';return;}
  $('#hint').textContent = ui.mode === 'build' ? beltRules.types[ui.beltType].name+' '+beltRules.types[ui.beltType].cost+' C · 床をタップ': ui.mode === 'erase' ? (ui.erasePolicy==='recover'?'回収：設備を持ち物に戻す':'撤去：購入額を返金する'): hasItem ? '床かプレス台をタップして落とす': '板の在庫 '+state.orders.stock+' 枚'
}
function refreshWallet() {
  const price = prices[state.slots.length-1], btn = $('#expand');
  $('#coins').textContent = state.coins;
  const held=$('#heldCount');
  if(held)held.textContent='缶 '+state.slots.filter(Boolean).length+'/'+state.slots.length;
  if(typeof refreshInventoryBar==='function')refreshInventoryBar();
  const n=beltRules.stockCount(state,ui.beltType);
  $('#beltPrice').textContent=n?'所持 '+n+' ・設置無料':beltRules.types[ui.beltType].cost+' C';
  btn.hidden = price === undefined;
  if (price !== undefined) {
    $('#cost').textContent = price;
    btn.classList.toggle('affordable', state.coins >= price);
    btn.title = '空き缶の収納上限を'+(state.slots.length+1)+'個に増やす（'+price+' C）';
    btn.setAttribute('aria-label', btn.title)
  }
}
function refreshSlots(){
  if(!state.slots[ui.selected]){
    const index=state.slots.findIndex(Boolean);
    if(index>=0)ui.selected=index;
  }
  refreshWallet();updateHint();
}
function chooseSlot(index) {
  if (index<0 || index >= state.slots.length)
    return;
  mode('hand');
  ui.selectedMaterial=null;
  ui.selected = index;
  refreshSlots();
  dirty = true
}
function collect(can) {
  if(can.kind&&Object.hasOwn(industryRules.items,can.kind)){
    if(!state.loosePlates.includes(can))return;
    const R=industryRules,m=industrySnapshot(),w={plate:state.orders.stock,coins:state.coins};
    const n=Math.min(can.n,R.capacity(m,can.kind)-R.qty(m,w,can.kind));
    if(n<=0){notice('倉庫が満杯');return;}
    R.add(m,w,can.kind,n);state.orders.stock=w.plate;can.n-=n;
    if(!can.n)state.loosePlates.splice(state.loosePlates.indexOf(can),1);
    updateScore();refreshWallet();if(typeof changeStockButton==='function')changeStockButton();gainFx(R.items[can.kind].name+' ×'+n,can.p[0],can.p[2]);notice(R.items[can.kind].name+' ×'+n+' を回収！');ping(780,.085,.024,'sine',1020);save();return;
  }
  let index = state.slots[ui.selected] ? state.slots.indexOf(null): ui.selected;
  if (index<0) {
    notice('空き缶がいっぱい。床をタップして1個置こう');
    return
  }
  const at = state.cans.indexOf(can);
  if (at<0)
    return;
  state.slots[index] = {skin: can.skin, q: can.q.slice()};
  state.cans.splice(at, 1);
  ui.selected = index;
  ui.hoverCan = null;
  refreshSlots();
  ping(780, .085, .024, 'sine', 1020);
  save()
}
function placeStored(x, y) {
  if(ui.selectedMaterial){
    const id=ui.selectedMaterial,R=industryRules,m=industrySnapshot(),w={plate:state.orders.stock,coins:state.coins};
    if(R.qty(m,w,id)<1){ui.selectedMaterial=null;refreshWallet();updateHint();return;}
    const raised=camera.plane(x,y,DECK),p=deckAt(state,raised[0],raised[2])?raised:camera.plane(x,y,0);
    if(Math.abs(p[0])>WORLD_X+.3||Math.abs(p[2])>WORLD_Z+.3||cellAt(p[0],p[2]).join(',')===SOURCE.join(','))return;
    R.add(m,w,id,-1);state.orders.stock=w.plate;createLoosePlate(state,[p[0],p[1]+.6,p[2]],[0,0,0],1,id);
    if(!R.qty(m,w,id))ui.selectedMaterial=null;updateScore();refreshWallet();updateHint();if(typeof changeStockButton==='function')changeStockButton();save();return;
  }
  if(!state.slots[ui.selected])ui.selected=Math.max(0,state.slots.findIndex(Boolean));
  const item = state.slots[ui.selected];
  if (!item)
    return;
  const raised = camera.plane(x, y, DECK);
  const deck = deckAt(state, raised[0], raised[2]);
  const p = deck ? raised: camera.plane(x, y, 0);
  if (Math.abs(p[0])>WORLD_X+.39 || Math.abs(p[2])>WORLD_Z+.37 || cellAt(p[0], p[2]).join(',') === SOURCE.join(',')) {
    notice('工場の床かベルト、プレス台を選んでね');
    return
  }
  const b = createCan(state, [p[0], p[1]+.79, p[2]]);
  b.skin = item.skin;
  b.q = item.q.slice();
  state.slots[ui.selected] = null;
  refreshSlots();
  ping(300, .09, .018);
  save()
}
$('#expand').onclick = () => {
  const cost = prices[state.slots.length-1];
  if (cost === undefined)
    return;
  if (state.coins<cost) {
    notice('あと'+(cost-state.coins)+'コイン（アルミ板1枚で5コイン）');
    return
  }
  state.coins -= cost;
  state.slots.push(null);
  chooseSlot(state.slots.length-1);
  ping(870, .18, .03, 'sine', 1250);
  notice('空き缶を'+state.slots.length+'個まで持てるようになった！');
  save()
};
function setSound() {
  const b = $('#sound');
  b.innerHTML = icon(soundOn ? 'sound': 'mute');
  b.setAttribute('aria-pressed', String(soundOn));
  b.title = soundOn ? '効果音をオフ': '効果音をオン'
}
$('#sound').onclick = () => {
  soundOn = !soundOn;
  if (soundOn) {
    audioReady();
    osc?.resume().catch (() => {
    });
    ping(580, .11)
  }
  setSound();
  save()
};
function releaseHold(withVelocity = true) {
  if (!ui.held)
    return;
  const b = ui.held;
  delete b.beltRoute;
  const v = gesture?.velocity || [0, 0, 0];
  if (ui.drop)
    b.p[0] = ui.drop[0], b.p[2] = ui.drop[2];
  b.v = withVelocity ? mul(v, .50): [0, 0, 0];
  b.v[1] = -.12;
  b.w = withVelocity ? [b.v[2]*.6, 0, -b.v[0]*.6]: [0, 0, 0];
  ui.held = null;
  ui.drop = null;
  dirty = true
}
function releaseWorldCapture(id){
  if(cv.hasPointerCapture?.(id))cv.releasePointerCapture(id);
}
function cancelGesture() {
  releaseHold(false);
  const ids=new Set(worldTouches.keys());
  if(gesture)ids.add(gesture.id);
  gesture=null;pinch=null;worldTouches.clear();
  for(const id of ids)releaseWorldCapture(id);
  ui.hover=null;ui.hoverCan=null;
  cv.style.cursor=ui.mode==='hand'?'grab':'crosshair';
}
function touchPair(){
  const pair=[...worldTouches.values()].slice(0,2);
  if(pair.length<2)return null;
  const [a,b]=pair;
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.max(8,Math.hypot(a.x-b.x,a.y-b.y))};
}
function beginPinch(){
  // A second finger changes the intent to camera control, not a drop or tap.
  if(ui.held){
    const b=ui.held,start=gesture?.heldStart;
    if(start){
      b.p=start.p.slice();b.v=start.v.slice();b.w=start.w.slice();
      if(start.route)b.beltRoute={...start.route};else delete b.beltRoute;
    }
    ui.held=null;ui.drop=null;dirty=true;
  }
  gesture=null;ui.hover=null;ui.hoverCan=null;
  pinch=touchPair();
  cv.style.cursor='grabbing';
}
function movePinch(){
  const next=touchPair();
  if(!next||!pinch)return;
  const anchor=camera.plane(pinch.x,pinch.y,0);
  camera.zoom=clamp(camera.zoom*next.distance/pinch.distance,.35,2.3);
  resize();
  const under=camera.plane(next.x,next.y,0);
  camera.x=clamp(camera.x+anchor[0]-under[0],-WORLD_X-.5,WORLD_X+.5);
  camera.z=clamp(camera.z+anchor[2]-under[2],-WORLD_Z-.5,WORLD_Z+.5);
  pinch=next;dirty=true;
}
function finishPinchPointer(e){
  worldTouches.delete(e.pointerId);
  releaseWorldCapture(e.pointerId);
  if(worldTouches.size>=2){pinch=touchPair();return;}
  pinch=null;
  if(worldTouches.size===1){
    const [id,p]=worldTouches.entries().next().value;
    // Continue rotation without ever interpreting the remaining finger as a tap.
    gesture={id,x:p.x,y:p.y,sx:p.x,sy:p.y,look:true,build:false,dragged:true,lastT:p.t,velocity:[0,0,0]};
  }else{
    gesture=null;cv.style.cursor=ui.mode==='hand'?'grab':'crosshair';
  }
  ui.hover=null;ui.hoverCan=null;
}
function mode(name) {
  cancelGesture();
  ui.mode = name;
  ui.selectedMaterial=null;
  updateHint();
  ui.hover = null;
  ui.hoverCan = null;
  $('#buildopts').hidden = name !== 'build';
  $('#beltPicker').hidden = name !== 'build';
  $('#eraseopts').hidden = name !== 'erase';
  for (const b of document.querySelectorAll('[data-mode]')) {
    const on = b.dataset.mode === name;
    b.classList.toggle('sel', on);
    b.setAttribute('aria-pressed', String(on))
  }
  cv.style.cursor = name === 'hand' ? 'grab': 'crosshair';
  updateDirection()
}
function updateDirection() {
  const dirs=['東','南','西','北'];
  if(ui.placingMachine) {$('#direction').textContent=dirs[ui.dir]+'向き';return;}
  const ports=beltRules.ports(ui.beltType,ui.dir);
  $('#direction').textContent=ports.ins.map(d=>dirs[d]).join('・')+' → '+ports.outs.map(d=>dirs[d]).join('・');
  const n=beltRules.stockCount(state,ui.beltType);
  $('#beltPrice').textContent=n?'所持 '+n+' ・設置無料':beltRules.types[ui.beltType].cost+' C';
}
const beltSelect=$('#beltType');
for(const [id,a] of Object.entries(beltRules.types)){
  const opt=document.createElement('option');
  opt.value=id;opt.textContent=a.mark+' '+a.name+' · '+a.cost+' C';
  beltSelect.append(opt);
}
beltSelect.value=ui.beltType;
beltSelect.onchange=()=>{if(beltRules.valid(beltSelect.value)){ui.beltType=beltSelect.value;updateDirection();updateHint();}};
for(const b of document.querySelectorAll('[data-erase]')){
  b.onclick=()=>{
    ui.erasePolicy=b.dataset.erase==='recover'?'recover':'refund';
    for(const a of document.querySelectorAll('[data-erase]')){
      a.classList.toggle('sel',a.dataset.erase===ui.erasePolicy);
      a.setAttribute('aria-pressed',String(a.dataset.erase===ui.erasePolicy));
    }
    updateHint();
  };
}
function rotate() {
  ui.dir = (ui.dir+1)%4;
  updateDirection();
  ping(410, .065, .02)
}
for (const b of document.querySelectorAll('[data-mode]'))
  b.onclick = () => mode(b.dataset.mode);
$('#rotate').onclick = rotate;
function editCell(cell) {
  if (!cell)
    return;
  const [x, z] = cell;
  if (!allowedCell(x, z)) {
    notice('床の空いているマスを選んでね');
    return
  }
  const k = cellKey(x, z);
  if (ui.mode === 'build') {
    const existed=state.belts.has(k), old=beltRules.info(state,k).type, hadStock=beltRules.stockCount(state,ui.beltType);
    const cost=beltRules.place(state,k,ui.dir,ui.beltType);
    if(cost===null){notice('あと '+Math.max(0,beltRules.quote(state,k,ui.beltType)-state.coins)+' C 必要');return;}
    if(cost>0)notice(beltRules.types[ui.beltType].name+' を設置 −'+cost+' C');
    else if(existed&&old===ui.beltType)notice('向きを変更（無料）');
    else if(cost<0)notice(beltRules.types[ui.beltType].name+' に交換 · ＋'+(-cost)+' C返金');
    else if(hadStock)notice(beltRules.types[ui.beltType].name+' を持ち物から設置（無料）');
    else notice(beltRules.types[ui.beltType].name+' に交換');
    for (const b of state.loosePlates)if(Math.abs(b.p[0]-x)<.5&&Math.abs(b.p[2]-z)<.5&&b.p[1]<DECK)b.p[1]=DECK+PLATE_HALF;
    for (const b of state.cans) {
      if (Math.abs(b.p[0]-x)<.50 && Math.abs(b.p[2]-z)<.48 && b.p[1]<DECK+R)
        b.p[1] = DECK+HALF+.018
    }
    ping(290, .105, .038, 'triangle', 110)
  } else {
    if(!state.belts.has(k))return;
    const type=beltRules.info(state,k).type, name=beltRules.types[type].name;
    if(ui.erasePolicy==='recover'){
      if(beltRules.recover(state,k)===null){notice('持ち物が満杯');return;}
      notice(name+' を持ち物へ回収 · ×'+beltRules.stockCount(state,type));
    }else{
      const refund=beltRules.remove(state,k);
      if(refund===null)return;
      notice(name+' を撤去 · '+(refund?'＋'+refund+' C 全額返金':'無料ベルトのため返金0 C'));
    }
    ping(165, .13, .032)
  }
  refreshWallet();
  renderer.setFixed(staticYard(state));
  dirty = true;
  save()
}
function resetView() {
  camera.yaw = .39;
  camera.pitch = .78;
  camera.zoom = .55;
  camera.x = 0;
  camera.z = 0;
  resize()
}
function zoom(f) {
  camera.zoom = clamp(camera.zoom*f, .35, 2.3);
  resize()
}
$('#zoomIn').onclick = () => zoom(1.16);
$('#zoomOut').onclick = () => zoom(1/1.16);
$('#home').onclick = resetView;
function resetStick() {
  stickId = null;
  stickInput.fill(0);
  $('#knob').style.transform = ''
}
function help(open) {
  paused = open;
  $('.sheetback').hidden = !open;
  keys.clear();
  resetStick();
  cancelGesture();
  if (open)
    $('#resume').focus();
  else $('#help').focus()
}
$('#help').onclick = () => help(true);
function setupResetDialog(){
  const dlg=$('#settingsDialog'),first=$('#resetFirst'),second=$('#resetSecond'),advance=$('#resetAdvance'),confirm=$('#resetConfirm'),input=$('#resetPhrase'),ack=$('#resetAck'),msg=$('#resetMsg'),back=$('#resetBack'),cancel=$('#resetCancel');
  let previousPause=false,stage=0;
  function sync(){
    first.hidden=stage!==0;second.hidden=stage!==1;
    back.hidden=stage!==1;
    confirm.disabled=resetting||stage!==1||input.value.trim()!=='リセット'||!ack.checked;
  }
  function clear(){
    stage=0;input.value='';ack.checked=false;msg.textContent='';sync();
  }
  function open(){
    if(dlg.open||resetting||$('#bench').open||$('#industry').open)return;
    previousPause=paused;paused=true;keys.clear();resetStick();cancelGesture();
    clear();
    const m=industrySnapshot(),n=state.orders.counts.reduce((a,b)=>a+b,0);
    $('#resetSummary').textContent='現在のデータ：'+state.coins.toLocaleString('ja-JP')+' C／生産 '+state.plates+' 枚／追加設備 '+m.machines.length+' 台／納品 '+(n+m.stats.contracts)+' 件／評判 '+m.rep;
    dlg.showModal();cancel.focus();
  }
  $('#settings').onclick=open;
  advance.onclick=()=>{
    if(resetting||stage!==0)return;
    stage=1;input.value='';ack.checked=false;msg.textContent='';sync();input.focus();
  };
  input.oninput=ack.onchange=sync;
  back.onclick=()=>{if(!resetting){clear();advance.focus();}};
  cancel.onclick=()=>{if(!resetting)dlg.close();};
  dlg.addEventListener('cancel',e=>{if(resetting)e.preventDefault();});
  dlg.addEventListener('close',()=>{
    if(resetting)return;
    clear();paused=previousPause;keys.clear();resetStick();$('#settings').focus();
  });
  confirm.onclick=()=>{
    if(!dlg.open||resetting||stage!==1||input.value.trim()!=='リセット'||!ack.checked)return;
    // Save a complete clean starting state atomically; never clear unrelated storage.
    const epoch=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
    const fresh=emptyState();seedStarterCans(fresh);
    const clean=JSON.stringify(snapshot(fresh,industryRules.fresh(),[0,0,0],0,soundOn,epoch));
    try{localStorage.setItem(storageKey,clean);}
    catch{msg.textContent='保存領域に書き込めなかったため、リセットは実行できません。ブラウザの設定を確認してね。';return;}
    // Freeze autosave before any pagehide/blur can restore the previous state.
    pauseForReload();sync();cancel.disabled=true;back.disabled=true;input.disabled=true;ack.disabled=true;
    msg.textContent='初期化完了。新しい工場を読み込みます。';
    try{window.location.reload();}catch{msg.textContent='初期化は保存済み。ページを手動で再読み込みしてね。';}
  };
  window.addEventListener('storage',e=>{
    if(e.key!==storageKey||!e.newValue||resetting)return;
    try{
      const d=JSON.parse(e.newValue),epoch=typeof d?.resetEpoch==='string'?d.resetEpoch:'';
      if(epoch!==resetEpoch){pauseForReload();window.location.reload();}
    }catch{}
  });
}
setupResetDialog();
$('#resume').onclick = $('.close').onclick = () => help(false);
$('.sheetback').onclick = e => {
  if (e.target === $('.sheetback'))
    help(false)
};
function resize() {
  camera.update(cv.clientWidth || 1, cv.clientHeight || 1)
}
window.addEventListener('resize', resize);
resize();
function pickCan(x, y, type) {
  let best = null, dist = Infinity;
  for (const b of [...state.cans,...state.loosePlates]) {
    const p = camera.screen(b.p), dx = x-p[0], dy = y-p[1], r = Math.max(type === 'touch' ? 19: 9, camera.scale*.25);
    const d = (dx*dx+dy*dy)/(r*r)-p[2]*.001;
    if (d<1 && d<dist) {
      dist = d;
      best = b
    }
  }
  return best
}
function cellFromPoint(x, y) {
  const hit = camera.plane(x, y, DECK), c = cellAt(hit[0], hit[2]);
  if (state.belts.has(cellKey(...c)))
    return c;
  const p = camera.plane(x, y, 0);
  return cellAt(p[0], p[2])
}
function setTarget(x, y, stamp) {
  const g = gesture, hit = camera.plane(x, y, g.plane);
  let px = clamp(hit[0]+g.offset[0], -WORLD_X-.30, WORLD_X+.30), pz = clamp(hit[2]+g.offset[2], -WORLD_Z-.28, WORLD_Z+.28);
  const raised = camera.plane(x, y, DECK), onDeck = deckAt(state, raised[0]+g.offset[0], raised[2]+g.offset[2]);
  if (onDeck) {
    px = clamp(raised[0]+g.offset[0], -WORLD_X-.30, WORLD_X+.30);
    pz = clamp(raised[2]+g.offset[2], -WORLD_Z-.28, WORLD_Z+.28)
  } else if (g.plane>0) {
    const floor = camera.plane(x, y, 0);
    px = clamp(floor[0]+g.offset[0], -WORLD_X-.30, WORLD_X+.30);
    pz = clamp(floor[2]+g.offset[2], -WORLD_Z-.28, WORLD_Z+.28)
  }
  const ground = deckAt(state, px, pz)?.h || 0, prev = ui.drop;
  ui.drop = [px, ground, pz];
  const dt = Math.max(.008, (stamp-g.lastT)/1000);
  if (prev && dt<.14) {
    g.velocity = [clamp((px-prev[0])/dt, -2.6, 2.6), 0, clamp((pz-prev[2])/dt, -2.6, 2.6)]
  } else g.velocity = [0, 0, 0];
  g.lastT = stamp
}
cv.addEventListener('pointerdown', e => {
  if(paused||e.button!==0)return;
  const x=e.clientX,y=e.clientY;
  if(e.pointerType==='touch'){
    if(gesture&&!worldTouches.has(gesture.id))return;
    worldTouches.set(e.pointerId,{x,y,t:e.timeStamp});
    cv.setPointerCapture(e.pointerId);
    if(worldTouches.size>=2){
      beginPinch();e.preventDefault();return;
    }
  }else{
    if(gesture||worldTouches.size)return;
    cv.setPointerCapture(e.pointerId);
  }
  const b=ui.mode==='hand'?pickCan(x,y,e.pointerType):null;
  gesture = {
    id: e.pointerId,
    x,
    y,
    sx: x,
    sy: y,
    look: ui.mode === 'hand' && !b,
    build: ui.mode !== 'hand',
    dragged: false,
    lastT: e.timeStamp,
    velocity: [0, 0, 0]
  };
  if (b) {
    gesture.heldStart={p:b.p.slice(),v:b.v.slice(),w:b.w.slice(),route:b.beltRoute?{...b.beltRoute}:null};
    ui.held = b;
    ui.hoverCan = null;
    gesture.plane = deckAt(state, b.p[0], b.p[2])?.h || 0;
    const pt = camera.plane(x, y, gesture.plane);
    // Blend off-centre grabs toward the item's footprint, keeping the final target visible.
    gesture.offset = [clamp(b.p[0]-pt[0], -.10, .10), 0, clamp(b.p[2]-pt[2], -.10, .10)];
    ui.drop = [b.p[0], gesture.plane, b.p[2]];
    b.v = [0, 0, 0];
    b.w = [0, 0, 0];
    cv.style.cursor = 'grabbing';
    ping(490, .055, .016)
  } else if (gesture.build)
    ui.hover = cellFromPoint(x, y);
  else cv.style.cursor = 'grabbing';
  e.preventDefault()
});
cv.addEventListener('pointermove', e => {
  const x=e.clientX,y=e.clientY;
  if(e.pointerType==='touch'){
    if(!worldTouches.has(e.pointerId))return;
    worldTouches.set(e.pointerId,{x,y,t:e.timeStamp});
    if(pinch){if(!paused)movePinch();e.preventDefault();return;}
  }
  const g=gesture;
  if (!g) {
    if (paused)
      return;
    if (ui.mode === 'hand') {
      ui.hoverCan = pickCan(x, y, e.pointerType);
      cv.style.cursor = ui.hoverCan ? 'pointer': 'grab'
    } else ui.hover = cellFromPoint(x, y);
    return
  }
  if (e.pointerId !== g.id)
    return;
  if (Math.hypot(x-g.sx, y-g.sy)>5)
    g.dragged = true;
  if (ui.held && g.dragged)
    setTarget(x, y, e.timeStamp);
  else if ((g.look||g.build)&&g.dragged) {
    camera.yaw -= (x-g.x)*.007;
    camera.pitch = clamp(camera.pitch+(y-g.y)*.005, .42, 1.46);
    resize();
    ui.hover = null
  }
  g.x = x;
  g.y = y;
  e.preventDefault()
});
function endGesture(e, cancel) {
  if(worldTouches.has(e.pointerId)){
    if(pinch){finishPinchPointer(e);return;}
    worldTouches.delete(e.pointerId);
  }
  const g = gesture;
  if (!g || g.id !== e.pointerId)
    return;
  if (ui.held) {
    const can = ui.held;
    if (!cancel && !g.dragged) {
      ui.held = null;
      ui.drop = null;
      collect(can)
    } else {
      if (!cancel)
        setTarget(e.clientX, e.clientY, e.timeStamp);
      if (ui.drop && g.dragged)
        can.p[1] = Math.max(can.p[1], ui.drop[1]+.55);
      releaseHold(!cancel)
    }
  } else if (!cancel && !g.dragged) {
    if (g.build)
      editCell(cellFromPoint(e.clientX, e.clientY));
    else if (g.look){
      if(shopHit(e.clientX,e.clientY)&&industryOpenShop)industryOpenShop();
      else placeStored(e.clientX,e.clientY);
    }
  }
  gesture = null;
  releaseWorldCapture(e.pointerId);
  if (e.pointerType !== 'mouse')
    ui.hover = null;
  ui.hoverCan = null;
  cv.style.cursor = ui.mode === 'hand' ? 'grab': 'crosshair'
}
cv.onpointerup = e => endGesture(e, false);
cv.onpointercancel = e => endGesture(e, true);
cv.onlostpointercapture = e => {
  if(worldTouches.has(e.pointerId)||gesture?.id===e.pointerId)
    endGesture(e,true)
};
cv.onpointerleave = () => {
  if (!gesture&&!pinch) {
    ui.hover = null;
    ui.hoverCan = null
  }
};
cv.onwheel = e => {
  e.preventDefault();
  if (!paused&&!ui.held&&!pinch)
    zoom(Math.exp(-clamp(e.deltaY, -100, 100)*.0025))
};
const stick = $('#stick');
function moveStick(e) {
  const r = stick.getBoundingClientRect(), dx = e.clientX-r.left-r.width/2, dy = e.clientY-r.top-r.height/2, reach = r.width*.31, len = Math.hypot(dx, dy), factor = 1/Math.max(reach, len);
  stickInput[0] = dx*factor;
  stickInput[1] = dy*factor;
  $('#knob').style.transform = 'translate('+stickInput[0]*reach+'px,'+stickInput[1]*reach+'px)'
}
stick.onpointerdown = e => {
  if (stickId !== null || paused)
    return;
  stickId = e.pointerId;
  stick.setPointerCapture(e.pointerId);
  moveStick(e);
  e.preventDefault()
};
stick.onpointermove = e => {
  if (e.pointerId === stickId)
    moveStick(e)
};
stick.onpointerup = stick.onpointercancel = stick.onlostpointercapture = e => {
  if (e.pointerId === stickId)
    resetStick()
};
const moveCodes = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'];
window.onkeydown = e => {
  if (resetting || $('#settingsDialog').open || $('#bench').open || e.target?.matches?.('select,input,textarea')) return;
  if (e.metaKey || e.ctrlKey || e.altKey)
    return;
  if (e.code === 'Escape') {
    if (paused)
      help(false);
    else mode('hand');
    return
  }
  if (paused)
    return;
  if (moveCodes.includes(e.code)) {
    keys.add(e.code);
    e.preventDefault()
  } else if (!e.repeat) {
    if (e.code === 'KeyR' && ui.mode === 'build')
      rotate();
    if (e.code === 'KeyH')
      mode('hand');
    if (e.code === 'KeyB')
      mode('build');
    if (e.code === 'KeyX')
      mode('erase');
    if (/^Digit[1-6]$/.test(e.code))
      chooseSlot(Number(e.code.slice(-1))-1)
  }
};
window.onkeyup = e => keys.delete(e.code);
function clearControls() {
  keys.clear();
  resetStick();
  cancelGesture();
  save()
}
window.addEventListener('blur', clearControls);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearControls();
    acc = 0;
    prev = 0
  }
});
window.addEventListener('pagehide', save);
function panCamera(dt) {
  if(pinch)return;
  const key = (a, b) => Number(keys.has(a) || keys.has(b));
  let dx = stickInput[0]+key('KeyD', 'ArrowRight')-key('KeyA', 'ArrowLeft'), dz = stickInput[1]+key('KeyS', 'ArrowDown')-key('KeyW', 'ArrowUp');
  const length = Math.hypot(dx, dz);
  if (length<.065)
    return;
  const speed = dt*3.1/(Math.max(1, length)*camera.zoom), dir = add(mul(camera.right, dx), mul(camera.forward, dz));
  camera.x = clamp(camera.x+dir[0]*speed, -WORLD_X-.5, WORLD_X+.5);
  camera.z = clamp(camera.z+dir[2]*speed, -WORLD_Z-.5, WORLD_Z+.5);
  dirty = true
}
function updateTag(id, p) {
  const tag = $(id), v = camera.screen(p);
  tag.style.transform = 'translate('+Math.round(v[0])+'px,'+Math.round(v[1]-10)+'px) translate(-50%,-100%)'
}
let nextYardPaint = 0;
function animate(now) {
  const dt = prev ? clamp((now-prev)/1000, 0, .075): 0;
  prev = now;
  if (!paused && !document.hidden) {
    panCamera(dt);
    if (ui.held && ui.drop && gesture?.dragged) {
      const b = ui.held, target = [ui.drop[0], ui.drop[1]+.82, ui.drop[2]], blend = 1-Math.exp(-dt*18);
      b.p = b.p.map((v, i) => mix(v, target[i], blend))
    }
    acc += dt;
    while (acc >= 1/120) {
      stepFactory(state, 1/120, ui.held, factoryEvent);
      acc -= 1/120;
      simTime += 1/120
    }
    for (const p of ui.particles) {
      p.age += dt;
      p.v[1] -= 4*dt;
      p.p = add(p.p, mul(p.v, dt))
    }
    ui.particles = ui.particles.filter(v => v.age<v.life);
    if (dirty && now-lastSave>4000 && !ui.held)
      save()
  }
  if (!$('#bench').open || now >= nextYardPaint) {
    renderer.draw(liveYard(state, ui, simTime));
    nextYardPaint = now + 125;
  }
  updateTag('#tagSource', [-4.10, 1.49, -1]);
  updateTag('#tagPress', [1, 1.99, -1.12]);
  frame = requestAnimationFrame(animate)
}
renderer.setFixed(staticYard(state));
mode('hand');
setSound();
refreshSlots();
updateScore();
frame = requestAnimationFrame(animate);
