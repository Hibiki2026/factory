"use strict";
function createBeltRules(){
  const types={
    straight:{name:'直線',cost:2,mark:'↑'},
    left:{name:'左カーブ',cost:4,mark:'↰'},
    right:{name:'右カーブ',cost:4,mark:'↱'},
    splitL:{name:'左分岐',cost:7,mark:'↰↑'},
    splitR:{name:'右分岐',cost:7,mark:'↑↱'},
    fork:{name:'T字分岐',cost:8,mark:'↰↱'},
    split3:{name:'3方向分岐',cost:10,mark:'←↑→'},
    merge:{name:'3方向合流',cost:6,mark:'⇡'}
  };
  const dirs=[[1,0],[0,1],[-1,0],[0,-1]],mod=d=>(d+4)%4;
  const valid=t=>typeof t==='string'&&Object.prototype.hasOwnProperty.call(types,t);
  const info=(s,key)=>s.beltDetails.get(key)||{type:'straight',paid:0,next:0};
  function normalize(raw){
    if(!raw||!valid(raw.type))return {type:'straight',paid:0,next:0};
    return {type:raw.type,paid:Number.isInteger(raw.paid)?Math.max(0,Math.min(types[raw.type].cost,raw.paid)):0,next:Number.isInteger(raw.next)&&raw.next>=0&&raw.next<(raw.type==='split3'?3:2)?raw.next:0};
  }
  const LIMIT=999;
  function restoreStock(raw){
    const out={};
    for(const t of Object.keys(types))if(Array.isArray(raw?.[t]))
      out[t]=raw[t].slice(0,LIMIT).filter(n=>Number.isInteger(n)&&n>=0&&n<=types[t].cost);
    return out;
  }
  function bag(s,t){
    if(!s.beltStock)s.beltStock={};
    if(!Array.isArray(s.beltStock[t]))s.beltStock[t]=[];
    return s.beltStock[t];
  }
  function stockCount(s,t){return valid(t)?bag(s,t).length:0;}
  function buy(s,t,n=1){
    if(!valid(t)||!Number.isInteger(n)||n<1||n>99||stockCount(s,t)+n>LIMIT||s.coins<types[t].cost*n)return false;
    s.coins-=types[t].cost*n;
    for(let i=0;i<n;i++)bag(s,t).push(types[t].cost);
    return true;
  }
  function sellStock(s,t){
    if(!valid(t)||!stockCount(s,t))return null;
    const paid=bag(s,t).shift();s.coins+=paid;return paid;
  }
  function quote(s,key,type){
    if(!valid(type))return Infinity;
    const old=info(s,key);
    if(s.belts.has(key)&&old.type===type)return 0;
    return (stockCount(s,type)?0:types[type].cost)-(s.belts.has(key)?old.paid:0);
  }
  function place(s,key,dir,type){
    if(!valid(type)||!Number.isInteger(dir)||dir<0||dir>3)return null;
    const cost=quote(s,key,type),exists=s.belts.has(key),old=info(s,key);
    if(s.coins<cost)return null;
    if(exists&&old.type===type){s.belts.set(key,dir);return 0;}
    const paid=stockCount(s,type)?bag(s,type).shift():types[type].cost;
    s.coins-=cost;s.belts.set(key,dir);
    s.beltDetails.set(key,{type,paid,next:0});
    return cost;
  }
  function remove(s,key){
    if(!s.belts.has(key))return null;
    const refund=info(s,key).paid;
    s.belts.delete(key);s.beltDetails.delete(key);s.coins+=refund;return refund;
  }
  function recover(s,key){
    if(!s.belts.has(key))return null;
    const old=info(s,key);
    if(stockCount(s,old.type)>=LIMIT)return null;
    bag(s,old.type).push(old.paid);
    s.belts.delete(key);s.beltDetails.delete(key);return old.type;
  }
  function ports(type,d){
    const back=mod(d+2),left=mod(d-1),right=mod(d+1);
    if(type==='left')return {ins:[back],outs:[left]};
    if(type==='right')return {ins:[back],outs:[right]};
    if(type==='splitL')return {ins:[back],outs:[d,left]};
    if(type==='splitR')return {ins:[back],outs:[d,right]};
    if(type==='fork')return {ins:[back],outs:[left,right]};
    if(type==='split3')return {ins:[back],outs:[d,left,right]};
    if(type==='merge')return {ins:[back,left,right],outs:[d]};
    return {ins:[back],outs:[d]};
  }
  const paths=new Map();
  function path(entry,exit){
    const id=entry+','+exit;
    if(paths.has(id))return paths.get(id);
    const A=dirs[entry],B=dirs[exit],pts=[];
    // Lead-in/out are straight so objects hand off to adjacent conveyors without a sudden turn.
    for(let i=0;i<=5;i++){const v=.55-i*.02;pts.push([A[0]*v,A[1]*v]);}
    for(let i=1;i<=24;i++){
      const t=i/24,a=.45*(1-t)*(1-t),b=.45*t*t;
      pts.push([A[0]*a+B[0]*b,A[1]*a+B[1]*b]);
    }
    for(let i=1;i<=10;i++){const v=.45+i*.02;pts.push([B[0]*v,B[1]*v]);}
    let length=0;const dist=[0];
    for(let i=1;i<pts.length;i++){length+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);dist.push(length);}
    const p={pts,dist,length};paths.set(id,p);return p;
  }
  function sample(p,t){
    const d=Math.max(0,Math.min(p.length,t*p.length));let i=1;
    while(i<p.dist.length-1&&p.dist[i]<d)i++;
    const a=p.pts[i-1],b=p.pts[i],u=(d-p.dist[i-1])/(p.dist[i]-p.dist[i-1]||1);
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)||1;
    return {x:a[0]+dx*u,z:a[1]+dz*u,dx:dx/len,dz:dz/len};
  }
  function nearest(p,x,z,min=0){
    let best=Infinity,progress=min;
    for(let i=1;i<p.pts.length;i++){
      if(p.dist[i]/p.length<min-.06)continue;
      const a=p.pts[i-1],b=p.pts[i],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz||1;
      const u=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/l));
      const err=(x-a[0]-dx*u)**2+(z-a[1]-dz*u)**2;
      if(err<best){best=err;progress=(p.dist[i-1]+Math.sqrt(l)*u)/p.length;}
    }
    return Math.max(min,Math.min(1,progress));
  }
  function enter(s,key,dir,x,z,vx,vz){
    const meta=info(s,key),p=ports(meta.type,dir);
    let entry=p.ins[0],score=-Infinity;
    for(const q of p.ins){const d=dirs[q],v=(x*d[0]+z*d[1])-.20*(vx*d[0]+vz*d[1]);if(v>score){score=v;entry=q;}}
    const exit=p.outs[meta.next%p.outs.length];
    if(p.outs.length>1){meta.next=(meta.next+1)%p.outs.length;s.beltDetails.set(key,meta);}
    const track=path(entry,exit);
    return {key,type:meta.type,dir,entry,exit,t:nearest(track,x,z)};
  }
  function steer(route,x,z){
    const p=path(route.entry,route.exit);
    route.t=nearest(p,x,z,route.t);
    const goal=sample(p,Math.min(1,route.t+.19/p.length));
    const dx=goal.x-x,dz=goal.z-z,len=Math.hypot(dx,dz);
    // Once at the end of the curve, continue in the exit direction.
    if(len<.025)return dirs[route.exit];
    return [dx/len,dz/len];
  }
  return {types,dirs,valid,info,normalize,restoreStock,stockCount,buy,sellStock,quote,place,remove,recover,ports,path,sample,nearest,enter,steer};
}
const beltRules=createBeltRules();
