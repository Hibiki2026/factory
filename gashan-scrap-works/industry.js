"use strict";
const SHOP_X=11.9,SHOP_Z=.5;
let industryOpenShop=null;
function shopHit(x,y){
  for(const h of [.05,.7,1.4,2.05]){
    const p=camera.plane(x,y,h);
    if(Math.abs(p[0]-SHOP_X)<1.32&&Math.abs(p[2]-SHOP_Z)<1.15)return true;
  }
  return false;
}
let industryData = industryRules.fresh();
let industryRefreshInventory=null;
function refreshInventoryBar(){industryRefreshInventory?.();}
function restoreIndustry(raw){ industryData = industryRules.restore(raw); }
function industrySnapshot(){ return industryData; }
function industryMachineAt(s,x,z){ return industryData.machines.find(v=>v.x===x&&v.z===z); }

function industryStart(){
  const R=industryRules, M=industryData, I=R.items, T=R.machines;
  const el=s=>document.querySelector(s);
  const dialog=el('#industry'), body=el('#industryBody'), labels=el('#industryLabels');
  const flights=new Map();
  let tab='overview', selected='', buildType=null, tickCarry=0, labelAt=0, lastPanel=0, pointerDown=false, calibration=null, feedback='';
  let supply=R.power(M),shopTarget='',shopSection='shop',shopReturn=null,showLocked=false,lastMarkup='',activeGuide=null,litButton=null,guideLightEnabled=true;
  const k=v=>v.x+','+v.z;
  const find=id=>M.machines.find(v=>k(v)===id);
  const wallet=()=>({plate:state.orders.stock,coins:state.coins});
  function sync(w){
    const change=w.plate!==state.orders.stock||w.coins!==state.coins;
    state.orders.stock=w.plate;state.coins=w.coins;
    if(change){
      updateScore();refreshWallet();
      if(typeof changeStockButton==='function')changeStockButton();
    }
  }
  const qty=id=>R.qty(M,wallet(),id);
  const fmt=n=>Math.trunc(n).toLocaleString('ja-JP');
  const names=o=>Object.entries(o).map(([id,n])=>I[id].name+' ×'+n).join(' ＋ ');
  const products=v=>R.recipes[v.recipe];
  const buffered=v=>Object.values(v.buffer).some(n=>n>0);
  const owned=()=>M.machines.length;
  const rank=()=>M.rep>=20?'先端技術工場':M.rep>=12?'重工業メーカー':M.rep>=7?'部品メーカー':M.rep>=3?'町工場の職人':'見習い工場長';
  const price=n=>fmt(n)+' C';
  const message=t=>{feedback=t;el('#industryFeedback').textContent=t;notice(t);};
  function persist(t, redraw=true){
    if(t)message(t);
    supply=R.power(M);dirty=true;refreshWallet();updateScore();save();
    if(redraw&&dialog.open)render();
    quick();
  }
  function rebuild(){renderer.setFixed(staticYard(state));}
  let boostTimer=0;
  function quick(){
    const completed=R.settleBoosts(M,state);
    if(completed.length){
      const total=completed.reduce((a,b)=>a+b.reward,0),latest=completed[completed.length-1],toast=el('#boostToast');
      toast.textContent=(completed.length>1?'目標 '+completed.length+'件達成':latest.title)+'  +'+total+' C';
      toast.hidden=false;clearTimeout(boostTimer);boostTimer=setTimeout(()=>{toast.hidden=true;},2600);
      dirty=true;refreshWallet();gainSound();save();
    }
    const next=R.boosts.find(a=>!M.boostClaims[a.id]);
    el('#boostProgress').textContent=R.boosts.filter(a=>M.boostClaims[a.id]).length+' / '+R.boosts.length;
    el('#boostTask').textContent=next?next.task:'全目標ボーナス達成';
    el('#boostReward').textContent=next?'+'+next.reward+' C':'COMPLETE';
    el('#boostTrack').style.width=(next?Math.min(100,Math.max(0,next.get(M,state)/next.target*100)):100)+'%';
    el('#industryRank').textContent=rank()+' ・ 評判 '+fmt(M.rep);
    const powerLabel=el('#industryPower');
    powerLabel.textContent='電力 '+supply.used+'/'+supply.capacity+' kW'+(supply.demand>supply.capacity?' ⚠':'');
    powerLabel.classList.toggle('ind-warn',supply.demand>supply.capacity);
    refreshInventoryBar();updateGuide();
  }
  function button(label,action,id='',disabled=false,style='',n=''){
    return '<button type="button" class="ind-btn '+style+'" data-act="'+action+'" data-id="'+id+'" data-n="'+n+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
  }
  function pill(text,style=''){return '<span class="ind-pill '+style+'">'+text+'</span>';}
  function block(title,desc,inside){
    return '<section class="ind-section"><h3>'+title+'</h3>'+(desc?'<p class="ind-muted">'+desc+'</p>':'')+inside+'</section>';
  }
  function recipeText(id){
    const r=R.recipes[id];
    return names(r.input)+' → '+names(r.output)+' ・ '+r.seconds+'秒';
  }
  const dirName=['東','南','西','北'];
  const outputName=v=>dirName[DIRECTIONS.indexOf(outputDirection(v.x,v.z,v.dir))];
  function flowMarkup(input,device,output,seconds){
    return '<div class="flow-recipe"><div><small>材料</small><br>'+input+'</div><span class="flow-arrow">→</span><div><small>加工</small><br><b>'+device+'</b><br>'+seconds+'</div><span class="flow-arrow">→</span><div><small>完成品</small><br>'+output+'</div></div>';
  }
  function flowPanel(){
    return block('生産工程一覧','入口へベルトをつなぐか、材料をドラッグして入れる。必要数がそろえば自動加工され、完成品が出口から落ちる。緑の矢印が入口、黄色が出口。',flowMarkup('空き缶 ×1','プレス台','アルミ板 ×1',(3/R.rate(M,{type:'press'})).toFixed(2)+' 秒')+
      Object.entries(R.recipes).map(([rid,r])=>{
        const type=Object.keys(T).find(t=>T[t].recipes?.includes(rid));
        return flowMarkup(names(r.input),T[type].name,names(r.output),(r.seconds/R.rate(M,{type})).toFixed(2)+' 秒')+'<p class="flow-caption">購入 '+T[type].cost+' C ／ 解放 評判 '+T[type].rep+' ／ 機種 Lv.'+R.level(M,type)+'</p>';
      }).join(''));
  }
  function modelUpgradeControl(type){
    const lv=R.level(M,type),max=R.maxLevel(M),cost=R.modelCost(M,type);
    const n=M.machines.filter(v=>v.type===type).length+Number(type==='press'||type==='feeder');
    const speed=3/R.rate(M,{type});
    const after=speed*(1+(lv-1)*.25)/(1+lv*.25);
    const info=type==='generator'?'1台あたり '+(14+7*(lv-1))+' → '+(14+7*lv)+' kW':type==='drone'?'回収・搬送速度アップ':speed.toFixed(2)+' 秒 → '+after.toFixed(2)+' 秒';
    return '<div class="ind-line"><div><b>機種共通 Lv.'+lv+' / '+max+'</b><small>設置済み '+n+' 台・予備機・今後の購入分に適用</small><small>'+ (lv<max?info:'最大レベル')+'</small></div>'+button(lv>=max?'強化済み':'全台強化 '+price(cost),'upgradeModel',type,lv>=max||state.coins<cost,'primary')+'</div>';
  }
  function upgradePanel(){
    return block('機種一括アップグレード','一度の支払いで同じ機種すべてを強化。初期設備と新しく購入する機械も対象。Lv.1は原則3秒／回。強化は機種の技術投資なので、機械の売却では強化費を重複返金しない。','<div class="ind-cards">'+Object.entries(T).map(([id,t])=>'<article class="ind-card"><h4>'+t.name+'</h4>'+modelUpgradeControl(id)+'</article>').join('')+'</div>');
  }
  function beltShop(){
    return block('ベルト売り場','必要な数を購入してから持ち物バーや設置モードで配置しよう。','<div class="ind-cards">'+Object.entries(beltRules.types).map(([id,b])=>{
      const n=beltRules.stockCount(state,id);
      return '<article class="ind-card"><div class="ind-card-head"><i class="ind-item" style="--item:#8bbfb2">'+b.mark+'</i><div><h4>'+b.name+'ベルト</h4><small>所持 '+n+' 個</small></div>'+pill(price(b.cost),'good')+'</div><div class="ind-row">'+[1,5,10].map(q=>button(q+'個 '+price(q*b.cost),'buyBelt',id,state.coins<q*b.cost||n+q>999,'',q)).join('')+button('配置','selectBelt',id,!n,'primary')+'</div></article>';
    }).join('')+'</div>');
  }
  function shopPanel(){
    return '<div class="shop-intro"><h2>設備ショップ</h2><p>設備を買って配置し、材料を加工して売上を増やそう。</p><div class="ind-metrics">'+metric('所持コイン',fmt(state.coins))+metric('評判',fmt(M.rep))+metric('電力',supply.used+'/'+supply.capacity+' kW')+'</div></div>'+
    '<div class="shop-categories">'+[
      ['build','▣','設備を買う','プレス台・切断機など'],
      ['belts','⇢','ベルトを買う','直線・カーブ・分岐'],
      ['upgrades','↑','機械を強化する','同じ種類の全機械を強化'],
      ['orders','▤','注文・納品','製品を渡してコインを稼ぐ']
    ].map(([id,icon,title,detail])=>'<button type="button" class="shop-category" data-act="tab" data-id="'+id+'"><i>'+icon+'</i><div><b>'+title+'</b><small>'+detail+'</small></div><span>›</span></button>').join('')+'</div><div class="shop-secondary"><h3>工場の管理</h3>'+[
      ['stations','設備の状態'],['flow','材料と生産工程'],['inventory','持ち物'],['stock','販売・倉庫'],['research','技術研究'],['goals','目標一覧'],['milestones','実績'],['overview','工場概要']
    ].map(([id,title])=>button(title,'tab',id)).join('')+'</div>';
  }
  function focusShop(section='shop',target=''){
    if(dialog.open)dialog.close();
    if(!shopReturn)shopReturn={x:camera.x,z:camera.z,zoom:camera.zoom,yaw:camera.yaw,pitch:camera.pitch};
    shopSection=section;shopTarget=target;
    mode('hand');camera.x=WORLD_X;camera.z=SHOP_Z;camera.zoom=1.05;camera.yaw=.39;camera.pitch=.78;resize();
    notice('建物の「設備ショップ」をタップ'+(target&&T[target]?' → '+T[target].name:''));
    refreshGuideLights();
  }
  function restoreShopView(){
    if(!shopReturn)return;
    Object.assign(camera,shopReturn);shopReturn=null;resize();
    refreshGuideLights();
  }
  function machineInfo(v,p=supply){
    if(!v.enabled)return ['停止','muted'];
    if(!p.supplied.has(v))return ['電力不足','bad'];
    if(v.type==='generator')return ['発電 '+(14+7*(v.level-1))+'kW','good'];
    if(v.type==='press')return v.work>0?['プレス中','good']:['缶を待機','muted'];
    if(v.type==='feeder')return ['缶を供給','good'];
    if(v.type==='drone')return flights.has(v)?['搬送中','good']:['回収待機','muted'];
    if(v.job)return ['加工 '+Math.min(100,Math.max(0,Math.floor((1-v.job.remaining/v.job.duration)*100)))+'%','good'];
    if(buffered(v))return ['完成品を排出中','good'];
    if(v.wear>=100)return ['要修理','bad'];
    const n=R.stagedCount(v),need=Object.values(products(v).input).reduce((a,b)=>a+b,0);
    return ['投入 '+n+'/'+need,n?'good':'muted'];
  }
  function bar(value,color=''){
    return '<div class="ind-bar '+color+'" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(Math.max(0,Math.min(100,value)))+'"><i style="width:'+Math.max(0,Math.min(100,value))+'%"></i></div>';
  }
  function metric(title,value,sub=''){
    return '<div class="ind-metric"><small>'+title+'</small><strong>'+value+'</strong>'+(sub?'<span>'+sub+'</span>':'')+'</div>';
  }
  function overview(){
    const pending=M.machines.filter(v=>machineInfo(v)[1]==='bad'||machineInfo(v)[1]==='warn');
    const nextMilestone=R.milestones.find(a=>!M.claimed[a.id]);
    const needs= M.rep<2?'まず「契約」でアルミ板を納品しよう。':M.rep<7?'切断機・穴開け機・旋盤をつないで部品を量産しよう。':M.rep<12?'巻線機や基板実装機でモーターの生産ラインを作ろう。':M.rep<20?'大型組立セルで産業ロボットと発電タービンを組み立てよう。':'精密統合ラボで制御ユニットを完成させ、工場を最適化しよう。';
    return '<div class="ind-hero"><small>FACTORY OPERATIONS / 工場経営</small><h2>'+rank()+'</h2><p>'+needs+'</p><div class="ind-row">'+button('設備を購入','tab','build',false,'primary')+button('契約を受注','tab','orders')+'</div></div>'+
      '<div class="ind-metrics">'+metric('所持コイン',fmt(state.coins),'設備・技術に投資')+metric('評判',fmt(M.rep),'契約納品で上昇')+metric('追加設備',owned()+'/'+MAX_MACHINES,'工場の空きマスへ配置')+metric('電力',supply.used+'/'+supply.capacity+'kW','需要 '+supply.demand+'kW')+metric('加工サイクル',fmt(M.stats.cycles),'自動化 '+fmt(M.stats.autoCycles)+' 回')+metric('契約達成',fmt(M.stats.contracts),'旧加工台の注文は別に継続')+'</div>'+
      block('現在の課題',pending.length?'ボトルネックを解消すると、生産量が伸びる。':'稼働トラブルはありません。',pending.length?'<div class="ind-stack">'+pending.slice(0,8).map(v=>{const [s,c]=machineInfo(v);return '<div class="ind-line"><span>'+T[v.type].name+' ('+k(v)+')</span>'+pill(s,c)+button('確認','station',k(v))+'</div>';}).join('')+'</div>':'')+
      block('次の実績',nextMilestone?nextMilestone.desc:'すべての実績を達成！',nextMilestone?'<div class="ind-line"><b>'+nextMilestone.name+'</b>'+pill('報酬 '+nextMilestone.reward+' C','good')+button('実績を見る','tab','milestones')+'</div>':'')+
      block('生産ロードマップ','元の缶回収・手加工台はそのまま使える。','<div class="ind-flow">空き缶 → アルミ板 → 切断材<br>切断材 → 穴開け板 → 精密ギア<br>板＋切断材 → 曲げフレーム → 外装パネル<br>切断材 → 巻線コイル → 電子基板<br>フレーム＋ギア＋巻線 → モーター<br>モーター＋電子部品 → ロボット・タービン<br>ロボット＋タービン＋基板 → 制御ユニット</div>');
  }
  function build(){
    const all=Object.entries(T),locked=all.filter(([id,t])=>M.rep<t.rep&&!R.spareCount(M,id));
    const visible=all.filter(([id,t])=>M.rep>=t.rep||R.spareCount(M,id)||showLocked);
    visible.sort((a,b)=>Number(b[0]===shopTarget)-Number(a[0]===shopTarget)||Number(M.rep<a[1].rep)-Number(M.rep<b[1].rep)||a[1].cost-b[1].cost);
    const cards=visible.map(([id,t])=>{
      const held=R.spareCount(M,id),lock=M.rep<t.rep,poor=state.coins<t.cost,full=M.spares.length>=MAX_SPARES;
      const n=M.machines.filter(v=>v.type===id).length+Number(id==='press'||id==='feeder');
      const process=t.recipes?t.recipes.map(rid=>{const r=R.recipes[rid];return '<div class="shop-process">'+names(r.input)+' <b>→</b> '+names(r.output)+'</div>';}).join(''):'<p>'+t.info+'</p>';
      const condition=lock?'評判があと'+(t.rep-M.rep)+'必要':full?'持ち物の設備上限に達した':poor?'あと '+fmt(t.cost-state.coins)+' C 必要':'購入できる';
      return '<article class="ind-card shop-device '+(id===shopTarget?'recommended-device':'')+'">'+(id===shopTarget?'<span class="shop-recommend">現在の目標</span>':'')+
        '<div class="ind-card-head"><i class="ind-machine-icon" style="--machine:'+t.color+'">▣</i><div><h4>'+t.name+'</h4><small>設置 '+n+' 台 ／ 所持 '+held+' 台</small></div><strong class="shop-price">'+price(t.cost)+'</strong></div>'+
        process+'<div class="shop-spec">'+(t.power?t.power+' kW':'発電設備')+' ・ Lv.'+R.level(M,id)+(t.recipes||id==='press'||id==='feeder'?' ・ '+(3/R.rate(M,{type:id})).toFixed(1)+'秒/回':'')+'</div>'+
        '<p class="shop-availability '+(lock||poor||full?'unavailable':'available')+'">'+condition+'</p><div class="ind-row">'+
        button('購入して配置','buyAndPlace',id,lock||poor||full||owned()>=MAX_MACHINES,'primary')+
        button('購入のみ','buyMachine',id,lock||poor||full)+
        (held?button('所持 '+held+' 台から配置','build',id,owned()>=MAX_MACHINES,'primary'):'')+'</div></article>';
    }).join('');
    return block('設備を買う','「購入して配置」を押すと、工場に戻って好きな空きマスに置ける。','<div class="shop-filter">'+button(showLocked?'解放済みだけ表示':'未解放の設備 '+locked.length+' 種も表示','toggleLocked')+'</div><div class="ind-cards">'+cards+'</div>');
  }

  function stationDetail(v){
    const s=T[v.type],[status,c]=machineInfo(v), p=products(v);
    let html='<div class="ind-line"><div><h3>'+s.name+'</h3><small>座標 '+k(v)+' ・ Lv.'+v.level+' ・ '+R.need(v)+' kW</small></div>'+pill(status,c)+'</div>';
    if(p){
      html+=flowMarkup(names(p.input),s.name,names(p.output),(p.seconds/R.rate(M,v)).toFixed(2)+' 秒')+
        '<p class="ind-muted">緑の入口へベルトを接続、または上からドラッグ投入。出口：'+outputName(v)+'。材料がそろえば自動加工、完成品は実物として排出。</p><div class="flow-materials">'+Object.entries(p.input).map(([id,n])=>'<div><b>'+I[id].name+'</b><span>投入 '+(v.staged?.[id]||0)+' / '+n+' ・ 在庫 '+qty(id)+'</span></div>').join('')+'</div><div class="ind-row">'+button('排出口を回転','rotate',k(v),!R.idle(v))+pill(outputName(v)+'向き')+'</div>';
      if(s.recipes.length>1)html+='<div class="ind-row">'+s.recipes.map(id=>button(R.recipes[id].name,'recipe',k(v),!R.idle(v)||v.recipe===id,'',id)).join('')+'</div>';
      html+='<div class="ind-line"><b>設備内の材料・完成品</b>'+pill(v.job?'材料投入済み':buffered(v)?'完成品あり':'空き')+'</div>';
      if(v.job)html+=bar((1-v.job.remaining/v.job.duration)*100)+'<small>残り '+Math.max(0,v.job.remaining).toFixed(1)+' 秒</small>';
      else if(buffered(v))html+='<p class="ind-output">'+names(v.buffer)+'</p>';
      else html+='<p class="ind-muted">材料をベルト・ドラッグで投入するか、倉庫からセット。</p>';
      html+='<div class="ind-row">'+button('倉庫から投入して加工','start',k(v),!!v.job||buffered(v)||v.wear>=100||!v.enabled||!supply.supplied.has(v)||!R.canStart(M,wallet(),v),'primary')+button('投入材料を倉庫に戻す','returnStaged',k(v),!R.stagedCount(v))+'</div>'+
        '<div class="ind-calibration"><div><b>手作業：精密調整</b><p>操作に成功すると、次の加工で完成品が1個増える。</p></div>'+button(v.bonus?'調整済み':v.auto?'自動化を停止して調整':'精密調整を始める','calibrate',k(v),v.bonus||!!v.job||buffered(v)||v.auto)+'</div>';
      html+='<div class="ind-line"><div><b>自動搬送</b><small>'+ (M.research.logistics?'倉庫から不足材料を自動投入。完成品は実物で排出。':'ベルト投入は研究不要。倉庫からの自動投入は研究が必要。')+'</small></div>'+button(v.auto?'ON → OFF':'OFF → ON','auto',k(v),!M.research.logistics,v.auto?'primary':'')+'</div>'+
        '<div class="ind-line"><div><b>摩耗率 '+Math.round(v.wear)+'%</b><small>100%になると新規加工が停止。</small></div>'+button('修理 '+price(R.repairCost(M,v)),'repair',k(v),v.wear<=0||state.coins<R.repairCost(M,v))+'</div>'+bar(v.wear,v.wear>75?'danger':'');
    }else{
      html+='<p class="ind-muted">'+s.info+'</p>';
      if(v.type==='press')html+='<div class="ind-line"><span>圧縮工程</span>'+pill(v.work?'稼働中':'投入待ち')+'</div>'+bar(v.pressCycle?Math.min(100,v.pressCycle.time/PRESS_CYCLE*100):0);
      if(v.type==='feeder'||v.type==='press')html+='<div class="ind-row">'+button('排出口の向きを回転','rotate',k(v),!R.idle(v))+pill(outputName(v)+'向き')+'</div>';
      if(v.type==='drone')html+='<div class="ind-line"><span>回収状態</span>'+pill(flights.has(v)?'缶を搬送中':'空き缶を探索')+'</div>';
    }
    html+='<div class="ind-line"><div><b>機種共通 Lv.'+R.level(M,v.type)+'</b><small>強化は工場右端の設備ショップで行う。</small></div></div>'+ 
      '<div class="ind-row">'+button(v.enabled?'設備を停止':'設備を稼働','enabled',k(v),false,v.enabled?'':'primary')+button(v.priority?'電力優先：高':'電力優先：通常','priority',k(v),v.type==='generator')+button('撤去・全額返金 '+price(R.machineRefund(v)),'remove',k(v),!R.idle(v),'danger')+button('持ち物へ回収','recoverMachine',k(v),!R.idle(v)||M.spares.length>=MAX_SPARES)+'</div>';
    return '<article class="ind-detail">'+html+'</article>';
  }
  function stations(){
    if(!M.machines.length)return block('初期設備','切断機などは工場の右端にある設備ショップで買える。',button('ショップへ移動','focusShop','','','primary'));
    const v=find(selected)||M.machines[0];selected=k(v);
    return '<div class="ind-line"><b>追加設備 '+owned()+' 台</b>'+pill('電力 '+supply.used+'/'+supply.capacity+' kW',supply.demand>supply.capacity?'warn':'good')+button('ショップへ','focusShop')+'</div>'+
      '<div class="ind-stations">'+M.machines.map(a=>{const [status,c]=machineInfo(a);return '<button type="button" class="ind-station '+(a===v?'active':'')+'" data-act="station" data-id="'+k(a)+'"><i style="background:'+T[a.type].color+'"></i><span>'+T[a.type].name+'<small>'+k(a)+' ・ Lv.'+a.level+'</small></span>'+pill(status,c)+'</button>';}).join('')+'</div>'+stationDetail(v);
  }
  function contractCard(c,active){
    const has=qty(c.item), time=active?Math.max(0,Math.ceil(c.duration-(M.clock-c.started))):c.duration;
    return '<article class="ind-card"><div class="ind-card-head"><i class="ind-item" style="--item:'+I[c.item].color+'">'+I[c.item].icon+'</i><div><h4>'+I[c.item].name+' ×'+c.qty+'</h4><small>契約 #'+c.id+' ・ 評判 +'+c.rep+'</small></div>'+pill(price(c.reward),'good')+'</div><p>倉庫 '+fmt(has)+' / '+c.qty+' 個 ・ '+(active?(time?'早期納品ボーナス残り '+time+' 秒':'通常報酬で納品可能'):'早期納品 '+c.duration+' 秒以内')+'　＋'+c.bonus+' C</p>'+bar(has/c.qty*100)+
      '<div class="ind-row">'+(active?button('契約品を納品','deliver',c.id,has<c.qty,'primary')+button('契約を取消','cancel',c.id):button('受注する','accept',c.id,M.active.length>=2,'primary'))+'</div></article>';
  }
  function contracts(){
    R.fill(M);
    return block('受注中 '+M.active.length+' / 2','早期納品はボーナス。時間を過ぎても罰金なし。',M.active.length?'<div class="ind-cards">'+M.active.map(c=>contractCard(c,true)).join('')+'</div>':'<p class="ind-muted">下の契約から注文を選ぼう。</p>')+
      block('取引先からの注文','設置済みの加工機に応じて、高度な部品の注文が登場する。','<div class="ind-cards">'+M.offers.map(c=>contractCard(c,false)).join('')+'</div>'+button('別の注文を探す','reroll'));
  }
  function stock(){
    return block('倉庫・部品市場','部品の販売価格は需給で変動する。大量販売では価格が下がるので、契約と使い分けよう。','<div class="ind-stock">'+Object.entries(I).map(([id,a])=>{
      const has=qty(id), cap=R.capacity(M,id), demand=R.price(M,id);
      return '<article class="ind-stockrow"><i class="ind-item" style="--item:'+a.color+'">'+a.icon+'</i><div><b>'+a.name+'</b><small>在庫 '+fmt(has)+(Number.isFinite(cap)?' / '+cap:'')+' ・ 単価 '+demand+' C</small></div><div class="ind-row">'+button('1個売る','sell',id,has<1,'',1)+button('5個売る','sell',id,has<5,'',5)+'</div></article>';
    }).join('')+'</div>')+block('販売実績','',metric('部品市場の累計売上',price(M.stats.marketRevenue)));
  }
  function inventoryPanel(){
    const held=state.slots.filter(Boolean).length;
    const parts=Object.entries(I).map(([id,a])=>'<article class="ind-card"><div class="ind-card-head"><i class="ind-item" style="--item:'+a.color+'">'+a.icon+'</i><div><h4>'+a.name+'</h4><small>倉庫在庫</small></div>'+pill('×'+fmt(qty(id)),'good')+'</div></article>').join('');
    const belts=Object.entries(beltRules.types).map(([id,b])=>{
      const n=beltRules.stockCount(state,id);
      return '<article class="ind-card"><div class="ind-card-head"><i class="ind-item" style="--item:#8bbfb2">'+b.mark+'</i><div><h4>'+b.name+'ベルト</h4><small>単価 '+b.cost+' C ・ 所持 '+n+' 個</small></div>'+pill('×'+n,n?'good':'muted')+'</div><div class="ind-row">'+button('1個購入','buyBelt',id,state.coins<b.cost||n>=999,'',1)+button('5個購入','buyBelt',id,state.coins<b.cost*5||n>994,'',5)+button('配置する','selectBelt',id,!n,'primary')+button('返金','sellBelt',id,!n)+'</div></article>';
    }).join('');
    const spares=Object.entries(T).map(([id,t])=>{
      const owned=M.spares.filter(v=>v.type===id),n=owned.length;
      const first=owned[0];
      return '<article class="ind-card"><div class="ind-card-head"><i class="ind-machine-icon" style="--machine:'+t.color+'">▣</i><div><h4>'+t.name+'</h4><small>'+ (first?'次に配置：Lv.'+first.level+' ・ 摩耗 '+Math.round(first.wear)+'%':'購入 '+t.cost+' C')+'</small></div>'+pill('×'+n,n?'good':'muted')+'</div><div class="ind-row">'+button('1台購入','buyMachine',id,M.rep<t.rep||state.coins<t.cost||M.spares.length>=MAX_SPARES)+button('配置する','build',id,!n||M.machines.length>=MAX_MACHINES,'primary')+button(first?'返金 '+R.machineRefund(first)+' C':'返金','sellSpare',id,!n)+'</div></article>';
    }).join('');
    return block('持ち物バー','缶・ベルト・設備・加工品を種類ごとにまとめて表示。','<div class="ind-metrics">'+metric('手持ちの空き缶',held+'/'+state.slots.length)+metric('未設置ベルト',Object.keys(beltRules.types).reduce((s,id)=>s+beltRules.stockCount(state,id),0)+' 個')+metric('未設置設備',M.spares.length+' 台')+'</div>')+
      block('建設用ベルト','購入したベルトは持ち物に追加。設置時に1個消費する。撤去時は返金か回収を選択。','<div class="ind-cards">'+belts+'</div>')+
      block('設備・予備機','回収した設備のレベル・摩耗を維持。所持分は無料で再配置できる。','<div class="ind-cards">'+spares+'</div>')+
      block('材料・完成品の在庫','加工や契約に使える倉庫の個数。販売は倉庫・市場から。','<div class="ind-cards">'+parts+'</div>');
  }
  function tech(){
    return block('技術研究所','契約をこなして評判を上げ、新しい技術を研究する。購入後は永続的に有効。','<div class="ind-cards">'+Object.entries(R.research).map(([id,t])=>{
      const have=M.research[id],lock=M.rep<t.rep;
      return '<article class="ind-card"><div class="ind-line"><h4>'+t.name+'</h4>'+pill(have?'研究済み':lock?'評判 '+t.rep:price(t.cost),have?'good':lock?'muted':'warn')+'</div><p>'+t.info+'</p>'+button(have?'研究済み':lock?'未解放':'研究する','research',id,have||lock||state.coins<t.cost,'primary')+'</article>';
    }).join('')+'</div>');
  }
  function achievements(){
    return block('工場の実績','条件を達成したら、報酬を受け取ろう。各実績は一度だけ受け取れる。','<div class="ind-cards">'+R.milestones.map(a=>{
      const claimed=M.claimed[a.id],done=a.check(M);
      return '<article class="ind-card"><div class="ind-line"><h4>'+a.name+'</h4>'+pill(claimed?'受取済':done?'達成':'進行中',claimed||done?'good':'muted')+'</div><p>'+a.desc+' ・ 報酬 '+a.reward+' C</p>'+button(claimed?'受取済み':'報酬を受け取る','claim',a.id,claimed||!done,'primary')+'</article>';
    }).join('')+'</div>');
  }
  function triangle(t){const p=((t%1)+1)%1;return p<.5?p*2:2-p*2;}
  function phase(){return triangle((performance.now()-calibration.start)/(1750-calibration.round*180));}
  function calibrationUI(){
    const c=calibration,v=find(c.id);if(!v){calibration=null;render();return;}
    const mode=c.kind==='align'?'寸法・角度調整':c.kind==='timing'?'精密タイミング':'配線・組立順序';
    let controls='';
    if(c.kind==='align'){
      controls='<div class="ind-gauge"><i class="ind-target" style="left:'+c.target+'%;width:7%"></i><i id="indNeedle" style="left:'+c.value+'%"></i></div><p class="ind-center">目標 '+c.target+'　現在 <b id="indCalValue">'+c.value+'</b></p><input id="indCalRange" aria-label="寸法の微調整" type="range" min="0" max="100" value="'+c.value+'">'+button('この寸法で確定','calhit','',false,'primary');
    }else if(c.kind==='timing'){
      controls='<p class="ind-muted">移動する針が緑の範囲に入った瞬間にボタンを押す。</p><div class="ind-gauge"><i class="ind-target" style="left:'+c.target+'%;width:'+c.width+'%"></i><i id="indNeedle" style="left:0%"></i></div>'+button('固定！','calhit','',false,'primary');
    }else{
      controls='<p class="ind-muted">図面を覚えて、表示が消えたらその順番で部品を接続する。</p><div class="ind-sequence" id="indSequence">'+c.seq.map(n=>'<b>'+['A','B','C','D'][n]+'</b>').join('')+'</div><div class="ind-seqkeys">'+[0,1,2,3].map(n=>button(['A','B','C','D'][n],'seq','',true,'primary',n)).join('')+'</div><p id="indSeqHint">図面を確認中…</p>';
    }
    body.innerHTML='<article class="ind-detail ind-cal"><h3>'+T[v.type].name+'：'+mode+'</h3><p>'+(c.kind==='sequence'?'接続 '+c.index+' / '+c.seq.length:'調整 '+(c.round+1)+' / 3')+'</p>'+controls+'<div class="ind-row">'+button('調整を中止','calcancel')+'</div></article>';
    const range=el('#indCalRange');
    if(range)range.oninput=()=>{if(!calibration)return;calibration.value=Number(range.value);el('#indCalValue').textContent=range.value;el('#indNeedle').style.left=range.value+'%';};
  }
  function updateCalibration(){
    if(!calibration||!dialog.open)return;
    const c=calibration;
    if(c.kind==='timing'){
      const needle=el('#indNeedle');if(needle)needle.style.left=(phase()*100)+'%';
    }else if(c.kind==='sequence'&&!c.ready&&performance.now()-c.start>2400){
      c.ready=true;
      const seq=el('#indSequence');if(seq)seq.innerHTML=c.seq.map(()=>'<b>?</b>').join('');
      for(const btn of body.querySelectorAll('[data-act="seq"]'))btn.disabled=false;
      el('#indSeqHint').textContent='接続 0 / '+c.seq.length;
    }
    requestAnimationFrame(updateCalibration);
  }
  function targetRound(c){
    c.target=20+Math.floor(Math.random()*61);c.value=50;c.width=Math.max(12,20-c.round*3);c.start=performance.now();
  }
  function beginCalibration(v){
    if(!v||v.bonus||v.job||buffered(v)||v.auto)return;
    const kind=['cutter','bender','winder','coater'].includes(v.type)?'align':['drill','lathe'].includes(v.type)?'timing':'sequence';
    calibration={id:k(v),kind,round:0,start:performance.now(),index:0,ready:false,seq:Array.from({length:v.type==='lab'?6:4},()=>Math.floor(Math.random()*4))};
    targetRound(calibration);calibrationUI();requestAnimationFrame(updateCalibration);
  }
  function finishCalibration(ok){
    const v=find(calibration.id);calibration=null;
    if(ok&&v){v.bonus=true;M.stats.calibrations++;persist('精密調整成功！ 次の加工で完成品が1個増える。');}
    else {message('調整範囲を外れた。もう一度挑戦できる。');render();}
  }
  function render(){
    if(!dialog.open)return;
    if(calibration)return;
    const titles={shop:'設備ショップ',build:'設備を買う',belts:'ベルトを買う',upgrades:'機械を強化する',orders:'注文・納品',flow:'生産工程',stations:'設備の状態',inventory:'持ち物',stock:'販売・倉庫',research:'技術研究',goals:'目標一覧',milestones:'実績',overview:'工場概要'};
    el('#industryTitle').textContent=titles[tab]||titles.shop;
    el('#industryBack').hidden=tab==='shop';
    const scroll=body.scrollTop, focus=document.activeElement?.dataset;
    for(const b of dialog.querySelectorAll('[data-tab]')){const active=b.dataset.tab===tab;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));}
    el('#industryWallet').textContent=price(state.coins)+' ・ 評判 '+M.rep;
    el('#industryFeedback').textContent=feedback;
    const view={overview,shop:shopPanel,belts:beltShop,flow:flowPanel,upgrades:upgradePanel,goals:goalList,build,stations,orders:contracts,inventory:inventoryPanel,stock,research:tech,milestones:achievements}[tab]||overview;
    const markup=view();if(markup===lastMarkup&&body.innerHTML){refreshGuideLights();return;}
    lastMarkup=markup;body.innerHTML=markup;body.scrollTop=scroll;refreshGuideLights();
    if(focus?.act){
      const next=[...body.querySelectorAll('[data-act]')].find(b=>b.dataset.act===focus.act&&b.dataset.id===focus.id&&b.dataset.n===focus.n);
      if(next&&!next.disabled)next.focus({preventScroll:true});
    }
  }
  function open(section='overview',id=''){
    if($('#bench').open)return;
    cancelGesture();keys.clear();resetStick();
    tab=section;selected=id||selected;calibration=null;feedback='';lastMarkup='';
    scrollKey='';
    if(!dialog.open)dialog.showModal();
    body.scrollTop=0;render();
  }
  function deleteMachine(v,recover=false){
    if(!v)return;
    if(!R.idle(v)){message('加工中・回収待ちの設備は撤去できない。先に加工と回収を終わらせてね。');return;}
    const name=T[v.type].name;
    let result;
    if(recover){
      if(!R.recoverMachine(M,v)){message('持ち物が満杯。');return;}
      result=name+' を持ち物へ回収 · ×'+R.spareCount(M,v.type);
    }else{
      const w=wallet(),refund=R.sellMachine(M,w,v);
      if(refund===null)return;
      sync(w);result=name+' を撤去 · ＋'+refund+' C 全額返金';
    }
    flights.delete(v);selected='';rebuild();persist(result);
  }
  function beginBuild(id){
    const t=T[id],held=R.spareCount(M,id);
    if(!t||owned()>=MAX_MACHINES||!held){notice('設備ショップで購入してから配置してね');return;}
    if(dialog.open)dialog.close();
    restoreShopView();mode('build');buildType=id;ui.placingMachine=true;$('#beltPicker').hidden=true;updateDirection();updateHint();notice(t.name+'：空いている床をタップ'+(held?'（持ち物から無料）':''));updateGuide();
  }
  function selectBelt(id){
    if(!beltRules.valid(id))return;
    if(dialog.open)dialog.close();
    restoreShopView();ui.beltType=id;$('#beltType').value=id;mode('build');
    updateDirection();updateHint();updateGuide();
  }
  function action(b){
    const a=b.dataset.act,id=b.dataset.id,n=b.dataset.n,v=find(id);
    if(a==='calcancel'){calibration=null;render();return;}
    if(a==='calhit'&&calibration){
      const c=calibration, current=c.kind==='align'?c.value:phase()*100;
      if(Math.abs(current-c.target)>(c.kind==='align'?3.5:c.width/2))return finishCalibration(false);
      c.round++;
      if(c.round>=3)return finishCalibration(true);
      targetRound(c);calibrationUI();return;
    }
    if(a==='seq'&&calibration?.kind==='sequence'&&calibration.ready){
      const c=calibration;if(Number(n)!==c.seq[c.index])return finishCalibration(false);
      c.index++;if(c.index>=c.seq.length)return finishCalibration(true);
      el('#indSeqHint').textContent='接続 '+c.index+' / '+c.seq.length;return;
    }
    if(calibration)return;
    if(a==='tab'){tab=id;lastMarkup='';body.scrollTop=0;render();return;}
    if(a==='toggleLocked'){showLocked=!showLocked;render();return;}
    if(a==='buyAndPlace'){
      const w=wallet();if(owned()>=MAX_MACHINES||!R.buySpare(M,w,id)){message('購入条件を確認してね。');return;}
      sync(w);persist(T[id].name+'を1台購入。好きな場所に設置しよう！');beginBuild(id);return;
    }
    if(a==='goalAction'){
      const g=goalCatalog().find(g=>g.id===id);
      if(g&&g.current<g.target){if(M.rep<g.unlock)orderGoal('評判を '+g.unlock+' まで上げよう！','この目標の解放条件。契約を納品して評判を増やそう。').run();else g.run();}
      return;
    }
    if(a==='goalFilter'){goalFilter=id;body.scrollTop=0;render();return;}
    if(a==='station'){selected=id;tab='stations';render();return;}
    if(a==='focusShop'){focusShop();return;}
    if(a==='upgradeModel'){const w=wallet();if(R.upgradeModel(M,w,id)){sync(w);gainFx(T[id].name+' Lv.'+R.level(M,id),null,null,'upgrade');gainSound();rebuild();persist(T[id].name+'全台が Lv.'+R.level(M,id)+' に強化！');}return;}
    if(a==='build'){beginBuild(id);return;}
    if(a==='selectBelt'){selectBelt(id);return;}
    if(a==='buyBelt'){
      if(beltRules.buy(state,id,Number(n)))persist(beltRules.types[id].name+' を'+n+'個購入');
      else message('コインまたは持ち物の上限を確認してね。');
      return;
    }
    if(a==='sellBelt'){
      const refund=beltRules.sellStock(state,id);
      if(refund!==null)persist(beltRules.types[id].name+' を返却 · ＋'+refund+' C');
      return;
    }
    if(a==='buyMachine'){
      const w=wallet();
      if(R.buySpare(M,w,id)){sync(w);gainFx(T[id].name+' +1',null,null,'upgrade');gainSound();persist(T[id].name+' を持ち物に購入');}
      else message('購入条件・コイン・持ち物の上限を確認してね。');
      return;
    }
    if(a==='sellSpare'){
      const w=wallet(),refund=R.sellSpare(M,w,id);
      if(refund!==null){sync(w);persist(T[id].name+' を返却 · ＋'+refund+' C');}
      return;
    }
    if(a==='reroll'){M.offers=[];R.fill(M);persist('注文一覧を更新');return;}
    if(a==='accept'){
      if(R.accept(M,Number(id)))persist('契約を受注した。倉庫の部品を集めよう。');
      return;
    }
    if(a==='cancel'){const i=M.active.findIndex(c=>c.id===Number(id));if(i>=0){M.active.splice(i,1);persist('契約を取り消した。');}return;}
    if(a==='deliver'){
      const w=wallet(),reward=R.deliver(M,w,Number(id));if(reward){sync(w);gainFx('納品 +'+reward+' C',null,null,'coin');gainSound();ping(760,.22,.04,'sine',1100);persist('契約納品完了！ ＋'+reward+' C・評判アップ');}return;
    }
    if(a==='sell'){
      const w=wallet(),earned=R.sell(M,w,id,Number(n));if(earned){sync(w);persist(I[id].name+'を販売 ＋'+earned+' C');}return;
    }
    if(a==='research'){
      const t=R.research[id];if(t&&!M.research[id]&&state.coins>=t.cost&&M.rep>=t.rep){state.coins-=t.cost;M.research[id]=true;persist(t.name+'を解放！');}return;
    }
    if(a==='claim'){
      const t=R.milestones.find(x=>x.id===id);if(t&&!M.claimed[id]&&t.check(M)){M.claimed[id]=true;state.coins+=t.reward;persist('実績達成！ ＋'+t.reward+' C');}return;
    }
    if(!v)return;
    if(a==='start'){
      const w=wallet();if(R.start(M,w,v)){sync(w);ping(340,.11);persist('材料を投入して加工開始。');}else message('材料・電力・摩耗状態を確認してね。');return;
    }
    if(a==='collect'){
      const w=wallet();if(R.collect(M,w,v)){sync(w);ping(620,.12);persist('完成品を倉庫に入れた。');}else message('倉庫が満杯。部品を販売するか倉庫を拡張してね。');return;
    }
    if(a==='calibrate'){beginCalibration(v);return;}
    if(a==='auto'&&M.research.logistics){v.auto=!v.auto;persist(v.auto?'自動搬送を開始':'自動搬送を停止');return;}
    if(a==='enabled'){v.enabled=!v.enabled;persist(v.enabled?'設備の稼働を許可':'設備を停止');return;}
    if(a==='priority'){v.priority=!v.priority;persist('電力優先度を変更');return;}
    if(a==='recipe'&&T[v.type].recipes?.includes(n)&&R.idle(v)){v.recipe=n;persist('生産品目を変更');return;}
    if(a==='repair'){
      const cost=R.repairCost(M,v);
      if(v.wear>0&&state.coins>=cost){state.coins-=cost;v.wear=0;M.stats.repairs++;persist('メンテナンス完了。');}return;
    }
    if(a==='returnStaged'){
      const w=wallet();if(R.returnStaged(M,w,v)){sync(w);persist('投入した材料を倉庫へ戻した。');}else message('倉庫の空きを確認してね。');return;
    }
    if(a==='rotate'&&(v.type==='feeder'||v.type==='press'||T[v.type].recipes)&&R.idle(v)){v.dir=(v.dir+1)%4;rebuild();persist('排出口の向きを変更');return;}
    if(a==='remove'){deleteMachine(v,false);return;}
    if(a==='recoverMachine'){deleteMachine(v,true);return;}
  }
  dialog.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b||b.disabled)return;
    if(b.dataset.tab){calibration=null;tab=b.dataset.tab;body.scrollTop=0;render();return;}
    if(b.dataset.act)action(b);
  });
  dialog.addEventListener('pointerdown',()=>{pointerDown=true;});
  window.addEventListener('pointerup',()=>{pointerDown=false;});
  window.addEventListener('pointercancel',()=>{pointerDown=false;});
  el('#industryClose').onclick=()=>{dialog.close();restoreShopView();};
  dialog.addEventListener('close',()=>{calibration=null;pointerDown=false;keys.clear();resetStick();save();refreshGuideLights();});
  el('#industryBack').onclick=()=>open('shop');
  industryOpenShop=()=>{const section=shopSection;shopSection='shop';if(activeGuide?.kind==='shop'&&activeGuide.tab==='build')shopTarget=activeGuide.id||'';open(section);};
  el('#openIndustry').onclick=industryOpenShop;
  const originalMode=mode, originalEdit=editCell, originalHint=updateHint, originalCellFromPoint=cellFromPoint;
  mode=function(name){buildType=null;ui.placingMachine=false;originalMode(name);labels.classList.toggle('ind-noclick',name!=='hand');};
  updateHint=function(){
    originalHint();
    if(buildType&&ui.mode==='build')el('#hint').textContent=T[buildType].name+' を配置'+(R.spareCount(M,buildType)?'（所持・無料）':'（'+T[buildType].cost+' C）')+'：空きマスをタップ';
    else if(ui.mode==='build'&&beltRules.stockCount(state,ui.beltType))el('#hint').textContent=beltRules.types[ui.beltType].name+' 所持 '+beltRules.stockCount(state,ui.beltType)+' 個 · 設置無料';
  };
  cellFromPoint=function(x,y){
    const hit=camera.plane(x,y,DECK),c=cellAt(hit[0],hit[2]);
    if(industryMachineAt(state,...c))return c;
    return originalCellFromPoint(x,y);
  };
  editCell=function(cell){
    if(!cell)return;
    const [x,z]=cell,v=industryMachineAt(state,x,z);
    if(ui.mode==='erase'&&v){deleteMachine(v,ui.erasePolicy==='recover');return;}
    if(ui.mode==='build'&&buildType){
      if(!R.spareCount(M,buildType)){notice('設備ショップで購入してね');return;}
      const t=T[buildType];
      if(!allowedCell(x,z)||v||state.belts.has(cellKey(x,z))){notice('ベルトや設備がない空きマスを選んでね');return;}
      const w=wallet(),result=R.installMachine(M,w,buildType,x,z,ui.dir);
      if(!result){notice('設置条件を満たしていない');return;}
      sync(w);selected=k(result.v);rebuild();mode('hand');
      ping(440,.15,.04,'triangle',250);persist(t.name+'を設置！ '+(result.cost?'−'+result.cost+' C':'持ち物から無料')+'。設備名をタップして操作。');return;
    }
    if(v){notice('設備があるマスにはベルトを置けない');return;}
    if(ui.mode==='build'&&(!state.belts.has(cellKey(x,z))||beltRules.info(state,cellKey(x,z)).type!==ui.beltType)&&!beltRules.stockCount(state,ui.beltType)){notice('設備ショップで'+beltRules.types[ui.beltType].name+'ベルトを購入してね');return;}
    originalEdit(cell);updateGuide();
  };
  const originalKeys=window.onkeydown;
  window.onkeydown=function(e){if(dialog.open)return;originalKeys?.(e);};
  function getPressTarget(b){
    const candidates=[];
    if(!state.press)candidates.push({x:PRESS[0],z:PRESS[1]});
    for(const v of M.machines)if(v.type==='press'&&!v.work&&supply.supplied.has(v))candidates.push(v);
    const reserved=[...flights.values()].map(f=>f.target.x+','+f.target.z);
    return candidates.filter(v=>!reserved.includes(v.x+','+v.z)&&!state.cans.some(c=>c!==b&&Math.hypot(c.p[0]-v.x,c.p[2]-v.z)<.45&&c.p[1]>.35)).sort((a,c)=>Math.hypot(b.p[0]-a.x,b.p[2]-a.z)-Math.hypot(b.p[0]-c.x,b.p[2]-c.z))[0];
  }
  function physicalStations(dt,held){
    for(const v of M.machines){
      if(!supply.supplied.has(v))continue;
      if(v.type==='press')continue;
      if(v.type==='feeder'){
        v.feed=Math.min(8,v.feed+dt*R.rate(M,v));
        const d=DIRECTIONS[v.dir],x=v.x+d[0]*.70,z=v.z+d[2]*.70;
        if(Math.abs(x)>WORLD_X+.28||Math.abs(z)>WORLD_Z+.25||v.feed<BASE_PROCESS_SECONDS||state.cans.length>=MAX_CANS+12||state.cans.some(b=>Math.hypot(b.p[0]-x,b.p[2]-z)<.5))continue;
        v.feed=0;
        const b=createCan(state,[x,.94,z],.45);b.v=[d[0]*.48,-.12,d[2]*.48];factoryEvent('feed');
      }else if(v.type==='drone'&&!flights.has(v)){
        v.feed+=dt;
        if(v.feed<Math.max(.6,1.8/R.rate(M,v)))continue;
        v.feed=0;
        const active=new Set([...flights.values()].map(f=>f.can));
        const b=state.cans.filter(c=>c!==held&&!active.has(c)&&!deckAt(state,c.p[0],c.p[2])&&c.p[1]<.4).sort((a,b)=>Math.hypot(a.p[0]-v.x,a.p[2]-v.z)-Math.hypot(b.p[0]-v.x,b.p[2]-v.z))[0];
        if(b){const target=getPressTarget(b);if(target)flights.set(v,{can:b,target,start:b.p.slice(),elapsed:0,duration:Math.max(1.2,Math.hypot(b.p[0]-target.x,b.p[2]-target.z)/2.8)/R.rate(M,v)});}
      }
    }
  }
  function moveFlights(dt,held){
    for(const [v,f] of flights){
      if(!M.machines.includes(v)||!supply.supplied.has(v)||!state.cans.includes(f.can)||f.can===held){flights.delete(v);continue;}
      f.elapsed+=dt;
      const t=Math.min(1,f.elapsed/f.duration),u=t*t*(3-2*t);
      f.can.p=[mix(f.start[0],f.target.x,u),mix(f.start[1],DECK+.57,u)+Math.sin(Math.PI*t)*1.25,mix(f.start[2],f.target.z,u)];
      f.can.v=[0,0,0];f.can.w=[0,0,0];
      if(t>=1){f.can.v[1]=-.1;flights.delete(v);dirty=true;}
    }
  }
  function stepPresses(s,dt,held,onEvent){
    const excluded=new Set([...flights.values()].map(f=>f.can));
    for(const v of M.machines){
      if(v.type!=='press'||!supply.supplied.has(v))continue;
      const before=v.pressCycle;
      v.pressCycle=advancePress(s,before,dt*PRESS_CYCLE/BASE_PROCESS_SECONDS*R.rate(M,v),v.x,v.z,onEvent);
      if(!v.pressCycle)v.pressCycle=takePressCan(s,v.x,v.z,held,onEvent,excluded);
      v.work=v.pressCycle?Math.max(.001,PRESS_CYCLE-v.pressCycle.time):0;
      if(before||v.pressCycle)dirty=true;
    }
  }
  function stepPhysicalProduction(s,dt,held,onEvent){
    const stations=new Map(M.machines.filter(v=>T[v.type].recipes).map(v=>[k(v),v]));
    for(const b of s.loosePlates){
      if(b===held||b.n<=0||b.p[1]<DECK-.02||b.p[1]>DECK+.18)continue;
      const v=stations.get(cellKey(...cellAt(b.p[0],b.p[2])));
      if(!v||!supply.supplied.has(v))continue;
      const taken=R.stage(M,v,b.kind,b.n);
      if(taken){b.n-=taken;dirty=true;}
    }
    if(s.loosePlates.some(b=>b.n<=0))s.loosePlates=s.loosePlates.filter(b=>b.n>0);
    const w=wallet();
    for(const v of stations.values()){
      if(R.stagedCount(v)>0&&R.start(M,w,v,true,true))dirty=true;
      if(!buffered(v))continue;
      v.outDelay=Math.max(0,(v.outDelay||0)-dt);
      if(v.outDelay>0)continue;
      const out=Object.keys(v.buffer).find(id=>v.buffer[id]>0);
      if(!out)continue;
      const d=outputDirection(v.x,v.z,v.dir),x=v.x+d[0]*.72,z=v.z+d[2]*.72;
      createLoosePlate(s,[x,DECK+.075,z],[d[0]*1.05,.08,d[2]*1.05],1,out);
      gainFx(I[out].name+' +1',v.x,v.z);gainSound();
      if(--v.buffer[out]<=0)delete v.buffer[out];
      v.outDelay=.18;dirty=true;
      if(!buffered(v))v.physicalOutput=false;
    }
    sync(w);
  }
  const baseStep=stepFactory;
  stepFactory=function(s,dt,held,onEvent){
    baseStep(s,dt,held,onEvent);
    moveFlights(dt,held);
    stepPresses(s,dt,held,onEvent);
    tickCarry+=dt;
    if(tickCarry>=.1){
      const delta=tickCarry;tickCarry=0;
      const w=wallet(),result=R.tick(M,w,delta,()=>true);
      supply=result.power;sync(w);physicalStations(delta,held);stepPhysicalProduction(s,delta,held,onEvent);
      if(result.changes||M.machines.some(v=>v.job||v.work))dirty=true;
    }
  };
  function machineMesh(m,v){
    const x=v.x,z=v.z,c=T[v.type].color;
    if(v.type==='press'){
      pressFrame(m,x,z);
      if(state.orders.counts[0])for(const side of [-1,1])m.beam([x-.55,.49,z+side*.47],[x-.24,.49,z+side*.34],.06,.08,paint.gold);
      return;
    }
    const B=(dx,y,dz,sz,col)=>m.box([x+dx,y,z+dz],sz,col);
    B(0,.11,0,[.92,.22,.91],paint.dark);
    B(0,.25,0,[.84,.08,.82],c);
    for(const a of [-.34,.34])for(const b of [-.34,.34])B(a,.05,b,[.12,.08,.12],paint.steel);
    if(v.type==='generator'){
      for(const a of [-.21,.21])m.tube([x+a,.36,z-.27],[x+a,.36,z+.27],.19,c,12);
      B(0,.69,0,[.72,.22,.74],paint.steel);B(0,.81,0,[.67,.05,.68],c);
      for(let a=-3;a<=3;a++)B(a*.09,.76,.38,[.042,.14,.035],paint.dark);
    }else if(v.type==='feeder'){
      B(0,.60,0,[.77,.61,.76],c);B(0,.99,0,[.9,.19,.89],paint.steel);
      B(0,1.11,0,[.74,.10,.72],paint.dark);
      const d=DIRECTIONS[v.dir];
      m.beam([x+d[0]*.26,.72,z+d[2]*.26],[x+d[0]*.66,.58,z+d[2]*.66],.14,.43,paint.metal);
      arrowMark(m,x,1.17,z,v.dir,.65,paint.gold);
    }else if(v.type==='drone'){
      B(0,.31,0,[.81,.09,.81],c);B(0,.37,0,[.65,.025,.65],paint.steel);
      for(const a of [-.29,.29])B(a,.39,0,[.045,.025,.66],paint.gold);
      for(const a of [-.29,.29])B(0,.39,a,[.66,.025,.045],paint.gold);
    }else{
      B(0,.41,0,[.83,.24,.80],c);B(0,.57,0,[.72,.07,.69],paint.metal);
      if(['electronic','assembler','robotics','lab'].includes(v.type)){
        B(-.23,.73,-.20,[.26,.32,.27],paint.steel);
        m.beam([x-.23,.88,z-.20],[x+.08,1.15,z-.08],.14,.15,c);
        B(.09,1.11,-.08,[.17,.18,.19],paint.gold);
        m.beam([x+.1,1.09,z-.08],[x+.27,.81,z+.1],.12,.12,c);
      }else if(v.type==='lathe'||v.type==='winder'){
        m.tube([x-.28,.75,z],[x+.28,.75,z],.17,paint.steel,14);
        m.tube([x-.29,.75,z],[x-.23,.75,z],.23,c,14);
      }else{
        for(const a of [-.29,.29])B(a,.87,-.23,[.11,.62,.14],c);
        B(0,1.15,-.20,[.76,.18,.36],c);
      }
      B(.30,.67,.28,[.18,.14,.18],paint.dark);B(.30,.75,.28,[.13,.025,.13],c);
    }
    for(let i=0;i<v.level;i++)B(-.31+i*.14,.293,.41,[.09,.032,.045],paint.gold);
  }
  function droneMesh(m,p,c,time){
    m.box(p,[.21,.08,.22],c);
    for(const dx of [-.16,.16])for(const dz of [-.16,.16]){
      m.beam(p,[p[0]+dx,p[1],p[2]+dz],.045,.045,paint.steel);
      m.tube([p[0]+dx,p[1],p[2]+dz],[p[0]+dx,p[1]+.05,p[2]+dz],.037,paint.dark,8);
      const a=time*35+dx;
      m.beam([p[0]+dx+Math.cos(a)*.10,p[1]+.06,p[2]+dz+Math.sin(a)*.10],[p[0]+dx-Math.cos(a)*.10,p[1]+.06,p[2]+dz-Math.sin(a)*.10],.015,.02,paint.metal);
    }
  }
  function shopMesh(m){
    const x=SHOP_X,z=SHOP_Z,B=(a,h,b,size,col)=>m.box([x+a,h,z+b],size,col);
    B(0,-.12,0,[2.8,.23,2.5],paint.steel);
    B(0,.12,0,[2.55,.24,2.18],'#b3bfaa');
    B(0,1.05,-.15,[2.4,1.70,1.84],'#527f70');
    B(0,1.98,-.08,[2.72,.24,2.22],'#dca458');
    B(0,2.13,-.08,[2.77,.09,2.24],'#f4c675');
    B(0,1.00,.80,[.65,1.45,.07],'#203e36');
    B(0,.24,1.02,[.82,.12,.39],paint.metal);
    for(const a of [-.78,.78]){
      B(a,1.17,.795,[.70,.76,.07],'#bce2c5');
      B(a,1.17,.85,[.045,.77,.035],'#36564a');
      B(a,1.17,.85,[.72,.045,.035],'#36564a');
    }
    for(let j=0;j<8;j++)B(-1.13+j*.323,1.74,.95,[.323,.14,.49],j%2?'#e7c384':'#487d6b');
    B(0,1.93,.95,[1.9,.26,.08],'#284d40');
    for(const a of [-1.09,1.09])B(a,.83,.98,[.10,1.46,.11],'#6d9380');
    B(-.88,.36,1.07,[.42,.37,.34],'#c49558');
    B(.90,.36,1.06,[.38,.37,.34],'#a6b8a5');
  }
  function portArrows(m,v){
    if(!T[v.type].recipes&&v.type!=='press')return;
    const d=outputDirection(v.x,v.z,v.dir),out=DIRECTIONS.indexOf(d);
    for(let i=0;i<4;i++){
      const f=DIRECTIONS[i];
      arrowMark(m,v.x+f[0]*.34,DECK+.025,v.z+f[2]*.34,i===out?i:(i+2)%4,.31,i===out?'#f6c46a':'#83db9c');
    }
  }
  const staticBase=staticYard,liveBase=liveYard;
  staticYard=function(s){
    const m=staticBase(s);shopMesh(m);for(const v of M.machines){machineMesh(m,v);portArrows(m,v);}return m;
  };
  liveYard=function(s,u,time){
    const m=liveBase(s,u,time);
    for(const v of M.machines){
      const x=v.x,z=v.z,supplied=supply.supplied.has(v),busy=!!v.job||v.work>0;
      const c=!v.enabled?'#929c95':!supplied?'#e06150':busy?'#79e5a3':'#d6b56c';
      if(v.type==='press'){pressMotion(m,x,z,v.pressCycle);continue;}
      m.box([x+.34,.44,z+.42],[.065,.065,.052],c);
      if(v.type==='drone'){
        const f=flights.get(v),p=f?[f.can.p[0],f.can.p[1]+.34,f.can.p[2]]:[x,.51,z];
        droneMesh(m,p,T[v.type].color,time);
      }else if(v.job){
        const progress=Math.max(0,Math.min(1,1-v.job.remaining/v.job.duration)),shift=Math.sin(time*6)*.15;
        const out=Object.keys(R.recipes[v.job.recipe].output)[0];
        m.box([x+shift,.635,z],[.30,.08,.26],I[out].color);
        if(v.type==='drill'||v.type==='cutter')m.tube([x+shift,.75,z],[x+shift,.96,z],.045,paint.steel,9);
        m.box([x-.35+progress*.35,.31,z+.47],[Math.max(.015,.70*progress),.035,.04],'#79e5a3');
      }else if(buffered(v)){
        const out=Object.keys(v.buffer)[0];if(I[out])m.box([x,.66,z],[.36,.10,.32],I[out].color);
      }
    }
    if(buildType&&u.hover&&u.mode==='build'){
      const [x,z]=u.hover,valid=allowedCell(x,z)&&!industryMachineAt(s,x,z)&&!s.belts.has(cellKey(x,z));
      const col=valid?T[buildType].color:'#fa795b';m.box([x,.07,z],[.87,.12,.87],col);
      m.box([x,.30,z],[.50,.36,.50],col);
    }
    return m;
  };
  function updateLabels(now){
    if(now-labelAt<85)return;
    labelAt=now;
    const shop=el('#industryDock'),pos=camera.screen([SHOP_X,2.23,SHOP_Z]);
    shop.style.transform='translate('+Math.round(pos[0])+'px,'+Math.round(pos[1])+'px) translate(-50%,-100%)';
    shop.style.visibility=pos[0]<-80||pos[0]>cv.clientWidth+80||pos[1]<-80||pos[1]>cv.clientHeight+80?'hidden':'visible';
    const ids=new Set(M.machines.map(k));
    for(const node of [...labels.children])if(!ids.has(node.dataset.id))node.remove();
    for(const v of M.machines){
      const id=k(v);let node=[...labels.children].find(n=>n.dataset.id===id);
      if(!node){
        node=document.createElement('button');node.type='button';node.className='ind-label';node.dataset.id=id;
        node.onclick=()=>open('stations',id);labels.append(node);
      }
      const [status,c]=machineInfo(v),height=v.type==='press'?1.99:v.type==='feeder'?1.29:v.type==='drone'?.65:1.34;
      const pos=camera.screen([v.x,height,v.z]);
      node.textContent=T[v.type].name+' · '+status;
      node.dataset.status=c;
      node.style.transform='translate('+Math.round(pos[0])+'px,'+Math.round(pos[1]-8)+'px) translate(-50%,-100%)';
      node.style.visibility=pos[0]<0||pos[0]>cv.clientWidth||pos[1]<0||pos[1]>cv.clientHeight?'hidden':'visible';
    }
  }
  let chipSignature='', guideSignature='', guideHandler=null;
  function updateChips(){
    const held=state.slots.filter(Boolean).length;
    const entries=[{kind:'can',id:'can',name:'空き缶',mark:'▥',n:held,color:'#efb575',selected:ui.mode==='hand'&&!ui.selectedMaterial&&held>0},{kind:'item',id:'plate',name:I.plate.name,mark:I.plate.icon,n:qty('plate'),color:I.plate.color,selected:ui.selectedMaterial==='plate'}];
    for(const [id,t] of Object.entries(beltRules.types)){
      const n=beltRules.stockCount(state,id);
      if(n)entries.push({kind:'belt',id,name:t.name+'ベルト',mark:t.mark,n,color:'#8ec5b8'});
    }
    for(const [id,t] of Object.entries(T)){
      const n=R.spareCount(M,id);
      if(n)entries.push({kind:'machine',id,name:t.name,mark:'▣',n,color:t.color});
    }
    for(const [id,t] of Object.entries(I)){
      if(id!=='plate'&&qty(id))entries.push({kind:'item',id,name:t.name,mark:t.icon,n:qty(id),color:t.color,selected:ui.selectedMaterial===id});
    }
    el('#heldCount').textContent='缶 '+held+'/'+state.slots.length;
    const sig=JSON.stringify(entries);
    if(sig===chipSignature)return;
    chipSignature=sig;
    const panel=el('#stockChips'),scroll=panel.scrollLeft;
    panel.innerHTML=entries.map(a=>'<button type="button" class="stockChip" data-kind="'+a.kind+'" data-id="'+a.id+'" style="--chip:'+a.color+'" aria-pressed="'+!!a.selected+'" title="'+a.name+' '+a.n+' 個"><i>'+a.mark+'</i><small>'+a.name+'</small><b>×'+fmt(a.n)+'</b></button>').join('');
    panel.scrollLeft=scroll;
  }
  industryRefreshInventory=updateChips;
  el('#stockChips').onclick=e=>{
    const b=e.target.closest('.stockChip');if(!b)return;
    if(b.dataset.kind==='can'){
      if(!state.slots.some(Boolean)){notice('空き缶をタップして拾おう！');return;}
      chooseSlot(state.slots.findIndex(Boolean));notice('床やプレス台をタップして缶を1個置く');
    }else if(b.dataset.kind==='belt')selectBelt(b.dataset.id);
    else if(b.dataset.kind==='machine')beginBuild(b.dataset.id);
    else if(b.dataset.kind==='item'&&qty(b.dataset.id)>0){mode('hand');ui.selectedMaterial=b.dataset.id;refreshWallet();updateHint();notice(I[b.dataset.id].name+'を1個置く場所をタップ');}
    else open('inventory');
  };
  el('#openInventory').onclick=()=>open('inventory');
  function handPress(){
    if(dialog.open)dialog.close();
    mode('hand');notice('空き缶をプレス台に入れよう。');
  }
  function focusObjects(points){
    if(!points.length)return;
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[2]);
    const span=Math.max(3,Math.max(...xs)-Math.min(...xs),Math.max(...zs)-Math.min(...zs));
    camera.x=(Math.min(...xs)+Math.max(...xs))/2;camera.z=(Math.min(...zs)+Math.max(...zs))/2;
    camera.zoom=Math.max(.35,Math.min(1.35,7/span));
    // Leave space for the goal card; do not prescribe any building location.
    resize();
    const task=el('.task')?.getBoundingClientRect?.();
    if(task&&cv.clientWidth-task.right>100){
      const available=cv.clientWidth-task.right-28;
      const screen=points.map(p=>camera.screen(p)),width=Math.max(...screen.map(p=>p[0]))-Math.min(...screen.map(p=>p[0]));
      if(width>available-30&&width>0){camera.zoom=Math.max(.35,camera.zoom*(available-30)/width);resize();}
      const center=(task.right+cv.clientWidth)/2;
      const projected=points.map(p=>camera.screen(p)[0]),shift=(center-(Math.min(...projected)+Math.max(...projected))/2)/camera.scale;
      camera.x-=camera.right[0]*shift;camera.z-=camera.right[2]*shift;
    }
    resize();
  }
  function guidePress(){
    handPress();
    const can=nearestCan(),target=pressTarget(can);
    focusObjects([can?.p,target?[target.x,DECK,target.z]:null].filter(Boolean));
  }
  function guidePickup(id){
    handPress();const b=nearestLoose(id);if(b)focusObjects([b.p]);
  }
  function nearestLoose(id){
    return state.loosePlates.filter(b=>b.kind===id&&b.n>0).sort((a,b)=>Math.hypot(a.p[0]-camera.x,a.p[2]-camera.z)-Math.hypot(b.p[0]-camera.x,b.p[2]-camera.z))[0];
  }
  function nearestCan(){
    return state.cans.filter(b=>b.p[1]<1.4).sort((a,b)=>Math.hypot(a.p[0]-PRESS[0],a.p[2]-PRESS[1])-Math.hypot(b.p[0]-PRESS[0],b.p[2]-PRESS[1]))[0];
  }
  function pressTarget(b){
    return getPressTarget(b||{p:[PRESS[0],DECK,PRESS[1]]});
  }
  const goal=(title,detail,label,run,progress=null,extra={})=>({title,detail,label,run,progress,...extra});
  const orderGoal=(title='契約を受注しよう！',detail='取引先の注文を選んで納品すると、コインと評判が増える。')=>goal(title,detail,'契約を開く',()=>open('orders'),null,{
    guide:{kind:'dialog',tab:'orders',act:'accept'},short:'注文を選んで「受注する」。',
    steps:['契約画面を開く。','作れそうな製品の「受注する」を押す。','必要数がそろったら納品。'],
    why:'評判を上げると、新しい設備・研究が解放される。'
  });
  function contractGoal(c,deliver=false){
    const name=I[c.item].name,have=qty(c.item),unit=c.item==='plate'?'枚':'個';
    return goal(name+'を'+c.qty+unit+(deliver?'納品しよう！':'の契約を受注しよう！'),
      '必要 '+c.qty+unit+' ／ 在庫 '+have+unit+'。報酬 '+c.reward+' C・評判 +'+c.rep+'。',
      deliver?'納品画面へ':'契約画面へ',()=>open('orders'),[have,c.qty,'納品用在庫'],{
        guide:{kind:'dialog',tab:'orders',act:deliver?'deliver':'accept',id:String(c.id)},short:deliver?'光る「契約品を納品」を押す。':'光る「受注する」を押す。',
        steps:deliver?['契約画面を開く。','契約 #'+c.id+' の「契約品を納品」を押す。']:['工場経営 → 契約を開く。','契約 #'+c.id+'（'+name+' ×'+c.qty+'）の「受注する」を押す。','不足分を作って納品する。'],
        why:'早期納品ならさらに '+c.bonus+' C。評判を上げて次の設備を解放しよう。'
      });
  }
  function plateGoal(n=1){
    const count=Math.max(1,n),have=qty('plate'),target=have+count,remaining=Math.max(0,count-loosePlateCount(state));
    const collectOnly=!remaining&&loosePlateCount(state)>0;
    return goal('アルミ板を'+target+'枚そろえよう！','持ち物 '+have+'/'+target+'枚。'+(remaining?' あと'+remaining+'枚作る。':' 生産済み。'),'作業場所を見る',collectOnly?()=>guidePickup('plate'):guidePress,[have,target,'材料の準備'],{
      guide:collectOnly?{kind:'pickup',item:'plate'}:{kind:'press'},short:collectOnly?'銀色の板をタップして回収。':'空き缶をプレス台へドラッグ。',
      steps:remaining?['つかむモードで空き缶をプレス台にドラッグ。','手を離すと圧縮され、後ろからアルミ板が出る。','板をタップして持ち物に入れる。']:['アルミ板の在庫をそろえると、加工・納品を開始できる。'],
      why:'アルミ板はほとんどの部品の原料。新しく1枚作るごとに5 Cを獲得。'
    });
  }
  function earnGoal(cost,forName='設備'){
    const shortage=Math.max(0,cost-state.coins),count=Math.ceil(shortage/5);
    return goal(forName+'の資金を集めよう！','必要 '+cost+' C ／ 所持 '+state.coins+' C ／ あと '+shortage+' C。','作業場所を見る',guidePress,[state.coins,cost,'購入・作業資金'],{
      guide:{kind:'press'},short:'空き缶をプレス台に入れて稼ぐ。',
      steps:['空き缶をプレス台に入れてアルミ板を作る。','1枚につき5 C。生産だけならあと'+count+'枚が目安。','余った材料の販売や契約納品でも稼げる。'],
      why:'必要額に達すると、'+forName+'の購入・作業に進める。'
    });
  }
  function buildGoal(id){
    const t=T[id],held=R.spareCount(M,id);
    if(!held&&M.rep<t.rep)return {...orderGoal('評判を'+t.rep+'まで上げよう！',t.name+'の解放条件。現在 '+M.rep+' ／ あと '+(t.rep-M.rep)+'。'),progress:[M.rep,t.rep,'評判'],why:t.name+'が購入できるようになる。'};
    if(!held&&state.coins<t.cost)return earnGoal(t.cost,t.name);
    if(owned()>=MAX_MACHINES)return goal('設備の設置枠を空けよう！','設置上限 '+MAX_MACHINES+' 台に達している。','稼働管理',()=>open('stations'),null,{steps:['使っていない設備を選ぶ。','「持ち物へ回収」または「撤去・全額返金」。'],why:'新しい設備を自由な場所に設置できる。'});
    const use=t.info||t.recipes.map(rid=>names(R.recipes[rid].input)+' → '+names(R.recipes[rid].output)).join(' ／ ');
    const available=supply.capacity-supply.used;
    const powerNote=t.power>available?' 設置後に電力が不足する可能性あり。補助発電機や停止設定で調整。':'';
    return goal(t.name+'を1台'+(held?'設置しよう！':'買おう！'),held?'持ち物に'+held+'台ある。設置無料。':'価格 '+t.cost+' C ／ 所持 '+state.coins+' C。必要電力 '+t.power+' kW。'+powerNote,held?'設置する':'お店へ移動',held?()=>beginBuild(id):()=>focusShop('build',id),held?null:[state.coins,t.cost,'購入資金'],{
      guide:held?{kind:'inventory',item:id,stockKind:'machine'}:{kind:'shop',tab:'build',act:'buyAndPlace',id},short:held?'持ち物の'+t.name+'を選ぶ。':'設備ショップで'+t.name+'を買う。',
      steps:held?['持ち物バーで'+t.name+'を選ぶ。','好きな空きマスをタップして設置。']:['右端の設備ショップをタップ。','「'+t.name+'」の購入して配置を押す。','好きな空きマスをタップ。'],
      why:use,
      follow:t.recipes?'緑の入口にベルトをつなぎ、黄色の出口から完成品を運ぶ。':id==='generator'?'電力容量が14 kW増え、ほかの設備を動かせる。':'自由なベルトラインにつなげて稼働させる。'
    });
  }
  function produceGoal(id,n,seen=new Set()){
    if(id==='plate')return plateGoal(Math.max(1,n-qty(id)));
    const missing=Math.max(1,n-qty(id));
    if(seen.has(id))return orderGoal();
    seen.add(id);
    const candidates=Object.entries(R.recipes).filter(([,r])=>r.output[id]);
    const pair=candidates.find(([rid])=>M.machines.some(v=>v.recipe===rid))||candidates[0];
    if(!pair)return orderGoal();
    const [rid,r]=pair,type=Object.keys(T).find(k=>T[k].recipes?.includes(rid));
    const producing=M.machines.filter(v=>v.recipe===rid),name=I[id].name;
    const follow='次の目的：'+name+'を'+n+'個そろえる（現在 '+qty(id)+'個）。';
    const finished=producing.find(v=>v.buffer[id]);
    const flow=names(r.input)+' → '+T[type].name+' → '+names(r.output);
    if(finished)return goal(name+'を'+n+'個そろえよう！','完成品を排出中。','作業場所を見る',()=>{handPress();focusObjects([[finished.x,DECK,finished.z]]);},[qty(id),n,'必要な部品'],{guide:{kind:'wait',station:k(finished)},short:'出口から完成品が出るまで待つ。',flow,steps:['排出口にベルトをつなげば次の工程へ搬送できる。','納品・販売に使う場合は完成品をタップして回収。'],why:follow});
    const loose=state.loosePlates.filter(b=>b.kind===id).reduce((a,b)=>a+b.n,0);
    if(loose>=missing)return goal(name+'を'+n+'個そろえよう！','工場内に必要数の完成品がある。','作業場所を見る',()=>guidePickup(id),[qty(id),n,'必要な部品'],{guide:{kind:'pickup',item:id},short:'光る'+name+'をタップして回収。',flow,steps:['完成品を次の機械へ運ぶか、契約用ならタップで倉庫に入れる。'],why:follow});
    if(!producing.length){
      const switchable=M.machines.find(v=>v.type===type&&R.idle(v));
      if(switchable)return goal(T[type].name+'の生産品目を切り替えよう！','「'+r.name+'」を選択。','設備を開く',()=>open('stations',k(switchable)),null,{guide:{kind:'dialog',tab:'stations',station:k(switchable),act:'recipe',id:k(switchable),n:rid},short:'「'+r.name+'」を選ぶ。',steps:['設備名をタップ。','生産品目「'+r.name+'」を押す。'],why:follow});
      if(type){const g=buildGoal(type);return {...g,flow:g.flow||flow,follow:g.follow?g.follow+' '+follow:follow};}
      return orderGoal();
    }
    const v=producing.find(v=>!v.job&&!buffered(v)&&v.enabled&&supply.supplied.has(v)&&v.wear<100)||producing[0];
    const station=T[v.type].name;
    if(v.job&&supply.supplied.has(v))return goal(name+'を加工中！','残り '+Math.ceil(v.job.remaining)+' 秒。','加工状況',()=>open('stations',k(v)),[v.job.duration-v.job.remaining,v.job.duration,'加工時間（秒）'],{guide:{kind:'wait',station:k(v)},short:'加工中。完成品が出るまで待つ。',steps:['加工が終わるまで次の材料を用意。','完成品は排出口から落ちる。次の工程にベルトで運ぶかタップで回収。'],why:follow});
    if(!v.enabled)return goal(station+'を稼働させよう！','設備が停止している。','設備を開く',()=>open('stations',k(v)),null,{guide:{kind:'dialog',tab:'stations',station:k(v),act:'enabled',id:k(v)},short:'「設備を稼働」を押す。',steps:['設備名をタップ。','「設備を稼働」を押す。'],why:follow});
    if(!supply.supplied.has(v)){
      if(R.spareCount(M,'generator')||state.coins>=T.generator.cost)return {...buildGoal('generator'),follow:'電力を確保して'+station+'を稼働させる。'+follow};
      return goal('電力不足を解消しよう！','使用 '+supply.used+'/'+supply.capacity+' kW。'+station+'に'+R.need(v)+' kW必要。','電力管理',()=>open('stations',k(v)),null,{guide:{kind:'dialog',tab:'stations',station:k(v),act:'priority',id:k(v)},short:'電力の優先度や稼働設備を調整。',steps:['不要な設備の「設備を停止」を押す。','または'+station+'の電力優先を「高」にする。','資金65 Cがあれば補助発電機も購入できる。'],why:follow});
    }
    if(v.wear>=100)return state.coins<R.repairCost(M,v)?earnGoal(R.repairCost(M,v),station+'の修理'):goal(station+'を修理しよう！','摩耗100%。修理費 '+R.repairCost(M,v)+' C。','修理画面へ',()=>open('stations',k(v)),null,{guide:{kind:'dialog',tab:'stations',station:k(v),act:'repair',id:k(v)},short:'光る「修理」を押す。',steps:['設備名をタップ。','「修理」を押して摩耗を0%に戻す。'],why:follow});
    const materials=Object.entries(r.input).map(([key,count])=>({name:I[key].name,have:(v.staged?.[key]||0)+qty(key),need:count,loose:state.loosePlates.filter(b=>b.kind===key).reduce((a,b)=>a+b.n,0)}));
    for(const [input,count] of Object.entries(R.remainingInputs(v))){
      const accessible=qty(input)+state.loosePlates.filter(b=>b.kind===input).reduce((a,b)=>a+b.n,0);
      if(accessible<count){
        const g=produceGoal(input,count,seen);
        return {...g,follow:g.follow?g.follow+' '+follow:follow};
      }
    }
    const per=r.output[id],batches=Math.ceil(missing/per),warehouseReady=R.canStart(M,wallet(),v);
    const firstMissing=Object.entries(R.remainingInputs(v)).find(([key,n])=>n>0&&qty(key)<n);
    const instruction=warehouseReady?'「倉庫から投入して加工」を押す。':firstMissing?'工場にある'+I[firstMissing[0]].name+'を'+station+'までドラッグする。':'緑の入口へベルトで材料を運ぶ。';
    return goal(name+'をあと'+missing+'個作ろう！',station+'で1回'+per+'個生産。目安'+batches+'回、1回約'+(r.seconds/R.rate(M,v)).toFixed(1)+'秒。',warehouseReady?station+'を開く':'工場で材料を運ぶ',warehouseReady?()=>open('stations',k(v)):()=>{handPress();const b=firstMissing&&state.loosePlates.find(b=>b.kind===firstMissing[0]);camera.x=(v.x+(b?b.p[0]:v.x))/2;camera.z=(v.z+(b?b.p[2]:v.z))/2;camera.zoom=1.0;resize();},[qty(id),n,'必要な部品'],{
      guide:warehouseReady?{kind:'dialog',tab:'stations',station:k(v),act:'start',id:k(v)}:{kind:'feed',station:k(v),item:firstMissing?.[0]},short:warehouseReady?'「倉庫から投入して加工」を押す。':firstMissing?I[firstMissing[0]].name+'を'+station+'へドラッグ。':'材料を機械の入口へ運ぶ。',
      flow,materials,steps:[instruction,'材料がそろうと自動加工（約'+(r.seconds/R.rate(M,v)).toFixed(1)+'秒）。','出口から出た完成品を回収するか、次の機械へ。'],
      why:'必要な部品をためて、契約や上位製品の組み立てに使う。'
    });
  }
  let goalFilter='all';
  function researchGoal(id){
    const t=R.research[id];
    if(M.rep<t.rep)return orderGoal('評判を '+t.rep+' まで上げよう！',t.name+' の解放に必要な評判。');
    if(state.coins<t.cost)return earnGoal(t.cost,t.name);
    return goal(t.name+'を研究しよう！','必要 '+t.cost+' C ／ 所持 '+state.coins+' C。','研究所へ',()=>open('research'),[state.coins,t.cost,'研究資金'],{guide:{kind:'dialog',tab:'research',act:'research',id},short:'光る「研究する」を押す。',steps:['研究画面を開く。','「'+t.name+'」の「研究する」を押す。'],why:t.info});
  }
  function buyMachineGoal(id,n){
    const t=T[id],current=M.machines.filter(v=>v.type===id).length+R.spareCount(M,id),count=Math.max(1,n-current);
    if(M.rep<t.rep)return orderGoal('評判を '+t.rep+' まで上げよう！',t.name+' の購入に必要な評判。');
    if(state.coins<t.cost)return earnGoal(t.cost,t.name);
    return goal(t.name+' をあと '+count+' 台買おう！','1台 '+t.cost+' C。持ち物に購入してから好きな位置に設置できる。','設備購入を開く',focusShop);
  }
  function beltGoal(id,n){
    const t=beltRules.types[id];
    const held=beltRules.stockCount(state,id);
    const placed=[...state.belts.keys()].filter(k=>beltRules.info(state,k).type===id).length;
    const count=Math.max(1,n-held-placed),cost=count*t.cost;
    if(state.coins<cost)return earnGoal(cost,t.name+'ベルト');
    return goal(t.name+'ベルトを '+count+' 個買おう！','1個 '+t.cost+' C、合計 '+cost+' C。好きな場所に設置できる。','ショップの場所を見る',focusShop);
  }
  function goalCatalog(){
    const list=[];
    const G=(group,id,title,current,target,detail,run,unlock=0)=>{
      list.push({group,id,title,current:Math.max(0,Number(current)||0),target,detail,run,unlock});
    };
    const B='01 はじめの工場',L='02 ベルト・搬送ライン',E='03 設備投資',P='04 部品の生産',C='05 契約・販売',A='06 自動化・研究・整備';
    const openTab=tab=>()=>open(tab);
    const machineCount=id=>M.machines.filter(v=>v.type===id).length+R.spareCount(M,id);
    const beltCount=id=>[...state.belts.keys()].filter(k=>beltRules.info(state,k).type===id).length+beltRules.stockCount(state,id);
    for(const n of [1,5,20,100,500])G(B,'plate-'+n,'アルミ板を '+n+' 枚作ろう！',state.plates,n,'缶をプレス台に投入。1枚で5 C。',handPress);
    for(const n of [2,4,6])G(B,'slots-'+n,'空き缶の収納上限を '+n+' 個に増やそう！',state.slots.length,n,'持ち物バーの＋から収納上限を増やす。',()=>{if(dialog.open)dialog.close();mode('hand');notice('持ち物バーの「＋」で缶の収納上限を増やそう！');});
    for(let j=0;j<recipes.length;j++)G(B,'old-order-'+j,recipes[j].name+' を1個納品しよう！',state.orders.counts[j]||0,1,'手加工台で切断・曲げ・リベット加工。報酬 '+recipes[j].reward+' C。',()=>{if(dialog.open)dialog.close();openBench();});
    for(const n of [5,10,20])G(L,'belt-straight-'+n,'直線ベルトを '+n+' 個そろえよう！',beltCount('straight'),n,'1個2 C。持ち物と設置済みの合計。自由にレイアウト。',()=>beltGoal('straight',n).run());
    for(const id of Object.keys(beltRules.types).filter(id=>id!=='straight')){
      const b=beltRules.types[id];
      G(L,'belt-'+id,b.name+'ベルトを1個買おう！',beltCount(id),1,'価格 '+b.cost+' C。設置する位置・向きは自由。',()=>beltGoal(id,1).run());
    }
    for(const n of [10,20,35])G(L,'belt-installed-'+n,'ベルトを '+n+' 個設置しよう！',state.belts.size,n,'直線・カーブ・分岐・合流を自由に組み合わせる。',()=>selectBelt('straight'));
    for(const [id,t] of Object.entries(T)){
      G(E,'machine-'+id,t.name+' を1台買おう！',machineCount(id),1,'価格 '+t.cost+' C。'+(t.info||'設置すると新しい部品を作れる。'),()=>buyMachineGoal(id,1).run(),t.rep);
    }
    for(const id of ['press','cutter','generator','drone']){
      const t=T[id];G(E,'second-'+id,t.name+' を2台そろえよう！',machineCount(id),2,'複数台で生産・搬送能力を上げる。1台 '+t.cost+' C。',()=>buyMachineGoal(id,2).run(),t.rep);
    }
    for(const n of [5,10,20,40])G(E,'installed-'+n,'追加設備を '+n+' 台稼働させよう！',M.machines.filter(v=>v.enabled).length,n,'工場内に設置して稼働状態にする。',openTab('build'));
    const cap=supply.capacity;
    for(const n of [23,37,51])G(E,'power-'+n,'発電容量を '+n+' kW に増やそう！',cap,n,'補助発電機を購入・強化すると電力容量が増える。',()=>buildGoal('generator').run());
    const production=[['strip',2,10,50],['drilled',1,10,30],['frame',1,10,30],['wire',2,10,50],['gear',2,10,30],['panel',2,10,30],['circuit',1,5,20],['motor',1,5,10],['robot',1,5,10],['turbine',1,3,10],['core',1,3,5]];
    for(const [id,...targets] of production){
      const rid=Object.keys(R.recipes).find(r=>R.recipes[r].output[id]),r=R.recipes[rid];
      const type=Object.keys(T).find(t=>T[t].recipes?.includes(rid)),made=M.stats.produced[id]||0;
      for(const n of targets)G(P,'produce-'+id+'-'+n,I[id].name+' を '+n+' 個作ろう！',made,n,T[type].name+'：'+names(r.input)+' → '+names(r.output)+'。累計生産数。',()=>produceGoal(id,qty(id)+Math.max(1,n-made)).run(),T[type].rep);
    }
    for(const n of [1,3,5,10,25,50])G(C,'contracts-'+n,'契約を '+n+' 件納品しよう！',M.stats.contracts,n,'工場経営の「契約」から受注し、必要数を納品。',openTab('orders'));
    for(const n of [2,4,8,12,20,35,60])G(C,'rep-'+n,'評判を '+n+' まで上げよう！',M.rep,n,'納品で評判を上げ、上位設備と研究を解放する。',openTab('orders'));
    for(const n of [100,500,1000,5000])G(C,'revenue-'+n,'市場で累計 '+n+' C 稼ごう！',M.stats.marketRevenue,n,'余った部品を倉庫・市場で売る。',openTab('stock'));
    for(const [id,n] of [['plate',10],['strip',10],['gear',10],['circuit',5],['motor',5],['robot',3],['turbine',3],['core',2]]){
      const rid=Object.keys(R.recipes).find(r=>R.recipes[r].output[id]),type=Object.keys(T).find(t=>T[t].recipes?.includes(rid));
      G(C,'ship-'+id,I[id].name+' を契約で '+n+' 個納品しよう！',M.stats.shipped[id]||0,n,'対象製品の注文を受注して納品する。',openTab('orders'),type?T[type].rep:0);
    }
    for(const [id,t] of Object.entries(R.research))G(A,'tech-'+id,t.name+' を研究しよう！',Number(!!M.research[id]),1,'価格 '+t.cost+' C。'+t.info,()=>researchGoal(id).run(),t.rep);
    for(const n of [1,3,5,10])G(A,'auto-machines-'+n,'加工機 '+n+' 台を自動化しよう！',M.machines.filter(v=>v.auto).length,n,'自動搬送ネットワークを研究し、稼働管理で自動搬送をON。',()=>M.research.logistics?open('stations'):researchGoal('logistics').run());
    for(const n of [10,50,100,500])G(A,'auto-cycles-'+n,'自動加工を '+n+' 回完了しよう！',M.stats.autoCycles,n,'加工機のベルトで材料を供給、または倉庫自動投入をON。',()=>M.research.logistics?open('stations'):researchGoal('logistics').run());
    for(const n of [2,3,5])G(A,'level-'+n,'設備をLv.'+n+' まで強化しよう！',Math.max(1,...M.machines.map(v=>v.level),...M.spares.map(v=>v.level)),n,'稼働管理から設備を強化。Lv.4以上は精密制御を研究。',()=>n>3&&!M.research.precision?researchGoal('precision').run():open('stations'));
    for(const n of [1,3,10])G(A,'calibration-'+n,'精密調整に '+n+' 回成功しよう！',M.stats.calibrations,n,'加工機の精密調整を手動で成功させると、次の生産が1個増える。',openTab('stations'));
    for(const n of [1,5,20])G(A,'repair-'+n,'設備を '+n+' 回修理しよう！',M.stats.repairs,n,'摩耗した設備を稼働管理で修理する。',openTab('stations'));
    for(const n of [5,15,30])G(A,'upgrade-'+n,'設備を累計 '+n+' 回強化しよう！',M.stats.upgrades,n,'複数の設備に投資して性能を伸ばす。',openTab('stations'));
    for(const n of [25,100,500,1000])G(A,'cycles-'+n,'加工を累計 '+n+' 回完了しよう！',M.stats.cycles,n,'加工機を稼働させて製品を量産する。',openTab('stations'));
    for(const n of [3,6,9])G(A,'claims-'+n,'実績報酬を '+n+' 件受け取ろう！',R.milestones.filter(a=>M.claimed[a.id]).length,n,'実績画面で達成報酬を受け取る。',openTab('milestones'));
    return list;
  }
  function goalList(){
    const all=goalCatalog(),done=all.filter(g=>g.current>=g.target).length;
    const current=nextGoal();
    const selected=all.filter(g=>goalFilter==='all'||(goalFilter==='todo'&&g.current<g.target&&M.rep>=g.unlock)||(goalFilter==='done'&&g.current>=g.target)||(goalFilter==='locked'&&g.current<g.target&&M.rep<g.unlock));
    const groups=[...new Set(selected.map(g=>g.group))];
    const boostList=block('達成ボーナス','各目標の報酬は一度だけ自動加算。設置場所の指定はない。','<div class="ind-cards">'+R.boosts.map(a=>{const done=!!M.boostClaims[a.id],n=a.get(M,state);return '<article class="ind-card"><div class="ind-line"><b>'+a.task+'</b>'+pill(done?'獲得済み':'+'+a.reward+' C',done?'good':'warn')+'</div>'+bar(n/a.target*100)+'<small>'+fmt(Math.min(n,a.target))+' / '+fmt(a.target)+'</small></article>';}).join('')+'</div>');
    return boostList+'<div class="ind-hero"><small>FACTORY GOALS / 目標一覧</small><h2>'+done+' / '+all.length+' 達成</h2><p>次のおすすめ：'+current.title+'</p><p>'+current.detail+'</p>'+bar(done/all.length*100)+'<p>目標は自由に選べる。設置場所の指定はないよ。所持数・設置数などの現在値を使う目標は、売却や回収で未達成に戻る場合がある。</p></div>'+
    '<div class="ind-row">'+[['all','すべて'],['todo','挑戦できる'],['done','達成済み'],['locked','解放前']].map(([id,t])=>button(t,'goalFilter',id,false,goalFilter===id?'primary':'')).join('')+'</div>'+
    groups.map(group=>'<section class="goal-section"><h3>'+group+'</h3><div class="goal-grid">'+selected.filter(g=>g.group===group).map(g=>{
      const done=g.current>=g.target,locked=!done&&M.rep<g.unlock;
      return '<article class="goal-card '+(done?'done':'')+'"><div class="ind-line"><h4>'+g.title+'</h4>'+pill(done?'達成':locked?'評判 '+g.unlock+' で解放':'進行中',done?'good':locked?'muted':'warn')+'</div><p>'+g.detail+'</p><div class="goal-progress">'+fmt(Math.min(g.current,g.target))+' / '+fmt(g.target)+'</div>'+bar(g.current/g.target*100)+(done?'':button(locked?'解放条件を確認':'挑戦する','goalAction',g.id,false,locked?'':'primary'))+'</article>';
    }).join('')+'</div></section>').join('')+(groups.length?'':'<p class="ind-muted">該当する目標はありません。</p>');
  }
  function nextGoal(){
    const ready=M.active.find(c=>qty(c.item)>=c.qty);
    if(ready)return contractGoal(ready,true);
    if(M.active.length){
      const c=M.active[0],g=produceGoal(c.item,c.qty);
      if(!g.progress)g.progress=[qty(c.item),c.qty,I[c.item].name+'の納品準備'];
      g.plan='受注中：'+I[c.item].name+' '+qty(c.item)+'/'+c.qty+' ・ 報酬 '+c.reward+' C / 評判 +'+c.rep;
      return g;
    }
    if(M.rep<2){
      if(!state.plates)return goal('アルミ板を1枚作ろう！','最初の資金を稼ぐ。空き缶1個 → アルミ板1枚・5 C。','作業場所を見る',guidePress,[0,1,'生産数'],{guide:{kind:'press'},short:'空き缶をプレス台へドラッグ。',steps:['「つかむ」を選び、床の空き缶をドラッグ。','プレス台の上で手を離す。','圧縮されると5 Cが入り、板が後ろに出る。'],why:'まず資金を稼いで設備やベルトを買えるようにする。',follow:'合計3枚で切断機の購入資金がそろう。'});
      if(state.plates<3&&!M.active.length)return goal('アルミ板をあと'+(3-state.plates)+'枚作ろう！','合計3枚を目指す。あと'+(3-state.plates)*5+' Cの生産報酬。','作業場所を見る',guidePress,[state.plates,3,'生産数'],{guide:{kind:'press'},short:'空き缶をプレス台へドラッグ。',steps:['空き缶をプレス台へ運ぶ。','圧縮された板は後ろに出る。'],why:'最初の契約の材料と資金を準備する。',follow:'切断機を購入し、切断材の生産を始める。'});
      if(!M.stats.produced.strip){
        const cutter=M.machines.find(v=>v.type==='cutter');
        if(!cutter)return buildGoal('cutter');
        return produceGoal('strip',2);
      }
      const c=M.offers.find(c=>c.item==='plate');
      return c?contractGoal(c):orderGoal('アルミ板の契約を受注しよう！','契約画面からアルミ板の注文を選ぶ。');
    }
    const finished=null;
    if(finished){const [id,n]=Object.entries(finished.buffer).find(([,n])=>n);return goal(I[id].name+'を'+n+'個受け取ろう！','完成品が'+T[finished.type].name+'に残っている。','回収画面へ',()=>open('stations',k(finished)),null,{steps:['設備名をタップ。','「完成品を回収」を押す。'],why:'倉庫に入れると販売・納品・次の加工に使える。'});}
    if(!M.machines.some(v=>v.type==='cutter')&&!(M.stats.produced.strip||0))return buildGoal('cutter');
    const unlocks=[[2,'strip'],[2,'drilled'],[3,'wire'],[4,'gear'],[5,'frame'],[5,'panel'],[8,'circuit'],[8,'motor'],[12,'robot'],[12,'turbine'],[20,'core']];
    if(M.stats.cycles>=2&&!M.research.logistics&&state.coins>=R.research.logistics.cost)
      return researchGoal('logistics');
    const pending=unlocks.find(([rep,id])=>M.rep>=rep&&!M.stats.produced[id]&&!qty(id));
    if(pending)return produceGoal(pending[1],1);
    const milestone=R.milestones.find(a=>!M.claimed[a.id]&&a.check(M));
    if(milestone)return goal('実績報酬を受け取ろう！',milestone.name+' 達成！ ＋'+milestone.reward+' C','実績を開く',()=>open('milestones'),null,{guide:{kind:'dialog',tab:'milestones',act:'claim',id:milestone.id},short:'光る「報酬を受け取る」を押す。',steps:['実績画面を開く。','「報酬を受け取る」を押す。'],why:'追加資金を設備や研究に投資できる。'});
    if(M.research.logistics&&M.stats.cycles>=2&&!M.machines.some(v=>v.auto)&&M.machines.some(v=>T[v.type].recipes)){
      const station=M.machines.find(v=>T[v.type].recipes);
      return goal('加工機1台を自動化しよう！','自動搬送ネットワークは研究済み。','設備を開く',()=>open('stations',k(station)),null,{guide:{kind:'dialog',tab:'stations',station:k(station),act:'auto',id:k(station)},short:'光る「OFF → ON」を押す。',steps:['加工機の名前をタップ。','「自動搬送」をONにする。','倉庫に必要な材料を用意する。'],why:'倉庫から不足材料を自動投入できる。完成品は排出口から出る。'});
    }
    const nextTech=['warehouse','precision','maintenance','grid'].find(id=>!M.research[id]&&M.rep>=R.research[id].rep&&state.coins>=R.research[id].cost);
    if(nextTech)return researchGoal(nextTech);
    const c=M.offers.find(c=>qty(c.item)>=c.qty);
    if(c)return contractGoal(c);
    return orderGoal('次の契約を受注しよう！','高い評判で新設備を解放。目標一覧から好きな課題にも挑戦できる。');
  }
  function updateGuide(){
    const loose=state.loosePlates.reduce((a,b)=>a+b.n,0),warning=el('#loosePlateNotice');
    const msg=loose?'⚠ 工場内に材料・完成品が'+fmt(loose)+'個あるよ。':'';
    if(warning.textContent!==msg)warning.textContent=msg;
    warning.hidden=!loose;
    let g=nextGoal();
    if(ui.mode==='build'){
      const title=buildType?T[buildType].name+'を設置しよう！':beltRules.types[ui.beltType].name+'ベルトを設置しよう！';
      const count=buildType?R.spareCount(M,buildType):beltRules.stockCount(state,ui.beltType);
      if(count)g=goal(title,'所持 '+count+' 個・設置無料。回転ボタンで向きを変更。','設置を終了',()=>{mode('hand');updateGuide();},null,{guide:{kind:'place'},short:'好きな空きマスをタップ。',steps:['好きな空きマスをタップ。','緑の表示なら設置できる。'],follow:'配置したら材料を流してみよう。'});
      else if(!buildType)g=goal('ベルトを購入しよう！','選択中のベルトの所持数が0。設置済みベルトの回転は無料。','ショップの場所を見る',()=>focusShop('belts'),null,{guide:{kind:'shop',tab:'belts',act:'buyBelt',id:ui.beltType,n:'1'},short:'お店でベルトを購入。',steps:['設備ショップで必要な種類を購入。','持ち物バーから選択して自由に設置。']});
    }else if(ui.mode==='erase')g=goal('撤去する設備を選ぶ','返金か回収を選び、撤去したい設備・ベルトをタップ。','撤去を終了',()=>{mode('hand');updateGuide();},null,{guide:{kind:'place'},short:'撤去する設備をタップ。'});
    const context=M.active.length?'受注中の契約を進めよう':M.rep<2?'ステップ1：最初の売上を作る':M.rep<7?'ステップ2：部品工場を作る':M.rep<12?'ステップ3：自動化・高度な加工':M.rep<20?'ステップ4：大型製品の生産':'ステップ5：先端工場を目指す';
    activeGuide=g.guide||{kind:'action'};
    if(activeGuide.kind==='press'){
      const can=nearestCan(),target=pressTarget(can);
      if(state.slots.some(Boolean)&&!can)g.short='持ち物の空き缶を選び、プレス台をタップ。';
      else if(!target)g.short='プレス中。次の缶を用意しよう。';
      else if(!can)g.short='供給機から空き缶が出るまで待つ。';
    }
    const sig=JSON.stringify([context,g.title,g.detail,g.label,g.progress,g.steps,g.why,g.follow,g.plan,g.materials,g.flow,g.short,g.guide]);guideHandler=g.run;
    refreshGuideLights();
    if(sig===guideSignature)return;
    guideSignature=sig;el('#nextContext').textContent=context;el('#nextTitle').textContent=g.title;el('#nextDetail').textContent=g.detail;el('#guideAction').textContent=g.label;
    el('#guideInstruction').textContent=g.short||g.steps?.[0]||'次の操作へ進む。';
    el('#guideAction').hidden=activeGuide.kind==='wait'||activeGuide.kind==='place';
    const steps=el('#nextSteps');steps.replaceChildren();
    for(const step of (g.steps||[])){const node=document.createElement('li');node.textContent=step;steps.append(node);}
    steps.hidden=!g.steps?.length;
    const why=el('#nextWhy');why.textContent=g.why?'目的：'+g.why:'';why.hidden=!g.why;
    el('#guideDetails').hidden=!g.why&&!g.follow&&!g.steps?.length&&!g.flow;
    const follow=el('#nextFollow');follow.textContent=g.follow?'次：'+g.follow:'';follow.hidden=!g.follow;
    const plan=el('#nextPlan');plan.textContent=g.plan||'';plan.hidden=!g.plan;
    const materials=el('#nextMaterials');materials.replaceChildren();
    for(const m of (g.materials||[])){const node=document.createElement('div');node.className='guideMaterial';node.textContent=(m.have>=m.need?'✓ ':m.have+(m.loose||0)>=m.need?'工場内あり ':'不足 ')+m.name+' '+m.have+'/'+m.need+(m.loose?'（床 '+m.loose+'）':'');materials.append(node);}
    materials.hidden=!g.materials?.length;
    const flow=el('#nextFlow');flow.textContent=g.flow||'';flow.hidden=!g.flow;
    const p=g.progress,wrap=el('#nextProgress');wrap.hidden=!p;
    if(p){el('#nextProgressFill').style.width=Math.min(100,Math.max(0,p[0]/Math.max(1,p[1])*100))+'%';el('#nextProgressText').textContent=p[2]+' '+fmt(Math.min(p[0],p[1]))+' / '+fmt(p[1]);}
  }
  el('#guideAction').onclick=()=>{guideHandler?.();updateGuide();};
  el('#guideList').onclick=()=>{goalFilter='all';open('goals');};
  el('#guideFlow').onclick=()=>open('flow');
  el('#guideLightSwitch').onclick=()=>{guideLightEnabled=!guideLightEnabled;el('#guideLightSwitch').setAttribute('aria-pressed',String(guideLightEnabled));el('#guideLightSwitch').textContent='光る案内：'+(guideLightEnabled?'ON':'OFF');refreshGuideLights();updateWorldGuide();};
  // A single actionable highlight; physical guidance does not intercept pointer events.
  let scrollKey='';
  function setLit(node){
    if(node===litButton)return;
    litButton?.classList.remove('guide-lit');litButton=node||null;litButton?.classList.add('guide-lit');
    if(!dialog.open){scrollKey='';return;}
    if(node){
      const key=[tab,node.dataset.act,node.dataset.id,node.dataset.n].join('|');
      if(key!==scrollKey){scrollKey=key;node.scrollIntoView?.({block:'nearest',inline:'nearest'});}
    }
  }
  function availableButton(act,id,n){
    return [...body.querySelectorAll('button[data-act]')].find(b=>!b.disabled&&b.dataset.act===act&&(id===undefined||b.dataset.id===String(id))&&(n===undefined||b.dataset.n===String(n)));
  }
  function markerVisible(point){
    const p=camera.screen(point);
    if(p[0]<22||p[0]>cv.clientWidth-22||p[1]<22||p[1]>cv.clientHeight-22)return false;
    return !['.task','.bottom','#stick','.viewtools','header'].some(selector=>{
      const rect=el(selector)?.getBoundingClientRect?.();
      return rect&&p[0]>rect.left-12&&p[0]<rect.right+12&&p[1]>rect.top-12&&p[1]<rect.bottom+12;
    });
  }
  function refreshGuideLights(){
    const g=activeGuide;if(!g||!guideLightEnabled||paused||$('#bench').open||$('#settingsDialog').open||calibration){setLit(null);return;}
    if(dialog.open){
      let target=null;
      if(g.tab&&tab==='shop')target=availableButton('tab',g.tab);
      else if(g.tab===tab){
        if(tab==='stations'&&g.station&&selected!==g.station)target=availableButton('station',g.station);
        else if(g.act)target=availableButton(g.act,g.id,g.n);
      }
      setLit(target);return;
    }
    if(g.kind==='shop'){
      const visible=markerVisible([SHOP_X,2.2,SHOP_Z]);
      setLit(visible?el('#openIndustry'):el('#guideAction'));return;
    }
    if(g.kind==='inventory'){
      setLit([...el('#stockChips').querySelectorAll('button')].find(b=>b.dataset.kind===g.stockKind&&b.dataset.id===g.item)||el('#guideAction'));return;
    }
    if(g.kind==='dialog'&&g.station){
      const v=find(g.station);
      const node=[...labels.children].find(b=>b.dataset.id===g.station);
      setLit(v&&node&&markerVisible([v.x,1.34,v.z])?node:el('#guideAction'));return;
    }
    if(g.kind==='dialog'||g.kind==='action'){setLit(el('#guideAction'));return;}
    if(g.kind==='press'&&!ui.held&&state.slots.some(Boolean)&&!nearestCan()){
      setLit([...el('#stockChips').querySelectorAll('button')].find(b=>b.dataset.kind==='can'));return;
    }
    if(['press','pickup','feed'].includes(g.kind)){
      const b=g.kind==='press'?nearestCan():nearestLoose(g.item);
      const v=g.kind==='feed'?find(g.station):g.kind==='press'?pressTarget(b):null;
      const visible=!!(b&&markerVisible(b.p))&&(!v||markerVisible([v.x,DECK+.25,v.z]));
      setLit(visible||ui.held?null:el('#guideAction'));return;
    }
    setLit(null);
  }
  function showWorldMarker(id,point,label){
    const node=el(id);if(!point||!markerVisible(point)){node.hidden=true;return;}
    const p=camera.screen(point);node.hidden=false;node.style.left=p[0]+'px';node.style.top=p[1]+'px';
    const text=node.querySelector('span');if(text&&text.textContent!==label)text.textContent=label;
  }
  function updateWorldGuide(){
    const g=activeGuide,blocked=!g||!guideLightEnabled||paused||dialog.open||$('#bench').open||$('#settingsDialog').open||ui.mode!=='hand';
    let source=null,dest=null,sourceLabel='',destLabel='';
    if(!blocked){
      if(g.kind==='press'){
        const can=ui.held&&!ui.held.kind?ui.held:nearestCan();
        const target=pressTarget(can);
        if(target){dest=[target.x,DECK+.27,target.z];destLabel='ここに入れる';}
        if(can&&!ui.held){source=can.p;sourceLabel='空き缶をつかむ';}
      }else if(g.kind==='pickup'){
        const b=nearestLoose(g.item);if(b&&!ui.held){source=b.p;sourceLabel='タップで回収';}
      }else if(g.kind==='feed'){
        const v=find(g.station),b=nearestLoose(g.item);
        if(v){dest=[v.x,DECK+.27,v.z];destLabel=T[v.type].name+'へ';}
        if(b&&!ui.held){source=b.p;sourceLabel=I[g.item].name+'を運ぶ';}
      }else if(g.kind==='wait'){
        const v=find(g.station);if(v){dest=[v.x,DECK+.35,v.z];destLabel='加工・排出中';}
      }
    }
    showWorldMarker('#guideSource',source,sourceLabel);showWorldMarker('#guideDestination',dest,destLabel);
    if(!dialog.open)refreshGuideLights();
  }
  let lastWorldGuide=-100;
  function panelLoop(now){
    updateLabels(now);
    if(now-lastWorldGuide>=80){lastWorldGuide=now;updateWorldGuide();}
    if(now-lastPanel>700){
      lastPanel=now;quick();
      if(dialog.open&&!calibration&&!pointerDown)render();
    }
    requestAnimationFrame(panelLoop);
  }
  R.fill(M);rebuild();quick();requestAnimationFrame(panelLoop);
}
