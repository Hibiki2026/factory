"use strict";

const bench = document.querySelector('#bench');
const surface = document.querySelector('#workSurface');
const book = state.orders;
let toolValue = 0;
let activePointer = null;
let offLine = false;
const startX = 84, endX = 396;
const pivot = [213, 177], arm = 124;
const holes = [[154,92],[320,146],[253,90],[143,153]];
const workLabels = {
  blank: '手押しプレス', cut: '切断ガイド', fold: '曲げ型', rivet: 'リベット穴', ship: '完成品'
};

function message(text) {
  $('#benchMsg').textContent = text;
}
function miniature(recipe) {
  return '<svg viewBox="0 0 80 80" aria-hidden="true"><path d="'+recipe.drawing+'" fill="#81bdb2" stroke="#d9ead8" stroke-width="2.4" stroke-linejoin="round"/></svg>';
}
function orderList() {
  const list = $('#orderList');
  list.replaceChildren();
  recipes.forEach((recipe, product) => {
    const button = document.createElement('button');
    button.className = 'orderCard';
    button.innerHTML = miniature(recipe) + '<span><b>'+recipe.name+'</b><small>'+
      (book.counts[product] ? '追加注文 · 納品済み '+book.counts[product]+' 件' : '初納品で'+recipe.upgrade)+
      '</small></span><strong>＋'+recipe.reward+'<small>コイン</small></strong>';
    button.onclick = () => {
      if (book.job) return;
      book.job = {product, stage:'blank', rivets:0};
      checkpoint('');
    };
    list.append(button);
  });
}
function checkpoint(text) {
  activePointer = null;
  toolValue = 0;
  offLine = false;
  save();
  updateScore();
  refreshWallet();
  message(text);
  drawBench();
  if (book.job) {
    (book.job.stage === 'ship' ? $('#jobAction') : surface).focus({preventScroll:true});
  } else {
    $('#orderList button')?.focus({preventScroll:true});
  }
}
function openBench() {
  if (bench.open) return;
  cancelGesture();
  keys.clear();
  resetStick();
  toolValue = 0;
  offLine = false;
  bench.showModal();
  message('');
  drawBench();
}
$('#openBench').onclick = openBench;
$('#rackButton').onclick = openBench;
$('#leaveBench').onclick = () => bench.close();
bench.addEventListener('close', () => {
  activePointer = null;
  keys.clear();
  resetStick();
  save();
});
function changeStockButton() {
  if (!bench.open || book.job?.stage !== 'blank') return;
  const button = $('#jobAction');
  button.hidden = book.stock < 1;
  button.textContent = '在庫の板を1枚取る';
}
function nextStage() {
  const job = book.job;
  job.stage = orderStages[orderStages.indexOf(job.stage)+1];
}
function finishStroke() {
  const job = book.job;
  if (!job) return;
  if (job.stage === 'blank') {
    if (toolValue < .96) return resetTool('下のストッパーまでレバーを引こう。');
    // A raw can from the manual feed bin is pressed straight into this job.
    state.plates++;
    state.coins += coinReward;
  } else if (job.stage === 'cut') {
    if (offLine || toolValue < .96) return resetTool('もう一度、ガイド線に沿って右端まで切ろう。');
  } else if (job.stage === 'fold') {
    const angle = blueprint(book).angle;
    if (Math.abs(toolValue-angle)>5) {
      message('目標は '+angle+'°。オレンジの取っ手を調整して離そう。');
      return;
    }
  } else return;
  const previous = job.stage;
  nextStage();
  ping(previous==='blank'?140:410,.16,.045);
  checkpoint(({blank:'板ができた。切断台にセットしたよ。',cut:'切断完了。次は図面の角度まで曲げよう。',fold:'曲げ加工完了。リベットで固定しよう。'})[previous]);
}
function resetTool(text) {
  toolValue = 0;
  offLine = false;
  message(text);
  drawSurface();
}
function ship() {
  const job = book.job;
  if (job?.stage !== 'ship') return;
  const r = recipes[job.product], first = !book.counts[job.product];
  book.counts[job.product]++;
  state.coins += r.reward;
  book.job = null;
  if (first) renderer.setFixed(staticYard(state));
  ping(700,.23,.05,'sine',1060);
  checkpoint(r.name+'を納品！ ＋'+r.reward+'コイン。'+(first?'工場を改造したよ。'+r.upgrade+'。':'次の注文を選べるよ。'));
}
$('#jobAction').onclick = () => {
  const job = book.job;
  if (job?.stage === 'ship') return ship();
  if (job?.stage !== 'blank' || book.stock < 1) return;
  book.stock--;
  nextStage();
  checkpoint('板を切断台にセットしたよ。');
};
function rivet(i) {
  const job = book.job;
  if (job?.stage !== 'rivet' || i<0 || i>=recipes[job.product].holes || (job.rivets & (1<<i))) return;
  job.rivets |= 1<<i;
  ping(320+i*70,.09,.055,'triangle',95);
  if (job.rivets === (1<<recipes[job.product].holes)-1) {
    nextStage();
    checkpoint('部品が完成！ 納品して報酬を受け取ろう。');
  } else {
    save();
    drawSurface();
  }
}
const stageHint = {
  blank:'余り缶を手押しで板にしよう。オレンジのレバーを下端まで引く。',
  cut:'丸い刃を掴み、点線をなぞって右端まで切る。',
  fold:'取っ手を掴み、点線の角度まで曲げて離す。',
  rivet:'光っている穴をタップして、リベットを打ち込む。',
  ship:'検品完了。完成した部品を注文主に届けよう。'
};
function drawBench() {
  const job = book.job;
  $('#orderList').hidden = !!job;
  $('#workArea').hidden = !job;
  if (!job) { orderList(); return; }
  const r = blueprint(book);
  $('#partName').textContent = r.name;
  $('#partPay').textContent = '納品報酬 ＋'+r.reward+' コイン';
  const steps = $('#steps');
  steps.replaceChildren();
  for (const stage of orderStages) {
    const item = document.createElement('li');
    item.textContent = stageNames[stage];
    if (stage===job.stage) item.setAttribute('aria-current','step');
    else if (orderStages.indexOf(stage)<orderStages.indexOf(job.stage)) item.className='done';
    steps.append(item);
  }
  $('#workHint').textContent = stageHint[job.stage];
  const button = $('#jobAction');
  button.hidden = job.stage!=='ship';
  button.textContent = '納品する';
  changeStockButton();
  const tips = {blank:'キーボードは ↓ でレバーを引き、Enter で確定',cut:'キーボードは → で刃を送り、Enter で確定',fold:'キーボードは ← → で角度を調整し、Enter で確定',rivet:'数字キーで同じ番号の穴に打ち込む'};
  $('#toolKeys').textContent = tips[job.stage] || '';
  surface.setAttribute('aria-label',workLabels[job.stage]+'。'+(tips[job.stage]||''));
  drawSurface();
}
const metal = '#b9cec5', ink = '#203d3c', punch = '#ffad5b', lineColor = '#a9d5bc';
function rect(x,y,w,h,fill,rx=2) {
  return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+fill+'"/>';
}
function circle(x,y,r,fill,stroke='none',width=2) {
  return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>';
}
function line(x,y,x2,y2,stroke,width,dashed=false) {
  return '<path d="M'+x+' '+y+'L'+x2+' '+y2+'" fill="none" stroke="'+stroke+'" stroke-width="'+width+'" stroke-linecap="round"'+(dashed?' stroke-dasharray="5 8"':'')+'/>';
}
function label(x,y,t,c='#dbe9db') {
  return '<text x="'+x+'" y="'+y+'" text-anchor="middle" font-family="system-ui,sans-serif" font-size="15" font-weight="700" fill="'+c+'">'+t+'</text>';
}
function foldEnd(deg) {
  const a = deg*Math.PI/180;
  return [pivot[0]+arm*Math.cos(a), pivot[1]-arm*Math.sin(a)];
}
function drawingBase() {
  return '<defs><pattern id="mesh" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#3d5c57" stroke-width="1"/></pattern></defs>'+rect(0,0,480,230,'#244441')+rect(0,0,480,230,'url(#mesh)');
}
function drawSurface() {
  const job=book.job;
  if (!job) return;
  const recipe=blueprint(book), stage=job.stage;
  let art=drawingBase(), readout='';
  if (stage==='blank') {
    const y=49+toolValue*130, pressY=70+toolValue*70;
    art+=rect(113,36,19,154,'#809c91')+rect(267,36,19,154,'#809c91')+rect(103,30,194,22,'#91aaa0')+rect(160,54,76,pressY-40,'#76948b')+rect(135,pressY,129,22,'#e39751')+rect(149,171,103,18,'#aabfb4');
    const ch=50-toolValue*40;
    art+=rect(177,171-ch,48,ch,'#da8252',5)+rect(177,166-ch,48,6,'#d4dfc8')+line(350,49,350,179,'#8da99b',8)+circle(350,179,13,'none',lineColor)+line(306,y,350,y,punch,8)+circle(350,y,15,punch,ink,3);
    readout='手押しプレス　'+Math.round(toolValue*100)+'%';
  } else if (stage==='cut') {
    const y=recipe.cut, x=startX+(endX-startX)*toolValue;
    art+=rect(65,49,348,138,ink)+rect(69,46,342,135,metal)+line(startX,y,endX,y,'#46766c',3,true)+line(startX,y,x,y,'#294642',5)+circle(endX,y,9,'none','#447a65')+circle(x,y,16,punch,ink,3)+circle(x,y,5,ink);
    readout='切断　'+Math.round(toolValue*100)+'%';
  } else if (stage==='fold') {
    const goal=foldEnd(recipe.angle), handle=foldEnd(toolValue);
    art+=line(73,177,pivot[0],177,metal,14)+line(...pivot,...goal,lineColor,4,true)+circle(...goal,15,'none',lineColor)+line(...pivot,...handle,metal,12)+circle(...pivot,13,'#688d83',ink,3)+circle(...handle,16,punch,ink,3);
    art+=label(395,58,recipe.angle+'°',lineColor);
    readout='曲げ角 '+Math.round(toolValue)+'°　／　図面 '+recipe.angle+'°';
  } else if (stage==='rivet') {
    art+=rect(91,49,288,143,ink,8)+rect(91,43,288,143,metal,8);
    for (let i=0;i<recipe.holes;i++) {
      const [x,y]=holes[i], done=!!(job.rivets&(1<<i));
      art+=circle(x,y,18,done?'#708880':punch,ink,3)+label(x,y+5,done?'✓':String(i+1),ink);
    }
    readout='固定済み '+holes.slice(0,recipe.holes).filter((_,i)=>job.rivets&(1<<i)).length+' / '+recipe.holes;
  } else {
    art+='<g transform="translate(133,0) scale(2.7)"><path d="'+recipe.drawing+'" fill="#83b6a9" stroke="#d5e6cd" stroke-width="2.2" stroke-linejoin="round"/></g>';
    readout='完成品　'+recipe.name;
  }
  surface.innerHTML=art;
  $('#measure').textContent=readout;
}
function point(e) {
  const p=surface.createSVGPoint();
  p.x=e.clientX; p.y=e.clientY;
  return p.matrixTransform(surface.getScreenCTM().inverse());
}
function handle(stage) {
  if (stage==='blank') return [350,49+130*toolValue];
  if (stage==='cut') return [startX+(endX-startX)*toolValue,blueprint(book).cut];
  return foldEnd(toolValue);
}
function moveTool(p) {
  const stage=book.job.stage;
  if (stage==='blank') toolValue=clamp((p.y-49)/130,0,1);
  if (stage==='cut') {
    offLine ||= Math.abs(p.y-blueprint(book).cut)>27;
    toolValue=clamp((p.x-startX)/(endX-startX),0,1);
  }
  if (stage==='fold') toolValue=clamp(Math.atan2(pivot[1]-p.y,p.x-pivot[0])*180/Math.PI,0,150);
  drawSurface();
}
surface.onpointerdown=e=>{
  if (activePointer!==null || e.button!==0 || !book.job) return;
  const stage=book.job.stage,p=point(e);
  if (stage==='rivet') {
    const i=holes.slice(0,blueprint(book).holes).findIndex(([x,y])=>Math.hypot(p.x-x,p.y-y)<28);
    rivet(i);
    return;
  }
  if (stage==='ship') return;
  const [x,y]=handle(stage);
  if (Math.hypot(x-p.x,y-p.y)>36) { message('オレンジの取っ手からドラッグしてね。'); return; }
  activePointer=e.pointerId;
  offLine=false;
  surface.focus({preventScroll:true});
  surface.setPointerCapture(e.pointerId);
  e.preventDefault();
};
surface.onpointermove=e=>{if (e.pointerId===activePointer) moveTool(point(e));};
surface.onpointerup=e=>{
  if (e.pointerId!==activePointer) return;
  moveTool(point(e));
  activePointer=null;
  surface.releasePointerCapture(e.pointerId);
  finishStroke();
};
surface.onpointercancel=surface.onlostpointercapture=e=>{
  if (e.pointerId!==activePointer) return;
  activePointer=null;
  resetTool('取っ手からもう一度動かそう。');
};
bench.addEventListener('keydown',e=>{
  if (!book.job || e.metaKey || e.ctrlKey || e.altKey || activePointer!==null) return;
  const stage=book.job.stage;
  if (stage==='rivet' && /^[1-4]$/.test(e.key)) {
    e.preventDefault(); rivet(Number(e.key)-1); return;
  }
  if (!['blank','cut','fold'].includes(stage)) return;
  if (e.key==='Enter' && e.target===surface) {
    e.preventDefault(); finishStroke(); return;
  }
  if (stage==='blank' && e.key==='ArrowDown') toolValue=clamp(toolValue+.20,0,1);
  else if (stage==='cut' && e.key==='ArrowRight') toolValue=clamp(toolValue+.20,0,1);
  else if (stage==='fold' && ['ArrowLeft','ArrowRight'].includes(e.key)) toolValue=clamp(toolValue+(e.key==='ArrowLeft'?-5:5),0,150);
  else return;
  e.preventDefault(); surface.focus({preventScroll:true}); drawSurface();
});
