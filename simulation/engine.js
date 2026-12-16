// TRUST-ROAD research prototype. One simulated second per tick; no external actuator.
(function(root){
'use strict';
const names=['Fixed-time','Point estimate','Trust only','Fixed shield','TRUST-ROAD'];
const scenes=['Normal','False-clear spoof','Stale replay','Packet loss','Colluding sensors','Mixed faults','Red-light incursion'];
const clip=(x,a,b)=>Math.max(a,Math.min(x,b));
function hash(seed,...xs){let h=seed|0;for(const x of xs){h=Math.imul(h^((x+1)*0x9e3779b9),0x85ebca6b);h^=h>>>13}h=Math.imul(h^h>>>16,0xc2b2ae35);return (h>>>0)/4294967296}
const axis=l=>l<2?0:1;
const med=a=>[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)]??0;
function fault(scene,t,i,seed,intensity){
  const on=intensity>0 && t>=20 && (t%54)<Math.round(18+intensity*30);
  if(!on||scene===0||scene===6)return 'healthy';
  if(scene===1)return i===0?'spoof':'healthy';
  if(scene===2)return i===0?'replay':'healthy';
  if(scene===3)return i===0||(i===1&&hash(seed,t,i,9)<intensity)?'missing':'healthy';
  if(scene===4)return i<2?'spoof':'healthy';
  return i===0?(t%3===0?'replay':'spoof'):i===1&&hash(seed,t,i,8)<intensity*.5?'missing':'healthy';
}
function evidenceInterval(y){return y===0?[0,0]:[Math.max(1,y-1),Math.min(9,y+1)]}
function estimate(obs,trust,kind){
  let samples=obs.filter(o=>o.y!==null);
  let sum=0,weight=0;
  for(const o of samples){let w=kind===2||kind===4?Math.max(.03,trust[o.i])*o.f:1;sum+=w*o.y;weight+=w}
  let point=weight?sum/weight:9;
  if(kind===4){
    // Attack-aware set membership: union of intervals from all plausible 2-of-3
    // fresh sensor pairs. No pair => full uncertainty. Trust gates admission
    // conservatively; it is never interpreted as probability of correctness.
    let admitted=samples.filter(o=>o.age===0&&o.v>=.5&&trust[o.i]>=.18), lo=Infinity,hi=-Infinity,pairs=0;
    for(let a=0;a<admitted.length;a++)for(let b=a+1;b<admitted.length;b++){
      let A=evidenceInterval(admitted[a].y),B=evidenceInterval(admitted[b].y),
      l=Math.max(A[0],B[0]),h=Math.min(A[1],B[1]);
      if(l<=h){lo=Math.min(lo,l);hi=Math.max(hi,h);pairs++}
    }
    return {point,lo:pairs?lo:0,hi:pairs?hi:9,pairs};
  }
  if(kind===3)return {point,lo:Math.max(0,point-.25),hi:Math.min(9,point+.25),pairs:0};
  return {point,lo:point,hi:point,pairs:0};
}
class Sim{
 constructor(kind,seed,scene,load=.30,intensity=.8){
  Object.assign(this,{kind,seed,scene,load,intensity,t:0,phase:'G',direction:0,age:0,q:[[],[],[],[]],active:[],trust:[1,1,1],history:[],last:[0,0,0],lastTime:[0,0,0],observations:[],estimate:{point:0,lo:0,hi:0,pairs:3},truth:0,decision:'Initial N–S green',lastService:[-3,-3,-3,-3],id:0,events:[],manual:[],overrides:{},decisionTrace:null,m:{forcedEntries:0,redEntries:0,overlapSeconds:0,arrivals:0,entered:0,completed:0,queueSeconds:0,releases:0,unsafe:0,conflictAdmissions:0,exposure:0,holds:0,falseHolds:0,shieldBlocks:0,checks:0,covered:0,latencies:[],maxQueue:0,maxAge:0}});
 }
 event(msg,type='normal'){this.events.unshift({t:this.t,msg,type});if(this.events.length>24)this.events.pop()}
 injectFault(sensor,mode,duration=20){this.overrides[sensor]={mode,until:this.t+duration};this.event('Injected '+mode+' on S'+(sensor+1)+' for '+duration+' s','warn')}
 addVehicle(lane,forced=false){this.manual.push({lane,forced});this.event((forced?'Scheduled crossing attempt':'Added arrival')+' from '+['north','south','west','east'][lane],'warn')}
 enterManual(lane,forced,t,id){
   let car={arrival:t,lane,id,duration:8,forced};this.m.arrivals++;
   if(!forced){this.q[lane].push(car);return}
   car.start=t;car.end=t+car.duration;car.redEntry=!(this.phase==='G'&&this.direction===axis(lane));this.active.push(car);this.m.entered++;this.m.forcedEntries++;
   if(car.redEntry){this.m.redEntries++;this.event('Red/amber entry on '+['north','south','west','east'][lane]+' approach','danger')}
 }
 clearTime(a){return this.active.reduce((r,v)=>axis(v.lane)===a?Math.max(r,v.end-this.t):r,0)}
 tick(){
  const t=++this.t,m=this.m;
  // Crossing durations are drawn once per arriving vehicle; identical demand and
  // physical parameters across all controllers for the same seed.
  this.active=this.active.filter(v=>{if(v.end<=t){m.completed++;return false}return true});
  for(let l=0;l<4;l++){
    let rush=(t%100<50?(l<2?1.15:.72):(l<2?.72:1.15));
    if(hash(this.seed,t,l,1)<this.load*.52*rush){
      const long=hash(this.seed,t,l,3)<.28;
      const duration=long?7+Math.floor(hash(this.seed,t,l,4)*3):3+Math.floor(hash(this.seed,t,l,4)*3);
      this.q[l].push({arrival:t,lane:l,id:t*4+l,duration});m.arrivals++;
    }
  }
  // Exogenous attempts are identical in simulation time and lane across controllers.
  if(this.scene===6&&t>=20&&t%31===20)this.enterManual(Math.floor(hash(this.seed,t,17)*4),true,t,100000000+t*4);
  for(const [i,x] of this.manual.entries())this.enterManual(x.lane,x.forced,t,200000000+t*100+i);
  this.manual=[];
  let target=this.phase==='R'?1-this.direction:this.direction;
  let hay=this.phase==='R'?this.direction:1-this.direction;
  // Estimate conflicting axis clearance at every time step. Replay samples have
  // capped ages, and are kept separately by sensor and monitored axis.
  const truth=this.clearTime(hay);this.truth=truth;
  if(!this.cache)this.cache=[[],[]];
  let obs=[];
  for(let i=0;i<3;i++){
   const override=this.overrides[i];const mode=override&&t<=override.until?override.mode:fault(this.scene,t,i,this.seed,this.intensity);
   const noise=hash(this.seed,t,i,hay,7)<.15?(hash(this.seed,t,i,hay,11)<.5?-1:1):0;
   const honest=truth===0?0:clip(truth+noise,1,9);
   let y=honest,age=0,v=1;
   if(mode==='spoof'){y=0;v=1} // forged reading can still be authenticated
   if(mode==='missing'){y=null;age=9;v=0}
   if(mode==='replay'){let old=this.cache[hay][i];y=old?.y??0;age=old?t-old.t:8;v=1}
   else if(mode==='healthy')this.cache[hay][i]={y,t};
   obs.push({i,mode,y,age,v,f:Math.exp(-age/3)});
  }
  const center=med(obs.filter(o=>o.y!==null).map(o=>o.y));
  const start=(typeof performance!=='undefined'?performance.now():Date.now());
  for(const o of obs){o.c=o.y===null?0:Math.exp(-Math.abs(o.y-center)/2);this.trust[o.i]=clip(.7*this.trust[o.i]+.3*o.v*o.f*o.c,0,1);o.q=this.trust[o.i]}
  this.observations=obs;this.estimate=estimate(obs,this.trust,this.kind);
  this.age++;
  if(this.phase==='G'){
    const own=this.q[this.direction*2].length+this.q[this.direction*2+1].length;
    const other=this.q[(1-this.direction)*2].length+this.q[(1-this.direction)*2+1].length;
    const switchNow=this.kind===0?this.age>=16:this.age>=26||(this.age>=10&&other>own+2)||(this.age>=10&&own===0&&other>0);
    if(switchNow){this.phase='Y';this.age=0;this.decision='Amber · stop new entries';this.event(this.decision)}
  }else if(this.phase==='Y'&&this.age>=3){this.phase='R';this.age=0;this.decision='All red · mandatory clearance';this.event(this.decision)}
  else if(this.phase==='R'&&this.age>=2){
    m.checks++;
    if(truth>=this.estimate.lo-1e-8&&truth<=this.estimate.hi+1e-8)m.covered++;
    // Finite actions: release opposite axis vs hold all red. Release only when
    // candidate point supports it and (for shielded controllers) certified.
    let proposal=this.kind===0||this.estimate.point<=.75;
    let certified=this.kind===3?this.estimate.hi<=.75:this.kind===4?this.estimate.hi===0:true;
    let allow=proposal&&certified;this.decisionTrace={t,proposal,certified,allow,point:this.estimate.point,lo:this.estimate.lo,hi:this.estimate.hi,truth};
    if(allow){m.releases++;if(truth>0){m.unsafe++;this.event('Unsafe green release · conflicting vehicle still clearing','danger')}else this.event('Green authorized · conflict zone clear','good');
      this.direction=target;this.phase='G';this.age=0;this.decision=truth>0?'UNSAFE RELEASE':'Green authorized';
    }else{m.holds++;if(truth===0)m.falseHolds++;if(proposal&&!certified){m.shieldBlocks++;this.decision='Shield rejected release';if(this.age===2||this.age%5===0)this.event(this.decision,'warn')}else this.decision='Waiting for clearance evidence'}
    m.latencies.push((typeof performance!=='undefined'?performance.now():Date.now())-start);
  }
  if(this.phase==='G'){
    for(let l=this.direction*2;l<this.direction*2+2;l++){
      if(this.q[l].length&&t-this.lastService[l]>=2){
        let car=this.q[l].shift();this.lastService[l]=t;car.start=t;car.end=t+car.duration;this.active.push(car);m.entered++;
        if(this.clearTime(1-this.direction)>0)m.conflictAdmissions++;
      }
    }
    if(this.clearTime(1-this.direction)>0)m.exposure++;
  }
  if(this.clearTime(0)>0&&this.clearTime(1)>0)m.overlapSeconds++;
  let queue=this.q.reduce((s,a)=>s+a.length,0);m.queueSeconds+=queue;m.maxQueue=Math.max(m.maxQueue,queue);m.maxAge=Math.max(m.maxAge,this.phase==='R'?this.age:0);
  if(t%5===0){this.history.push({t,queue,unsafe:m.unsafe,delay:m.queueSeconds/Math.max(1,m.arrivals),trust:this.trust.reduce((a,b)=>a+b,0)/3,overlap:m.overlapSeconds});if(this.history.length>240)this.history.shift()}
  return this;
 }
 get stats(){
  const m=this.m,sorted=[...m.latencies].sort((a,b)=>a-b);
  return {time:this.t,forcedEntries:m.forcedEntries,redEntries:m.redEntries,overlapSeconds:m.overlapSeconds,arrivals:m.arrivals,completed:m.completed,releases:m.releases,unsafe:m.unsafe,unsafeRate:m.releases?100*m.unsafe/m.releases:null,delay:m.queueSeconds/Math.max(1,m.arrivals),queue:this.q.reduce((a,b)=>a+b.length,0),holds:m.holds,falseHolds:m.falseHolds,shieldBlocks:m.shieldBlocks,coverage:m.checks?100*m.covered/m.checks:null,checks:m.checks,conflictAdmissions:m.conflictAdmissions,exposure:m.exposure,latency:sorted.length?sorted[Math.ceil(sorted.length*.95)-1]:null,maxQueue:m.maxQueue,maxAllRed:m.maxAge};
 }
}
function batch({seeds=30,duration=600,scene=1,load=.30,intensity=.8,start=1000}={}){
 const rows=[];
 for(let i=0;i<seeds;i++)for(let k=0;k<5;k++){
  let s=new Sim(k,start+i,scene,load,intensity);for(let t=0;t<duration;t++)s.tick();
  rows.push({scenario:scenes[scene],seed:start+i,controller:names[k],...s.stats});
 }
 return rows;
}
function summary(rows){
 return names.map(name=>{let r=rows.filter(x=>x.controller===name),n=r.length||1;
  let sum=k=>r.reduce((a,b)=>a+(b[k]??0),0),avg=k=>sum(k)/n;
  return {controller:name,seeds:r.length,unsafe:sum('unsafe'),releases:sum('releases'),unsafeRate:sum('releases')?100*sum('unsafe')/sum('releases'):null,meanDelay:avg('delay'),meanCompleted:avg('completed'),holds:sum('holds'),falseHolds:sum('falseHolds'),shieldBlocks:sum('shieldBlocks'),coverage:sum('checks')?r.reduce((s,x)=>s+(x.coverage??0)*x.checks,0)/sum('checks'):null,conflictAdmissions:sum('conflictAdmissions'),meanMaxQueue:avg('maxQueue'),meanMaxAllRed:avg('maxAllRed'),forcedEntries:sum('forcedEntries'),redEntries:sum('redEntries'),overlapSeconds:sum('overlapSeconds'),exposure:sum('exposure')};
 });
}
function pairedCI(rows,metric='delay'){
 let b=rows.filter(x=>x.controller===names[1]),a=rows.filter(x=>x.controller===names[4]);
 let diffs=a.map(x=>x[metric]-b.find(y=>y.seed===x.seed)?.[metric]).filter(Number.isFinite),n=diffs.length;
 let mean=diffs.reduce((x,y)=>x+y,0)/(n||1),sd=Math.sqrt(diffs.reduce((s,x)=>s+(x-mean)**2,0)/Math.max(1,n-1));
 return {n,mean,low:mean-1.96*sd/Math.sqrt(n||1),high:mean+1.96*sd/Math.sqrt(n||1)};
}
const api={Sim,names,scenes,batch,summary,pairedCI,estimate,evidenceInterval,fault,hash};
if(typeof module!=='undefined')module.exports=api;else root.TR=api;
})(typeof globalThis!=='undefined'?globalThis:this);
