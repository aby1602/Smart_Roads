'use strict';
const $=id=>document.getElementById(id), TR=window.TR;
let sims=[],running=true,lastFrame=0,acc=0,lastPaint=0,lastRows=[],batchCfg=null,manualEvents=[];
const f=(x,d=1)=>Number.isFinite(x)?x.toFixed(d):'—', pct=x=>Number.isFinite(x)?f(x)+'%':'—';
const cfg=()=>({scene:+$('scene').value,load:+$('load').value/100,intensity:+$('intensity').value/100,seed:Math.max(1,Math.min(2147483647,Math.floor(+$('seed').value||1000)))});
function reset(){let c=cfg();sims=[new TR.Sim(+$('baseline').value,c.seed,c.scene,c.load,c.intensity),new TR.Sim(4,c.seed,c.scene,c.load,c.intensity)];acc=0;lastFrame=0;manualEvents=[];$('eventStatus').textContent='No manual events';render(true)}
function setRunning(v){running=v;$('play').textContent=v?'Pause':'Resume';$('state').textContent=v?'Running · paired traffic inputs':'Paused · live inputs frozen'}
function tick(){sims.forEach(s=>s.tick())}
function formatTime(t){return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')}
function phaseText(s){return s.phase==='R'?'ALL RED':(s.direction===0?'N–S':'E–W')+' '+(s.phase==='Y'?'AMBER':'GREEN')}
function phaseColor(s){return s.phase==='R'?'#ff777c':s.phase==='Y'?'#ffcb70':'#52e6c5'}
function metrics(id,s){const m=s.stats;$(id).innerHTML=[['Unsafe releases',m.unsafe,m.unsafe?'danger':'good'],['Delay proxy',f(m.delay)+'s',''],['Completed',m.completed,''],['Queued',m.queue,''],['Red/amber entries',m.redEntries,m.redEntries?'danger':''],['Overlap seconds',m.overlapSeconds,m.overlapSeconds?'warn':'']].map(([a,b,c])=>'<div class="metric"><label>'+a+'</label><strong class="'+c+'">'+b+'</strong></div>').join('')}
function drawMap(canvas,sim,fraction=0){
 const ctx=canvas.getContext('2d');let w=canvas.width,h=canvas.height,cx=w/2,cy=h/2,r=87;let mode=$('mapMode').value,day=mode==='day',z=+$('zoom').value||1;ctx.save();ctx.clearRect(0,0,w,h);ctx.translate(cx,cy);ctx.scale(z,z);ctx.translate(-cx,-cy);
 function rect(x,y,a,b,fill,stroke){ctx.fillStyle=fill;ctx.fillRect(x,y,a,b);if(stroke){ctx.strokeStyle=stroke;ctx.strokeRect(x,y,a,b)}}
 function line(x,y,X,Y,color,weight=1,dash=[]){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([])}
 function text(t,x,y,c='#a9becb',size=14,align='center'){ctx.fillStyle=c;ctx.font='600 '+size+'px system-ui';ctx.textAlign=align;ctx.fillText(t,x,y)}
 function circle(x,y,R,col){ctx.beginPath();ctx.arc(x,y,R,0,Math.PI*2);ctx.fillStyle=col;ctx.fill()}
 rect(0,0,w,h,day?'#abbbb0':'#142a31');
 // City blocks, pedestrian islands and lane markings. All animated geometry derives from state.
 for(const sx of [-1,1])for(const sy of [-1,1]){
  const X=sx<0?0:cx+r+14,Y=sy<0?0:cy+r+14,W=sx<0?cx-r-14:w-cx-r-14,H=sy<0?cy-r-14:h-cy-r-14;
  rect(X,Y,W,H,day?'#a4b7ac':'#1c3539');rect(X+10,Y+10,W-20,H-20,day?'#cdd7c6':'#253f41',day?'#91a597':'#365252');
  for(let i=0;i<4;i++){let tx=X+22+i*(W-44)/3,ty=Y+(sy<0?H-27:27);circle(tx,ty,10,'#294d45');circle(tx-2,ty-2,6,'#41685b')}
  rect(X+22,Y+(sy<0?22:45),Math.min(W-44,105),Math.max(25,H-92),'#38494b','#50605d');
  rect(X+28,Y+(sy<0?28:51),Math.min(W-56,93),Math.max(15,H-104),day?'#9daba9':'#314245');
  for(let gy=Y+56;gy<Y+H-40;gy+=25){for(let gx=X+35;gx<X+100;gx+=22){rect(gx,gy,11,7,day?'#dbe8e6':'#54828255')}}
  const bx=X+W-86,by=Y+(sy<0?23:42);rect(bx,by,57,60,day?'#899da3':'#344e56','#59767c');rect(bx+6,by+5,45,48,day?'#b7c7c6':'#45636a');line(bx+8,by+31,bx+49,by+31,'#6d9092',1);
  for(let j=0;j<4;j++)rect(bx+8+j*10,by+8,6,16,day?'#638f99':'#577e8f');
 }
 rect(cx-r-8,0,(r+8)*2,h,'#59676a');rect(0,cy-r-8,w,(r+8)*2,'#59676a');
 rect(cx-r,0,r*2,h,day?'#59636b':'#28343a');rect(0,cy-r,w,r*2,day?'#59636b':'#28343a');
 for(const s of [-1,1]){
   line(cx,cy+s*(r+12),cx,cy+s*h,'#b7a36c',2,[14,12]);line(cx+s*(r+12),cy,cx+s*w,cy,'#b7a36c',2,[14,12]);
   line(cx-r+4,cy+s*(r+15),cx-r+4,cy+s*h,'#79918f');line(cx+r-4,cy+s*(r+15),cx+r-4,cy+s*h,'#79918f');
   line(cx+s*(r+15),cy-r+4,cx+s*w,cy-r+4,'#79918f');line(cx+s*(r+15),cy+r-4,cx+s*w,cy+r-4,'#79918f');
   for(let i=-r+9;i<r-8;i+=15){rect(cx+i,cy+s*(r+2)-3,8,6,'#a3b0af');rect(cx+s*(r+2)-3,cy+i,6,8,'#a3b0af')}
 }
 rect(cx-r+4,cy-r+4,r*2-8,r*2-8,day?'#525e62':'#31444a');
 if(mode!=='clean'){let grad=ctx.createRadialGradient(cx,cy,4,cx,cy,r*1.2);grad.addColorStop(0,'#52e6c52a');grad.addColorStop(1,'#52e6c500');rect(cx-r,cy-r,2*r,2*r,grad);for(let i=-r+10;i<r;i+=21){line(cx-r+9,cy+i,cx+r-9,cy+i,'#77f1d115',1);line(cx+i,cy-r+9,cx+i,cy+r-9,'#77f1d115',1)}}
 let conflict=sim.clearTime(0)>0&&sim.clearTime(1)>0;
 ctx.save();ctx.strokeStyle=conflict?'#ff777c':'#52e6c577';ctx.setLineDash([5,7]);ctx.lineWidth=2;ctx.strokeRect(cx-r+9,cy-r+9,2*r-18,2*r-18);ctx.restore();
 if(conflict){rect(cx-r+9,cy-r+9,2*r-18,2*r-18,'#ff494920');text('CONFLICT',cx,cy+5,'#ff9ca1',14)}
 // Lane orientations (left-hand traffic).
 const lanes=[{x:cx+37,y:cy-r-12,dx:0,dy:1},{x:cx-37,y:cy+r+12,dx:0,dy:-1},{x:cx-r-12,y:cy-37,dx:1,dy:0},{x:cx+r+12,y:cy+37,dx:-1,dy:0}];
 function car(l,pos,color){let xx=l.x+l.dx*pos,yy=l.y+l.dy*pos;ctx.save();ctx.translate(xx,yy);ctx.rotate(Math.atan2(l.dy,l.dx));ctx.shadowColor='#0009';ctx.shadowBlur=4;
  rect(-18,-10,36,20,'#131d25');rect(-17,-9,34,18,color,'#24323a');ctx.shadowBlur=0;rect(-13,-7,8,14,'#1c343f');rect(3,-7,10,14,'#25414d');rect(-5,-7,8,14,color);rect(2,-7,1,14,'#aac2c5');rect(14,-7,3,5,'#fff2bd');rect(14,2,3,5,'#fff2bd');rect(-16,-7,3,5,'#ff686e');rect(-16,2,3,5,'#ff686e');ctx.restore()}
 const colors=['#98b9cc','#c7d1d0','#7cb5a5','#beac8e','#86a5e1'];
 for(let i=0;i<4;i++){const l=lanes[i],q=sim.q[i],vertical=i<2,cap=vertical?3:7;
   for(let j=0;j<Math.min(q.length,cap);j++)car(l,-22-j*37,colors[q[j].id%colors.length]);
   let xx=l.x-l.dx*(vertical?120:255),yy=l.y-l.dy*(vertical?120:255);
   if(q.length>cap)text('+'+(q.length-cap),xx,yy,'#fbdc90',14);
   let light=sim.phase!=='R'&&sim.direction===(i<2?0:1)?(sim.phase==='G'?'green':'amber'):'red';
   let x=l.x+(vertical?(i===0?49:-49):0),y=l.y+(!vertical?(i===2?-49:49):0);
   rect(x-9,y-23,18,46,'#0e171e','#77949b');['red','amber','green'].forEach((c,j)=>{let col=c===light?({red:'#ff6e75',amber:'#ffc75f',green:'#5df4c2'})[c]:'#384750';if(c===light){ctx.shadowColor=col;ctx.shadowBlur=13}circle(x,y-14+j*14,5.5,col);ctx.shadowBlur=0})
 }
 for(const v of sim.active){let progress=Math.min(.99,(sim.t+fraction-v.start)/v.duration),l=lanes[v.lane];if(mode!=='clean'){let pos=progress*(2*r+24);line(l.x,l.y,l.x+l.dx*pos,l.y+l.dy*pos,v.redEntry?'#ff777cbb':'#63e6ce55',3,[8,6]);}car(l,progress*(2*r+24),v.redEntry?'#ff777c':v.forced?'#ffcb70':colors[v.id%colors.length]);}
 // Sensor stations positioned outside the intersection.
 const sp=[[cx-r-22,cy-r-22],[cx+r+22,cy-r-22],[cx-r-22,cy+r+22]];
 if(mode!=='clean')for(let i=0;i<3;i++){let [x,y]=sp[i],o=sim.observations[i],col=o&&o.mode!=='healthy'?'#ff777c':'#52e6c5';ctx.strokeStyle=col;ctx.lineWidth=1.5;ctx.strokeRect(x-7,y-7,14,14);circle(x,y,3,col);ctx.globalAlpha=.37;ctx.beginPath();ctx.arc(x,y,15+((sim.t+fraction)%2)*6,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;text('S'+(i+1),x,y-14,col,12)}
 if(mode!=='clean')for(let i=0;i<3;i++){const [x,y]=sp[i];const o=sim.observations[i];const co=o&&o.mode!=='healthy'?'#ff777c44':'#52e6c544';line(x,y,cx,cy,co,1,[7,7]);}
 text('N',cx,20,'#d5e6e6');text('S',cx,h-11,'#d5e6e6');text('W',14,cy+5,'#d5e6e6');text('E',w-15,cy+5,'#d5e6e6');ctx.restore();
}
function graph(id,key){const c=$(id),ctx=c.getContext('2d'),w=c.width,h=c.height,p={l:42,r:15,t:12,b:27};ctx.clearRect(0,0,w,h);let hist=sims.map(s=>s.history),all=hist.flat();let hi=Math.max(4,...all.map(x=>x[key]));let start=Math.max(0,(all[0]?.t??0)-5),end=Math.max(start+20,...all.map(x=>x.t));ctx.font='12px system-ui';ctx.fillStyle='#a3b6c8';ctx.strokeStyle='#2b4051';ctx.lineWidth=1;ctx.textAlign='right';for(let i=0;i<=4;i++){let y=p.t+(h-p.t-p.b)*i/4;ctx.beginPath();ctx.moveTo(p.l,y);ctx.lineTo(w-p.r,y);ctx.stroke();ctx.fillText(String(Math.round(hi*(1-i/4))),p.l-7,y+4)}ctx.textAlign='center';for(let i=0;i<=4;i++){let x=p.l+(w-p.l-p.r)*i/4;ctx.fillText(Math.round(start+(end-start)*i/4)+'s',x,h-7)}
 hist.forEach((arr,i)=>{ctx.strokeStyle=i?'#52e6c5':'#79a7ff';ctx.lineWidth=2.5;ctx.beginPath();arr.forEach((v,j)=>{let x=p.l+(v.t-start)/(end-start)*(w-p.l-p.r),y=p.t+(1-v[key]/hi)*(h-p.t-p.b);j?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.stroke()})}
function render(full=false){let [b,t]=sims;if(!b||!t)return;
 drawMap($('bMap'),b,running?acc:0);drawMap($('tMap'),t,running?acc:0);
 if(!full)return;
 $('clock').textContent=formatTime(t.t);
 for(const [p,s] of [['b',b],['t',t]]){$(p+'Phase').textContent=phaseText(s);$(p+'Phase').style.color=phaseColor(s);$(p+'Decision').textContent=s.decision;$(p+'Decision').className='overlay '+(s.decision==='UNSAFE RELEASE'?'bad':s.phase==='R'?'warn':'');metrics(p+'Metrics',s);const signal=a=>'<span class="mini-signal">'+['red','amber','green'].map(c=>'<i class="'+c+' '+((s.phase==='R'||s.direction!==a?'red':s.phase==='Y'?'amber':'green')===c?'on':'')+'"></i>').join('')+'</span>';$(p+'Lights').innerHTML='<b>N–S</b>'+signal(0)+'<b>E–W</b>'+signal(1)+'<span>Phase age: '+s.age+' s</span>'}
 $('flowTrust').textContent=f(t.trust.reduce((a,b)=>a+b,0)/3,2);$('flowRange').textContent='['+f(t.estimate.lo,0)+', '+f(t.estimate.hi,0)+'] s';let dt=t.decisionTrace;
 $('flowProposal').textContent=dt?(dt.proposal?'Release green':'Hold all red'):'Waiting';
 $('flowPoint').textContent=dt?'Last check at '+formatTime(dt.t)+': '+f(dt.point,2)+' s point estimate':'Point estimate evaluated at all-red clearance.';
 $('flowAction').textContent=dt?(dt.allow?'Green released':'All-red hold'):'Waiting';
 $('flowReason').textContent=dt?(dt.allow?(dt.truth>0?'Unsafe release observed by test oracle.':'Interval approved release.'):(dt.proposal?'Supervisor blocked uncertain release.':'Point estimate did not propose release.')):'Only a certified clear interval authorizes a new green.';
 $('flow4').className='flowcard '+(dt?(dt.allow&&dt.truth>0?'dangerflow':dt.allow?'active':'warnflow'):'');
 $('shieldStatus').textContent=t.decision==='UNSAFE RELEASE'?'Unsafe release detected':t.phase==='R'?'All-red protection':'Safety supervisor';
 $('sensors').innerHTML=(t.observations.length?t.observations:[0,1,2].map(i=>({i,y:0,age:0,q:1,mode:'healthy'}))).map(o=>'<div class="sensor"><div>S'+(o.i+1)+' <span class="'+(o.mode==='healthy'?'muted':'danger')+'">'+o.mode+'</span></div><div>'+ (o.y===null?'—':o.y+' s')+'</div><div>'+o.age+' s</div><div class="trustbar"><div class="bar"><i style="width:'+o.q*100+'%;background:'+(o.q<.45?'#ff777c':'#52e6c5')+'"></i></div>'+f(o.q,2)+'</div></div>').join('');
 $('trueVal').textContent=t.truth+' s';$('rangeVal').textContent='['+f(t.estimate.lo,0)+', '+f(t.estimate.hi,0)+'] s';$('pairVal').textContent=t.estimate.pairs;
 $('audit').innerHTML=t.events.length?t.events.map(e=>'<div class="logrow"><time>'+formatTime(e.t)+'</time><span class="'+(e.type==='normal'?'':e.type)+'">'+e.msg+'</span></div>').join(''):'<p class="muted">Waiting for the first phase transition.</p>';
 graph('queueChart','queue');graph('unsafeChart','unsafe');
}
function frame(now){if(!lastFrame)lastFrame=now;let dt=Math.min(.3,(now-lastFrame)/1000);lastFrame=now;let changed=false;if(running){acc+=dt*+$('speed').value;while(acc>=1){tick();acc--;changed=true}}if(changed||now-lastPaint>50){render(changed);lastPaint=now}requestAnimationFrame(frame)}
function downloadCSV(rows,name){if(!rows.length)return;let keys=Object.keys(rows[0]);let csv=[keys.join(','),...rows.map(r=>keys.map(k=>'"'+String(r[k]??'').replaceAll('"','""')+'"').join(','))].join('\n');let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function showBatch(rows,c){lastRows=rows;batchCfg=c;let s=TR.summary(rows),b=s[1],t=s[4],ci=TR.pairedCI(rows),uc=TR.pairedCI(rows,'unsafe');
 $('batchLabel').textContent=TR.scenes[c.scene]+' · '+c.seeds+' paired seeds ('+c.start+'–'+(c.start+c.seeds-1)+') · '+c.duration+' s each · demand '+Math.round(c.load*100)+'%';
 $('results').innerHTML=s.map((r,i)=>'<tr class="'+(i===4?'full':'')+'"><td>'+r.controller+'</td><td>'+r.unsafe+' / '+r.releases+'</td><td>'+pct(r.unsafeRate)+'</td><td>'+f(r.meanDelay)+'</td><td>'+f(r.meanCompleted,0)+'</td><td>'+pct(r.coverage)+'</td><td>'+r.falseHolds+'</td><td>'+r.redEntries+'</td><td>'+r.overlapSeconds+'</td></tr>').join('');
 let delta=t.meanDelay-b.meanDelay;
 $('batchNote').innerHTML='<strong>TRUST-ROAD vs point estimator:</strong> '+t.unsafe+' vs '+b.unsafe+' unsafe releases. Paired difference in unsafe releases per trial '+f(uc.mean,2)+' (approx. 95% CI '+f(uc.low,2)+' to '+f(uc.high,2)+'). Mean delay difference '+(delta>=0?'+':'')+f(delta,2)+' s (approx. 95% CI '+f(ci.low,2)+' to '+f(ci.high,2)+'). '+(t.unsafe?'The complete controller still produced unsafe releases in this scenario.':'No unsafe releases were observed in these particular trials; this is not a universal guarantee.')+'';
 $('exportBatch').disabled=false;
}
function runBatch(){const c=cfg(),b={seeds:+$('nSeeds').value,duration:+$('duration').value,scene:c.scene,load:c.load,intensity:c.intensity,start:c.seed};$('runBatch').disabled=true;$('runBatch').textContent='Running…';$('batchNote').textContent='Executing deterministic paired simulation runs…';setTimeout(()=>{try{showBatch(TR.batch(b),b)}catch(e){$('batchNote').textContent='Benchmark error: '+e.message}finally{$('runBatch').disabled=false;$('runBatch').textContent='Run benchmark'}},20)}
$('play').onclick=()=>setRunning(!running);$('step').onclick=()=>{setRunning(false);acc=0;tick();render(true)};$('reset').onclick=reset;
for(const id of ['scene','baseline','seed'])$(id).onchange=()=>{reset();$('batchNote').textContent='Live configuration changed. Run benchmark to evaluate the new configuration.'};
for(const [id,output] of [['load','loadVal'],['intensity','intVal']]){$(id).oninput=()=>$(output).textContent=$(id).value+'%';$(id).onchange=()=>{reset();$('batchNote').textContent='Live configuration changed. Run benchmark to evaluate the new configuration.'}}
$('runBatch').onclick=runBatch;$('exportBatch').onclick=()=>downloadCSV(lastRows.map(r=>({...r,trialDuration:batchCfg.duration,trafficDemand:batchCfg.load,faultIntensity:batchCfg.intensity})),'trust-road-benchmark.csv');
$('csvLive').onclick=()=>downloadCSV(sims.map(s=>({controller:TR.names[s.kind],scenario:TR.scenes[s.scene],seed:s.seed,load:s.load,intensity:s.intensity,manualEvents:JSON.stringify(manualEvents),...s.stats})),'trust-road-live.csv');
function recordEvent(text){manualEvents.push({time:sims[0].t,text});$('eventStatus').textContent=text+' · '+formatTime(sims[0].t)}
 $('addCar').onclick=()=>{let l=+$('approach').value;sims.forEach(s=>s.addVehicle(l,false));recordEvent('Vehicle queued')};
 $('forceCar').onclick=()=>{let l=+$('approach').value;sims.forEach(s=>s.addVehicle(l,true));recordEvent('Crossing attempt queued')};
 $('inject').onclick=()=>{let sensor=+$('detector').value,mode=$('faultType').value;sims.forEach(s=>s.injectFault(sensor,mode,20));recordEvent('S'+(sensor+1)+' '+mode+' for 20 s')};
 for(const [id,cl] of [['compareView',''],['baselineView','focus-b'],['trustView','focus-t']])$(id).onclick=()=>{$('roadGrid').className='roadgrid '+cl;for(const k of ['compareView','baselineView','trustView'])$(k).classList.toggle('selected',k===id);render(true)};
 $('mapMode').onchange=$('zoom').onchange=()=>render(true);
 async function loadPublished(){try{
 let res;try{const url=location.hostname==='aby1602.github.io'?'benchmark-history.json':'https://aby1602.github.io/Smart_Roads/simulation/benchmark-history.json';res=await fetch(url+'?ts='+Date.now());if(!res.ok)throw Error('Unavailable')}catch{res=await fetch('benchmark-history.json?ts='+Date.now())}if(!res.ok)throw Error('Unavailable');let h=await res.json(),b=h.batches.at(-1);
 $('publishedInfo').textContent=h.batches.length+' recorded batches · Latest '+b.id+' · '+b.seeds+' paired seeds per scenario · '+b.duration+' simulated seconds/trial';
 $('publishedBody').innerHTML=b.scenarios.map(x=>{const p=x.summary[1],t=x.summary[4];return '<tr><td>'+x.scenario+'</td><td>'+p.seeds+'</td><td>'+p.unsafe+' / '+p.releases+'</td><td class="'+(t.unsafe?'danger':'good')+'">'+t.unsafe+' / '+t.releases+'</td><td>'+f(p.meanDelay)+'</td><td>'+f(t.meanDelay)+'</td><td>'+(t.overlapSeconds??'—')+'</td></tr>'}).join('');
 }catch(e){$('publishedInfo').textContent='No saved benchmark snapshot available. Run an experiment above.'}}
 $('refreshPublished').onclick=loadPublished;reset();runBatch();loadPublished();setInterval(loadPublished,60000);requestAnimationFrame(frame);
