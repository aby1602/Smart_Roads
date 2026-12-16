'use strict';
const canvas=document.getElementById('city'), ctx=canvas.getContext('2d');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
document.getElementById('explore').addEventListener('click',()=>window.location.assign('problems.html'));
let W=1,H=1,D=1,S=1,CX=0,CY=0,elapsed=0,clock=0,last=0;
const R=122, far=1900;
function resize(){W=innerWidth;H=innerHeight;D=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(W*D);canvas.height=Math.round(H*D);ctx.setTransform(D,0,0,D,0,0)}
window.addEventListener('resize',()=>{resize(); if(reduced)frame(0)});resize();
function P(x,y,z=0){return [CX+(x-y)*.84*S,CY+((x+y)*.43-z)*S]}
function poly(points,fill,stroke,width=1){ctx.beginPath();for(let i=0;i<points.length;i++)i?ctx.lineTo(...points[i]):ctx.moveTo(...points[i]);ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function plane(x,y,w,h,z,fill,stroke){poly([P(x,y,z),P(x+w,y,z),P(x+w,y+h,z),P(x,y+h,z)],fill,stroke,Math.max(.5,S*.65))}
function line3(a,b,color,width=1,dash=[]){ctx.beginPath();ctx.moveTo(...P(...a));ctx.lineTo(...P(...b));ctx.strokeStyle=color;ctx.lineWidth=Math.max(.5,width*S);ctx.setLineDash(dash.map(v=>v*S));ctx.stroke();ctx.setLineDash([])}
function block(x,y,w,h,z,height,top,front,right,stroke){const t=z+height;poly([P(x+w,y,z),P(x+w,y+h,z),P(x+w,y+h,t),P(x+w,y,t)],right,stroke,.7);poly([P(x,y+h,z),P(x+w,y+h,z),P(x+w,y+h,t),P(x,y+h,t)],front,stroke,.7);plane(x,y,w,h,t,top,stroke)}
function screenCircle(x,y,r,color,glow=0){if(glow){ctx.shadowColor=color;ctx.shadowBlur=glow*S}ctx.beginPath();ctx.arc(x,y,Math.max(.65,r*S),0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.shadowBlur=0}
function worldCircle(x,y,z,r,color,width=1){ctx.beginPath();for(let i=0;i<=44;i++){let a=i*Math.PI*2/44,p=P(x+Math.cos(a)*r,y+Math.sin(a)*r,z);i?ctx.lineTo(...p):ctx.moveTo(...p)}ctx.strokeStyle=color;ctx.lineWidth=Math.max(.7,S*width);ctx.stroke()}
const rand=(n)=>((Math.sin(n*127.1+311.7)*43758.5453)%1+1)%1;
const buildings=[],trees=[],streetlights=[],sensors=[];
for(let sx of [-1,1])for(let sy of [-1,1]){
 const start=148;
 for(let x=0;x<5;x++)for(let y=0;y<5;y++){
  let i=x*5+y+(sx===1?37:0)+(sy===1?101:0);let wx=148+x*245+(x?20:35),wy=148+y*245+35;
  let bw=141+rand(i+2)*42,bh=130+rand(i+3)*53;
  let bx=sx===1?wx:-wx-bw,by=sy===1?wy:-wy-bh;
  let front=sx>0&&sy>0;let height=(front?25:58)+rand(i+4)*(front?88:155);if((x+y===0)&&front)height=26;
  buildings.push({x:bx,y:by,w:bw,d:bh,h:height,id:i});
  trees.push({x:sx*(wx-17),y:sy*(wy-14),r:13+rand(i+5)*9,id:i});
  trees.push({x:sx*(wx+bw+18),y:sy*(wy+bh+12),r:12+rand(i+8)*9,id:i+56});
 }
 // Roadside planted strips and lights follow each approach.
 for(let m=236;m<1700;m+=230){
  streetlights.push({x:sx*m,y:sy*140,dx:0,dy:-sy});
  streetlights.push({x:sx*140,y:sy*m,dx:-sx,dy:0});
  trees.push({x:sx*(m+65),y:sy*170,r:14,id:m+sx+sy});
  trees.push({x:sx*170,y:sy*(m+65),r:13,id:m+sx-sy});
 }
}
const signalPositions=[
 {x:-157,y:108,axis:'x',dx:1,dy:0},{x:157,y:-108,axis:'x',dx:-1,dy:0},
 {x:-108,y:-157,axis:'y',dx:0,dy:1},{x:108,y:157,axis:'y',dx:0,dy:-1}
];
sensors.push({x:-175,y:-170},{x:175,y:170},{x:-175,y:170},{x:175,y:-170});
const lanes=[];
for(let axis of ['x','y'])for(let dir of [1,-1])for(let lane of [0,1]){
 let offset=(lane===0?29:82)*dir*(axis==='x'?1:-1),cars=[];
 for(let i=0;i<8;i++){let id=lanes.length*17+i,tone=['#8ca9ab','#c0ccca','#507a7b','#b2a59a','#799aab','#bdc5bd','#567588','#aebdbb'][Math.floor(rand(id+16)*8)];
  let q=-1420+i*335+rand(id+5)*125;if(axis==='y'&&q>-205&&q<205)q=224+rand(id+22)*60;cars.push({q,speed:95+rand(id+3)*25,tone,id,len:45+rand(id+8)*12,width:24});
 }
 lanes.push({axis,dir,offset,cars});
}
function phase(t){let p=t%26;return p<8.5?['green','red']:p<10.5?['amber','red']:p<13?['red','red']:p<21.5?['red','green']:p<23.5?['red','amber']:['red','red']}
function update(dt){let [x,y]=phase(clock);for(let lane of lanes){let light=lane.axis==='x'?x:y;lane.cars.sort((a,b)=>b.q-a.q);let prev=null;for(let c of lane.cars){let target=105+rand(c.id+3)*28,stop=-165-c.len/2;
 if(light!=='green'&&c.q<=stop){let dist=stop-c.q;target=Math.min(target,Math.sqrt(Math.max(0,2*135*dist)),Math.max(0,dist*2.4))}
 if(prev)target=Math.min(target,Math.max(0,(prev.q-c.q-prev.len-19)*2.1));
 let delta=target-c.speed;c.speed+=Math.max(-190*dt,Math.min(delta,77*dt));let next=c.q+Math.max(0,c.speed)*dt;
 if(light!=='green'&&c.q<=stop&&next>=stop){next=stop;c.speed=0}
 if(prev&&next>prev.q-prev.len-19&&c.q<=prev.q-prev.len-19){next=prev.q-prev.len-19;c.speed=Math.min(c.speed,prev.speed)}
 c.q=next;if(c.q>1770){prev={q:c.q,len:c.len,speed:c.speed};c.q=-1770-rand(c.id)*110;c.speed=90}else prev=c}}
}
function road(){
 plane(-far,-far,far*2,far*2,0,'#14272a');
 // Ground lots, pavement and curbs
 for(let sx of [-1,1])for(let sy of [-1,1]){
  let x=sx>0?R:-far,y=sy>0?R:-far;
  plane(x,y,far-R,far-R,1,'#23383a');
  // alternating lots with small side streets
  for(let n=0;n<5;n++){let a=148+n*245;let xa=sx>0?a:-a-225,ya=sy>0?a:-a-225;
   plane(xa,sy>0?148:-far,225,far-148,2,'#2b4444','#2d4b4a');
   plane(sx>0?148:-far,ya,far-148,225,2,'#274142');
  }
 }
 plane(-far,-R-15,2*far,2*(R+15),4,'#6b7c78');plane(-R-15,-far,2*(R+15),2*far,4,'#6b7c78');
 plane(-far,-R-9,2*far,2*(R+9),3.5,'#3f5756');plane(-R-9,-far,2*(R+9),2*far,3.5,'#3f5756');
 plane(-far,-R,2*far,R*2,3,'#222e34');plane(-R,-far,R*2,2*far,3,'#222e34');
 // subtle asphalt center and edge lines
 for(let s of [-1,1]){
  line3([-far,s*R,3.2],[far,s*R,3.2],'#648b88aa',1.2);
  line3([s*R,-far,3.2],[s*R,far,3.2],'#648b88aa',1.2);
  for(let o of [57,-57]){
   line3([s*far,o,3.3],[s*160,o,3.3],'#c4d5ceac',1.7,[30,22]);
   line3([o,s*far,3.3],[o,s*160,3.3],'#c4d5ceac',1.7,[30,22]);
  }
  line3([s*far,0,3.5],[s*160,0,3.5],'#d4ae76a0',2.4);
  line3([0,s*far,3.5],[0,s*160,3.5],'#d4ae76a0',2.4);
  // stop lines and reflective crossings
  line3([s*164,-R+6,3.5],[s*164,R-6,3.5],'#e3eae3c0',3);
  line3([-R+6,s*164,3.5],[R-6,s*164,3.5],'#e3eae3c0',3);
  for(let r=-110;r<110;r+=17){
    plane(s>0?139:-151,r,12,8,3.3,'#b8ccc5ae');
    plane(r,s>0?139:-151,8,12,3.3,'#b8ccc5ae');
  }
  // side pedestrian curbs
  for(const a of [-1,1]){plane(s>0?148:-228,a>0?134:-148,80,14,4.5,'#8ca29d');plane(a>0?134:-148,s>0?148:-228,14,80,4.5,'#8ca29d')}
 }
 // centered subtle intersection box and data lane marking
 for(let i=-42;i<=42;i+=42){line3([-110,i,3.4],[110,i,3.4],'#4c696b4b',1,[12,18]);line3([i,-110,3.4],[i,110,3.4],'#4c696b4b',1,[12,18])}
 // roadside strips and lane indicators glow
 for(let s of [-1,1])for(let n=200;n<far;n+=120){
  for(let a of [-1,1]){
   plane(s*n,a*(R-7),11,2.5,4,'#71d2c7c0');
   plane(a*(R-7),s*n,2.5,11,4,'#71d2c7c0');
  }
 }
}
function building(b){
 const {x,y,w,d,h,id}=b,shadow=10+h*.13;
 plane(x+shadow,y+shadow,w,d,2,'#14292d');
 let roof=['#42605e','#3c5559','#536864','#334e54'][Math.floor(rand(id+4)*4)];
 block(x,y,w,d,4,h,roof,'#233d43','#152d35','#4a646050');
 plane(x+6,y+6,w-12,d-12,h+5,'#385159','#7c999451');
 // roof equipment and parapet strips
 block(x+15,y+16,w*.27,d*.22,h+5,7,'#738985','#29424a','#243d45');
 block(x+w*.55,y+d*.52,w*.27,d*.25,h+5,5,'#5d7675','#29424a','#243d45');
 for(let i=0;i<3;i++){line3([x+18+i*8,y+20,h+12],[x+18+i*8,y+d*.21,h+12],'#92b2a780',1)}
 let floors=Math.max(1,Math.floor(h/22));for(let k=0;k<floors;k++){let z=13+k*20;if(z+11>h)break;
  for(let i=13;i<w-12;i+=24){let lit=rand(id*100+k*10+i)>.71,col=lit?'#93c8b5bb':'#19313a';poly([P(x+i,y+d+.4,z),P(x+i+10,y+d+.4,z),P(x+i+10,y+d+.4,z+9),P(x+i,y+d+.4,z+9)],col)}
  for(let i=13;i<d-12;i+=23){let lit=rand(id*300+k*10+i)>.81,col=lit?'#88b3a9a9':'#142831';poly([P(x+w+.4,y+i,z),P(x+w+.4,y+i+10,z),P(x+w+.4,y+i+10,z+9),P(x+w+.4,y+i,z+9)],col)}
 }
 for(let i=12;i<w-10;i+=45)line3([x+i,y+d+.6,4],[x+i,y+d+.6,h],'#71918a25',1);
}
function tree(t){
 const {x,y,r,id}=t;plane(x-r*.65,y-r*.65,r*1.3,r*1.3,3.5,'#1d3435');
 line3([x,y,4],[x,y,28],'#69766b',2.5);let [cx,cy]=P(x,y,30+r*.45);let rad=r*S;
 ctx.beginPath();ctx.ellipse(cx,cy,rad,rad*.93,0,0,Math.PI*2);let grad=ctx.createRadialGradient(cx-rad*.33,cy-rad*.37,0,cx,cy,rad);grad.addColorStop(0,'#52786d');grad.addColorStop(.6,'#2b514e');grad.addColorStop(1,'#192f34');ctx.fillStyle=grad;ctx.fill();
}
function lamp(l){let {x,y,dx,dy}=l;let z=79;line3([x,y,5],[x,y,z],'#668582',2.3);line3([x,y,z],[x+dx*38,y+dy*38,z+2],'#668582',2.4);
 let [a,b]=P(x+dx*39,y+dy*39,z+1);screenCircle(a,b,2.8,'#d7f9df',11);
 let g=P(x+dx*42,y+dy*42,4);let r=38*S,gr=ctx.createRadialGradient(g[0],g[1],0,g[0],g[1],r);gr.addColorStop(0,'#c6ead619');gr.addColorStop(1,'#c6ead600');ctx.fillStyle=gr;ctx.fillRect(g[0]-r,g[1]-r,2*r,2*r)
}
function sensor(s){
 const {x,y}=s;block(x-7,y-7,14,14,4,12,'#628982','#254849','#17383d');line3([x,y,14],[x,y,48],'#567e7a',2.3);let [a,b]=P(x,y,49);screenCircle(a,b,4,'#72fae2',10);
}
function trafficLight(s,lights){const {x,y,axis}=s;line3([x,y,4],[x,y,78],'#8ea4a2',3.6);block(x-5,y-5,10,10,78,28,'#425958','#222e32','#15282b');
 let kind=axis==='x'?lights[0]:lights[1];const pos=P(x+5,y+5,100);
 const colors=['red','amber','green'],cl=['#ff6759','#ffd16a','#56f2aa'];
 colors.forEach((c,i)=>{screenCircle(pos[0],pos[1]+i*9*S,3.5,c===kind?cl[i]:'#3b504e',c===kind?11:0)})
}
function carWorld(l,c){
 let q=c.q*l.dir; return l.axis==='x'?{x:q,y:l.offset}:{x:l.offset,y:q};
}
function car(l,c){
 let {x,y}=carWorld(l,c),horizontal=l.axis==='x',length=c.len,width=c.width,wx=horizontal?length:width,wy=horizontal?width:length;
 let bx=x-wx/2,by=y-wy/2,z=5;
 plane(bx+5,by+5,wx+5,wy+5,3.6,'#0a141ba0');block(bx,by,wx,wy,z,11,c.tone,'#305255','#243e46','#172e32');
 let cx=horizontal?bx+length*.29:bx+3,cy=horizontal?by+3:by+length*.29;
 block(cx,cy,horizontal?length*.42:width-6,horizontal?width-6:length*.42,16,8,'#3c626c','#152f3a','#173b43','#85b1aa50');
 plane(cx+2,cy+2,(horizontal?length*.42:width-6)-4,(horizontal?width-6:length*.42)-4,24.5,'#688f90');
 // headlights and tail lamps
 let dx=horizontal?l.dir:0,dy=horizontal?0:l.dir,tx=-dy,ty=dx;
 for(let m of [-1,1]){
  let a=P(x+dx*(length*.5)+tx*m*(width*.29),y+dy*(length*.5)+ty*m*(width*.29),10);
  let b=P(x-dx*(length*.5)+tx*m*(width*.29),y-dy*(length*.5)+ty*m*(width*.29),10);
  screenCircle(a[0],a[1],2.2,'#ecfbea',6);screenCircle(b[0],b[1],1.7,c.speed<12?'#ff665d':'#f59a86',c.speed<12?6:1);
 }
 if(c.speed>18){poly([P(x+dx*length*.5+tx*7,y+dy*length*.5+ty*7,3.8),P(x+dx*(length*.5+73)+tx*21,y+dy*(length*.5+73)+ty*21,3.8),P(x+dx*(length*.5+73)-tx*21,y+dy*(length*.5+73)-ty*21,3.8),P(x+dx*length*.5-tx*7,y+dy*length*.5-ty*7,3.8)],'#d7fff20c')}
}
function dataEffects(){
 const pulse=(clock*.48)%1;
 for(let s of sensors){for(let k=0;k<2;k++){let p=(pulse+k*.5)%1;worldCircle(s.x,s.y,5,25+p*74,'rgba(102,235,210,'+((1-p)*.24)+')',1.4)}}
 const lines=[[sensors[0],sensors[1]],[sensors[2],sensors[3]]];for(let [a,b] of lines){line3([a.x,a.y,7],[b.x,b.y,7],'#7debd22e',1,[6,12]);let p=(clock*.28)%1;let pos=P(a.x+(b.x-a.x)*p,a.y+(b.y-a.y)*p,9);screenCircle(pos[0],pos[1],2.8,'#9ffde5',10)}
}
function onscreen(x,y,z=0,margin=180){let p=P(x,y,z);return p[0]>-margin && p[0]<W+margin && p[1]>-margin&&p[1]<H+margin}
function render(){
 ctx.setTransform(D,0,0,D,0,0);ctx.fillStyle='#0b191d';ctx.fillRect(0,0,W,H);
 const t=Math.min(1,elapsed/3.5),ease=1-Math.pow(1-t,3);
 let base=Math.min(W/830,H/620);if(W/H>1.55)base=Math.min(W/1150,H/645);if(W/H<.8)base=Math.min(W/570,H/730);
 S=base*(.79+ease*.21);CX=W*.51;CY=H*(.47-ease*.025);
 road();dataEffects();
 let objects=[];
 for(let b of buildings)if(onscreen(b.x+b.w/2,b.y+b.d/2,b.h/2,270))objects.push({depth:b.x+b.y+b.w+b.d,draw:()=>building(b)});
 for(let p of trees)if(onscreen(p.x,p.y,20,90))objects.push({depth:p.x+p.y+7,draw:()=>tree(p)});
 for(let l of streetlights)if(onscreen(l.x,l.y,48,100))objects.push({depth:l.x+l.y,draw:()=>lamp(l)});
 for(let s of sensors)objects.push({depth:s.x+s.y,draw:()=>sensor(s)});
 const lights=phase(clock);for(let s of signalPositions)objects.push({depth:s.x+s.y,draw:()=>trafficLight(s,lights)});
 for(let l of lanes)for(let c of l.cars){let p=carWorld(l,c);if(onscreen(p.x,p.y,10,100))objects.push({depth:p.x+p.y+22,draw:()=>car(l,c)})}
 objects.sort((a,b)=>a.depth-b.depth);for(let o of objects)o.draw();
}
function frame(now){const dt=last?Math.min((now-last)/1000,.045):0;last=now;if(reduced){elapsed=4;clock=3;render();return}elapsed+=dt;clock+=dt;update(dt);render();requestAnimationFrame(frame)}
requestAnimationFrame(frame);
