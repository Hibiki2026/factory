"use strict";
function createIndustryRules() {
  const items = {
    plate: {name:'アルミ板',value:3,icon:'▱',color:'#a8b9b7'},
    strip: {name:'切断材',value:5,icon:'▰',color:'#c5d2d1'},
    drilled: {name:'穴開け板',value:17,icon:'▦',color:'#9cbdc6'},
    frame: {name:'曲げフレーム',value:21,icon:'◩',color:'#8dc9bc'},
    gear: {name:'精密ギア',value:18,icon:'⚙',color:'#f2b661'},
    wire: {name:'巻線コイル',value:7,icon:'◎',color:'#e5a16e'},
    panel: {name:'外装パネル',value:15,icon:'▧',color:'#a6b5df'},
    circuit: {name:'電子基板',value:38,icon:'▤',color:'#78c99f'},
    motor: {name:'電動モーター',value:78,icon:'◉',color:'#e1a35e'},
    robot: {name:'産業ロボット',value:190,icon:'♜',color:'#f4c86c'},
    turbine: {name:'発電タービン',value:260,icon:'✺',color:'#9cd3d5'},
    core: {name:'高性能制御ユニット',value:480,icon:'◇',color:'#e5b4ff'}
  };
  const recipes = {
    cut: {name:'板を切断',input:{plate:1},output:{strip:2},seconds:3},
    drill: {name:'穴開け加工',input:{strip:2},output:{drilled:1},seconds:3},
    bend: {name:'フレーム成形',input:{plate:1,strip:1},output:{frame:1},seconds:3},
    gear: {name:'ギア切削',input:{drilled:1,strip:1},output:{gear:2},seconds:3},
    wire: {name:'コイル巻線',input:{strip:1},output:{wire:2},seconds:3},
    coat: {name:'パネル塗装',input:{frame:1,plate:1},output:{panel:2},seconds:3},
    circuit: {name:'基板の実装',input:{panel:1,wire:2},output:{circuit:1},seconds:3},
    motor: {name:'モーター組立',input:{frame:1,gear:1,wire:2},output:{motor:1},seconds:3},
    robot: {name:'ロボット組立',input:{motor:1,circuit:1,gear:2},output:{robot:1},seconds:3},
    turbine: {name:'タービン組立',input:{motor:2,panel:2,circuit:1},output:{turbine:1},seconds:3},
    core: {name:'制御ユニット統合',input:{robot:1,turbine:1,circuit:2},output:{core:1},seconds:3}
  };
  const machines = {
    press:{name:'プレス台',cost:40,rep:0,power:2,color:'#ef8c48',info:'空き缶を圧縮して5 Cを獲得。アルミ板は後ろの排出口から落ちるので拾って回収できる。'},
    feeder:{name:'供給機',cost:85,rep:2,power:2,color:'#78b7a0',info:'矢印方向へ缶を供給。ベルトを接続して新しいラインに。'},
    cutter:{name:'切断機',cost:25,rep:0,power:2,color:'#4caeac',recipes:['cut']},
    drill:{name:'穴開け機',cost:48,rep:2,power:3,color:'#88abc9',recipes:['drill']},
    bender:{name:'曲げ加工機',cost:58,rep:2,power:3,color:'#80bb85',recipes:['bend']},
    lathe:{name:'精密旋盤',cost:85,rep:4,power:4,color:'#dba75a',recipes:['gear']},
    winder:{name:'巻線機',cost:65,rep:3,power:2,color:'#cd8f6c',recipes:['wire']},
    coater:{name:'塗装ブース',cost:95,rep:5,power:3,color:'#a1a9dc',recipes:['coat']},
    electronic:{name:'基板実装機',cost:150,rep:8,power:4,color:'#66b995',recipes:['circuit']},
    assembler:{name:'組立ロボット',cost:140,rep:7,power:5,color:'#e8b450',recipes:['motor']},
    robotics:{name:'大型組立セル',cost:280,rep:12,power:7,color:'#dda56b',recipes:['robot','turbine']},
    lab:{name:'精密統合ラボ',cost:500,rep:20,power:9,color:'#b593d5',recipes:['core']},
    generator:{name:'補助発電機',cost:65,rep:0,power:0,color:'#e8cb68',info:'基礎電力に14kWを追加。レベルアップで増強。'},
    drone:{name:'回収ドローン基地',cost:110,rep:4,power:3,color:'#84b9cb',info:'床に落ちた缶を拾い、空いているプレスに搬送。'}
  };
  const research = {
    logistics:{name:'自動搬送ネットワーク',cost:65,rep:0,info:'ベルトで不足する材料を倉庫から自動投入できる。完成品は実物で排出。'},
    precision:{name:'精密制御',cost:125,rep:5,info:'加工時間を15%短縮。設備のレベル上限を5に。'},
    maintenance:{name:'予防保全',cost:160,rep:8,info:'設備の摩耗を半減し、メンテナンス費を減らす。'},
    grid:{name:'スマート電力網',cost:180,rep:9,info:'基礎電力を9から17kWに増強。'},
    warehouse:{name:'大型倉庫',cost:110,rep:3,info:'各加工部品の保管上限を60から240へ拡大。'}
  };
  const milestones = [
    {id:'first',name:'工場長の第一歩',desc:'契約を1件納品',reward:20,check:(m)=>m.stats.contracts>=1},
    {id:'shops',name:'生産ライン設計者',desc:'設備を累計5台設置',reward:45,check:(m)=>m.stats.built>=5},
    {id:'hundred',name:'量産体制',desc:'加工サイクル100回',reward:85,check:(m)=>m.stats.cycles>=100},
    {id:'auto',name:'無人ライン',desc:'自動加工を50回完了',reward:100,check:(m)=>m.stats.autoCycles>=50},
    {id:'motor',name:'動力工業',desc:'モーターを10個製造',reward:100,check:(m)=> (m.stats.produced.motor||0)>=10},
    {id:'robot',name:'ロボットメーカー',desc:'産業ロボットを5個製造',reward:180,check:(m)=>(m.stats.produced.robot||0)>=5},
    {id:'core',name:'次世代工場',desc:'制御ユニットを3個製造',reward:500,check:(m)=>(m.stats.produced.core||0)>=3},
    {id:'contracts',name:'地域の基幹工場',desc:'契約を25件納品',reward:250,check:(m)=>m.stats.contracts>=25},
    {id:'cash',name:'商業マスター',desc:'部品販売で累計1000コイン',reward:180,check:(m)=>m.stats.marketRevenue>=1000}
  ];
  const int=(n,max=1e9)=>Number.isFinite(n)?Math.max(0,Math.min(max,Math.trunc(n))):0;
  const finite=(n,lo,hi,fallback=lo)=>Number.isFinite(n)?Math.max(lo,Math.min(hi,n)):fallback;
  const own=(o,k)=>typeof k==='string'&&Object.prototype.hasOwnProperty.call(o,k);
  const fresh=()=>({version:1,boostClaims:{},rep:0,clock:0,serial:0,stock:{},machines:[],spares:[],levels:{},research:{},offers:[],active:[],sales:{},claimed:{},stats:{built:0,cycles:0,autoCycles:0,contracts:0,marketRevenue:0,calibrations:0,repairs:0,upgrades:0,produced:{},shipped:{}}});
  function cleanCounts(raw,limit=1e9) {
    const out={};
    for(const k of Object.keys(items)) if(k!=='plate'&&int(raw?.[k],limit)) out[k]=int(raw[k],limit);
    return out;
  }
  function cleanContract(c,active=false) {
    if(!c||!Number.isSafeInteger(c.id)||c.id<1||!own(items,c.item))return null;
    const qty=int(c.qty,1000),reward=int(c.reward,100000),rep=int(c.rep,10);
    if(!qty||!reward||!rep)return null;
    return {id:c.id,item:c.item,qty,reward,rep,bonus:int(c.bonus,10000),duration:finite(c.duration,30,1800,120), ...(active?{started:finite(c.started,0,1e12)}:{})};
  }
  function restore(raw) {
    const m=fresh();
    if(!raw||raw.version!==1)return m;
    m.rep=int(raw.rep);m.clock=finite(raw.clock,0,1e12);m.serial=int(raw.serial);
    m.stock=cleanCounts(raw.stock);m.sales={};
    for(const k of Object.keys(items)) m.sales[k]=finite(raw.sales?.[k],0,50);
    for(const k of Object.keys(research))if(raw.research?.[k]===true)m.research[k]=true;
    for(const a of milestones)if(raw.claimed?.[a.id]===true)m.claimed[a.id]=true;
    for(const a of boosts)if(raw.boostClaims?.[a.id]===true)m.boostClaims[a.id]=true;
    for(const k of ['built','cycles','autoCycles','contracts','marketRevenue','calibrations','repairs','upgrades'])m.stats[k]=int(raw.stats?.[k]);
    m.stats.produced=cleanCounts(raw.stats?.produced);
    for(const id of Object.keys(items))m.stats.shipped[id]=int(raw.stats?.shipped?.[id]);
    for(const type of Object.keys(machines))m.levels[type]=Math.max(1,int(raw.levels?.[type],5));
    const seen=new Set();
    for(const v of (Array.isArray(raw.machines)?raw.machines:[]).slice(0,180)){
      if(!v||!own(machines,v.type)||!Number.isInteger(v.x)||!Number.isInteger(v.z)||Math.abs(v.x)>10||Math.abs(v.z)>6||(v.x===-4&&v.z===-1)||(v.x===1&&v.z===-1))continue;
      const key=v.x+','+v.z;if(seen.has(key))continue;seen.add(key);
      const spec=machines[v.type], recipe=spec.recipes?.includes(v.recipe)?v.recipe:spec.recipes?.[0]||null;
      let job=null;
      if(spec.recipes?.includes(v.job?.recipe)){
        const r=recipes[v.job.recipe];
        job={recipe:v.job.recipe,remaining:finite(v.job.remaining,0,60,r.seconds),duration:finite(v.job.duration,.1,60,r.seconds),bonus:!!v.job.bonus,auto:!!v.job.auto,physical:!!v.job.physical};
      }
      let buffer={};
      for(const k of Object.keys(cleanCounts(v.buffer,1000)))if(spec.recipes?.some(id=>Object.hasOwn(recipes[id].output,k)))buffer[k]=int(v.buffer[k],1000);
      const staged={};
      for(const [id,n] of Object.entries(recipes[recipe]?.input||{}))staged[id]=int(v.staged?.[id],n);
      let pressCycle=null;
      if(v.type==='press'){
        const c=v.pressCycle;
        if(c&&Number.isFinite(c.time)&&c.time>=0&&c.time<=1.04)
          pressCycle={time:c.time,skin:int(c.skin,3),paid:!!c.paid,emitted:c.emitted===undefined?!!c.paid:!!c.emitted};
        else if(Number.isFinite(v.work)&&v.work>0)
          pressCycle={time:Math.min(.47,Math.max(0,1.1-v.work)),skin:0,paid:false,emitted:false};
      }
      m.machines.push({type:v.type,x:v.x,z:v.z,dir:int(v.dir,3),level:Math.max(1,int(v.level,5)),wear:finite(v.wear,0,100),recipe,job,buffer,auto:!!v.auto&&!!m.research.logistics,enabled:v.enabled!==false,priority:!!v.priority,bonus:!!v.bonus,staged,physicalOutput:!!v.physicalOutput,outDelay:finite(v.outDelay,0,2),refund:Number.isFinite(v.refund)?Math.max(machines[v.type].cost,int(v.refund,100000)):legacyRefund(v),pressCycle,work:v.type==='press'?(pressCycle?Math.max(.001,1.04-pressCycle.time):0):finite(v.work,0,5),feed:finite(v.feed,0,10)});
    }
    for(const v of (Array.isArray(raw.spares)?raw.spares:[]).slice(0,240)){
      if(!v||!own(machines,v.type))continue;
      const clean=restore({version:1,machines:[{...v,x:0,z:0,job:null,buffer:{},staged:{},physicalOutput:false,work:0,pressCycle:null}],research:m.research,levels:raw.levels}).machines[0];
      if(clean)m.spares.push({...clean,placed:v.placed!==false});
    }
    for(const v of [...m.machines,...m.spares])m.levels[v.type]=Math.max(m.levels[v.type]||1,v.level);
    for(const v of [...m.machines,...m.spares])v.level=m.levels[v.type];
    const ids=new Set();
    for(const [key,max] of [['active',2],['offers',3]])for(const c of (Array.isArray(raw[key])?raw[key]:[]).slice(0,max)){
      const x=cleanContract(c,key==='active');if(x&&!ids.has(x.id)){ids.add(x.id);m[key].push(x);m.serial=Math.max(m.serial,x.id);}
    }
    return m;
  }
  const qty=(m,w,k)=>k==='plate'?w.plate:(m.stock[k]||0);
  const capacity=(m,k)=>k==='plate'?Infinity:m.research.warehouse?240:60;
  function add(m,w,k,n){if(k==='plate')w.plate+=n;else m.stock[k]=qty(m,w,k)+n;}
  const canPay=(m,w,inputs)=>Object.entries(inputs).every(([k,n])=>qty(m,w,k)>=n);
  const consume=(m,w,inputs)=>{for(const [k,n] of Object.entries(inputs))add(m,w,k,-n);};
  function machine(m,type,x,z,dir){
    const spec=machines[type];
    return {type,x,z,dir,level:level(m,type),refund:spec.cost,staged:{},physicalOutput:false,outDelay:0,wear:0,recipe:spec.recipes?.[0]||null,job:null,buffer:{},auto:false,enabled:true,priority:false,bonus:false,pressCycle:null,work:0,feed:0};
  }
  const level=(m,type)=>m.levels?.[type]||1;
  const rate=(m,v)=> (1+(level(m,v.type)-1)*.25)*(m.research.precision?1/.85:1);
  const need=(v)=>machines[v.type].power?machines[v.type].power+Math.floor((v.level-1)/2):0;
  function power(m){
    const capacity=(m.research.grid?17:9)+m.machines.reduce((s,v)=>s+(v.type==='generator'&&v.enabled?14+7*(v.level-1):0),0);
    const ordered=[...m.machines].sort((a,b)=>Number(b.priority)-Number(a.priority));
    const supplied=new Set();let used=0;
    for(const v of ordered){
      if(!v.enabled)continue;
      const p=need(v);
      if(used+p<=capacity){supplied.add(v);used+=p;}
    }
    return {capacity,used,supplied,demand:m.machines.reduce((a,v)=>a+(v.enabled?need(v):0),0)};
  }
  const stagedCount=v=>Object.values(v.staged||{}).reduce((a,b)=>a+b,0);
  const remainingInputs=v=>Object.fromEntries(Object.entries(recipes[v.recipe]?.input||{}).map(([k,n])=>[k,Math.max(0,n-(v.staged?.[k]||0))]));
  const canStart=(m,w,v)=>canPay(m,w,remainingInputs(v));
  function collect(m,w,v){
    const output=Object.entries(v.buffer);if(!output.length||!output.some(([,n])=>n>0))return false;
    if(output.some(([k,n])=>qty(m,w,k)+n>capacity(m,k)))return false;
    for(const [k,n] of output)add(m,w,k,n);
    v.buffer={};v.physicalOutput=false;return true;
  }
  function ready(m,v){
    return !!(v.enabled&&v.wear<100&&!v.job&&!Object.values(v.buffer).some(Boolean)&&own(recipes,v.recipe)&&power(m).supplied.has(v));
  }
  function stage(m,v,item,n){
    if(!ready(m,v)||!Number.isInteger(n)||n<1)return 0;
    const need=remainingInputs(v)[item]||0,take=Math.min(n,need);
    if(!take)return 0;
    v.staged[item]=(v.staged[item]||0)+take;return take;
  }
  function returnStaged(m,w,v){
    const a=Object.entries(v.staged||{}).filter(([,n])=>n>0);
    if(!a.length||a.some(([k,n])=>qty(m,w,k)+n>capacity(m,k)))return false;
    for(const [k,n] of a)add(m,w,k,n);v.staged={};return true;
  }
  function start(m,w,v,automatic=false,physical=false){
    if(!ready(m,v))return false;
    const remaining=remainingInputs(v);
    if(physical&&Object.values(remaining).some(Boolean))return false;
    if(!canPay(m,w,remaining))return false;
    const viaBelt=physical||stagedCount(v)>0;
    consume(m,w,remaining);v.staged={};
    const duration=recipes[v.recipe].seconds/rate(m,v);
    v.job={recipe:v.recipe,remaining:duration,duration,bonus:v.bonus,auto:automatic||viaBelt,physical:viaBelt};v.bonus=false;return true;
  }
  function tick(m,w,dt,hasOutput=()=>false){
    m.clock+=dt;
    for(const k of Object.keys(m.sales))m.sales[k]=Math.max(0,m.sales[k]-dt*.035);
    const p=power(m);let changes=false;
    for(const v of m.machines){
      if(!machines[v.type].recipes||!p.supplied.has(v))continue;
      if(v.job){
        v.job.remaining-=dt;
        if(v.job.remaining<=0){
          const j=v.job,r=recipes[j.recipe];
          v.buffer={};
          for(const [k,n] of Object.entries(r.output)){
            const amount=n+Number(j.bonus);v.buffer[k]=amount;
            m.stats.produced[k]=(m.stats.produced[k]||0)+amount;
          }
          v.wear=Math.min(100,v.wear+(1.7+(machines[v.type].power||0)*.18)*(m.research.maintenance?.5:1));
          m.stats.cycles++;if(j.auto)m.stats.autoCycles++;
          v.physicalOutput=true;v.job=null;changes=true;
        }
      }
      if(v.auto&&m.research.logistics){
        if(start(m,w,v,true))changes=true;
      }
    }
    return {changes,power:p};
  }
  const repairCost=(m,v)=>Math.max(1,Math.ceil(v.wear*(machines[v.type].cost*.003+.025)*(m.research.maintenance?.55:1)));
  const upgradeCost=v=>Math.ceil(machines[v.type].cost*(.65+.4*v.level));
  const maxLevel=m=>m.research.precision?5:3;
  const spareCount=(m,type)=>m.spares.filter(v=>v.type===type).length;
  const legacyRefund=v=>{
    let total=machines[v.type].cost;
    for(let lv=1;lv<Math.max(1,int(v.level,5));lv++)total+=upgradeCost({type:v.type,level:lv});
    return total;
  };
  const machineRefund=v=>v.refund??machines[v.type].cost;
  const modelCost=(m,type)=>Math.ceil(machines[type].cost*(.8+.55*level(m,type)));
  function upgradeModel(m,w,type){
    if(!own(machines,type)||level(m,type)>=maxLevel(m))return false;
    const cost=modelCost(m,type);if(w.coins<cost)return false;
    const old=level(m,type);w.coins-=cost;m.levels[type]=old+1;
    for(const v of [...m.machines,...m.spares]){
      if(v.type!==type)continue;
      v.level=m.levels[type];
      if(v.job){
        const duration=recipes[v.job.recipe].seconds/rate(m,v),fraction=Math.max(0,v.job.remaining/v.job.duration);
        v.job.duration=duration;v.job.remaining=duration*fraction;
      }
    }
    m.stats.upgrades++;return true;
  }
  const idle=v=>!v.job&&!Object.values(v.buffer||{}).some(Boolean)&&!v.work&&!stagedCount(v);
  function buySpare(m,w,type){
    if(!own(machines,type)||m.rep<machines[type].rep||m.spares.length>=240||w.coins<machines[type].cost)return false;
    w.coins-=machines[type].cost;m.spares.push({...machine(m,type,0,0,0),placed:false});return true;
  }
  function sellSpare(m,w,type){
    const index=m.spares.findIndex(v=>v.type===type);
    if(index<0)return null;
    const [v]=m.spares.splice(index,1),refund=machineRefund(v);w.coins+=refund;return refund;
  }
  function recoverMachine(m,v){
    const index=m.machines.indexOf(v);
    if(index<0||!idle(v)||m.spares.length>=240)return false;
    m.machines.splice(index,1);m.spares.push({...v,placed:true});return true;
  }
  function sellMachine(m,w,v){
    const index=m.machines.indexOf(v);
    if(index<0||!idle(v))return null;
    const refund=machineRefund(v);m.machines.splice(index,1);w.coins+=refund;return refund;
  }
  function installMachine(m,w,type,x,z,dir){
    if(!own(machines,type)||!Number.isInteger(x)||!Number.isInteger(z)||Math.abs(x)>10||Math.abs(z)>6||(x===-4&&z===-1)||(x===1&&z===-1)||!Number.isInteger(dir)||dir<0||dir>3||m.machines.length>=180||m.machines.some(v=>v.x===x&&v.z===z))return null;
    const index=m.spares.findIndex(v=>v.type===type);
    let v,cost=0;
    if(index>=0){[v]=m.spares.splice(index,1);}
    else{
      cost=machines[type].cost;if(m.rep<machines[type].rep||w.coins<cost)return null;
      w.coins-=cost;v={...machine(m,type,x,z,dir),placed:false};
    }
    if(!v.placed)m.stats.built++;
    v.x=x;v.z=z;v.dir=dir;v.level=level(m,type);delete v.placed;m.machines.push(v);return {v,cost};
  }
  const price=(m,k)=>Math.max(1,Math.round(items[k].value*(1+.18*Math.sin(m.clock/80+Object.keys(items).indexOf(k)*2.3)-Math.min(.4,(m.sales[k]||0)*.012))));
  function sell(m,w,k,n){
    if(!own(items,k)||!Number.isInteger(n)||n<1||qty(m,w,k)<n)return false;
    const earned=price(m,k)*n;add(m,w,k,-n);w.coins+=earned;
    m.sales[k]=Math.min(50,(m.sales[k]||0)+n);
    m.stats.marketRevenue+=earned;return earned;
  }
  const boosts=[
    {id:'plate1',title:'初めてのプレス',task:'アルミ板を1枚作る',target:1,reward:5,get:(m,s)=>s.plates},
    {id:'plate3',title:'生産スタート',task:'アルミ板を3枚作る',target:3,reward:10,get:(m,s)=>s.plates},
    {id:'cutterBuy',title:'最初の設備投資',task:'切断機を1台購入',target:1,reward:5,get:(m,s)=>m.machines.filter(v=>v.type==='cutter').length+m.spares.filter(v=>v.type==='cutter').length},
    {id:'cutterPlace',title:'加工ライン始動',task:'切断機を1台設置',target:1,reward:10,get:(m,s)=>m.machines.filter(v=>v.type==='cutter').length},
    {id:'strip2',title:'初めての部品生産',task:'切断材を2個作る',target:2,reward:15,get:(m,s)=>m.stats.produced.strip||0},
    {id:'contract1',title:'最初の取引成立',task:'契約を1件納品',target:1,reward:20,get:(m,s)=>m.stats.contracts},
    {id:'plate10',title:'量産への第一歩',task:'アルミ板を10枚作る',target:10,reward:15,get:(m,s)=>s.plates},
    {id:'belt8',title:'搬送設備を拡充',task:'ベルトを合計8個保有',target:8,reward:12,get:(m,s)=>s.belts.size+Object.values(s.beltStock||{}).reduce((a,v)=>a+(Array.isArray(v)?v.length:0),0)},
    {id:'auto5',title:'ラインが動き出す',task:'自動加工を5回完了',target:5,reward:20,get:(m,s)=>m.stats.autoCycles},
    {id:'upgrade1',title:'性能向上',task:'機種を1回強化',target:1,reward:15,get:(m,s)=>m.stats.upgrades},
    {id:'drilled3',title:'精密加工へ',task:'穴開け板を3個製造',target:3,reward:25,get:(m,s)=>m.stats.produced.drilled||0},
    {id:'wire10',title:'巻線の量産',task:'巻線コイルを10個製造',target:10,reward:30,get:(m,s)=>m.stats.produced.wire||0},
    {id:'gear10',title:'駆動部品工場',task:'精密ギアを10個製造',target:10,reward:35,get:(m,s)=>m.stats.produced.gear||0},
    {id:'contract5',title:'安定した取引',task:'契約を5件納品',target:5,reward:40,get:(m,s)=>m.stats.contracts},
    {id:'motor5',title:'モーター製造ライン',task:'電動モーターを5個製造',target:5,reward:70,get:(m,s)=>m.stats.produced.motor||0},
    {id:'robot3',title:'大型製品ライン',task:'産業ロボットを3個製造',target:3,reward:110,get:(m,s)=>m.stats.produced.robot||0},
    {id:'core1',title:'先端工場',task:'高性能制御ユニットを1個製造',target:1,reward:200,get:(m,s)=>m.stats.produced.core||0}
  ];
  function settleBoosts(m,s){
    if(!m.boostClaims)m.boostClaims={};
    const completed=boosts.filter(a=>!m.boostClaims[a.id]&&a.get(m,s)>=a.target);
    for(const a of completed){m.boostClaims[a.id]=true;s.coins+=a.reward;}
    return completed;
  }
  function offer(m,slot=0){
    const available=['plate'];
    for(const v of m.machines){
      if(!machines[v.type].recipes)continue;
      for(const id of machines[v.type].recipes)for(const k of Object.keys(recipes[id].output))if(!available.includes(k))available.push(k);
    }
    const id=++m.serial;
    const k=slot===0?'plate':available[1+(id+slot)%Math.max(1,available.length-1)]||'plate';
    const n=k==='plate'?(m.stats.contracts===0?3+(id%3):5+(id%4)*2):items[k].value>=150?1:items[k].value>=35?2+id%2:3+id%4;
    const reward=Math.round(items[k].value*n*1.6+12+Math.min(35,m.rep));
    return {id,item:k,qty:n,reward,rep:k==='plate'?2:items[k].value>=100?5:3,bonus:Math.max(5,Math.round(reward*.22)),duration:120+n*12+Math.min(240,items[k].value*2)};
  }
  function fill(m){while(m.offers.length<3)m.offers.push(offer(m,m.offers.length));}
  function accept(m,id){
    if(m.active.length>=2)return false;
    const i=m.offers.findIndex(c=>c.id===id);if(i<0)return false;
    const c=m.offers.splice(i,1)[0];m.active.push({...c,started:m.clock});fill(m);return true;
  }
  function deliver(m,w,id){
    const i=m.active.findIndex(c=>c.id===id);if(i<0)return false;
    const c=m.active[i];if(qty(m,w,c.item)<c.qty)return false;
    add(m,w,c.item,-c.qty);const earned=c.reward+(m.clock-c.started<=c.duration?c.bonus:0);w.coins+=earned;m.rep+=c.rep;m.stats.contracts++;m.stats.shipped[c.item]=(m.stats.shipped[c.item]||0)+c.qty;m.active.splice(i,1);return earned;
  }
  return {items,recipes,machines,research,milestones,boosts,settleBoosts,fresh,restore,qty,capacity,canPay,add,machine,rate,need,power,collect,start,tick,repairCost,upgradeCost,maxLevel,level,modelCost,upgradeModel,stage,stagedCount,remainingInputs,canStart,returnStaged,ready,spareCount,machineRefund,idle,buySpare,sellSpare,recoverMachine,sellMachine,installMachine,price,sell,offer,fill,accept,deliver};
}
const industryRules = createIndustryRules();
