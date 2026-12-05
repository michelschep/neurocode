/* A brain returns [throttle, bodyTurn, gunTurn, firePower, radarTurn?], throttle/turns in -1..1; no radarTurn = auto lock */
function neural(net){const inp=new Float32Array(NI);return(b,s)=>{
  const t=b.tgt,age=t?s.time-t.time:99;
  let d=800,bg=0,bb=0,lat=0,adv=0,en=100;
  if(t){const dx=t.x-b.x,dy=t.y-b.y,a=Math.atan2(dy,dx);d=Math.hypot(dx,dy);bg=wrap(a-b.gun);bb=wrap(a-b.head);lat=t.v*Math.sin(t.head-a)/8;adv=t.v*Math.cos(t.head-a)/8;en=t.e}
  const wall=a=>{const c=Math.cos(a),n=Math.sin(a);const tx=c>0?(W-b.x)/c:c<0?-b.x/c:1e4,ty=n>0?(H-b.y)/n:n<0?-b.y/n:1e4;return Math.min(1,Math.min(tx,ty)/250)};
  inp.set([bg/Math.PI,Math.tanh(bg*6),Math.sin(bb),Math.cos(bb),d/600,lat,adv,b.v/8,b.heat>0?0:1,b.e/100,en/100,wall(b.head),wall(b.head+Math.PI),wall(b.head+Math.PI/2),Math.min(1,age/20),Math.sin(s.time/12),t?Math.tanh(wrap(Math.atan2(t.y-b.y,t.x-b.x)-b.radar)*4):0,b.fired?Math.max(0,1-(s.time-b.fired.time)/30):0]);
  const o=net.run(inp);
  return[o[0],o[1],o[2],o[3]>0?.1+o[3]*2.9:0,o[4]]}}

function aim(b,t,p,lead){let x=t.x,y=t.y;if(lead){const n=Math.hypot(x-b.x,y-b.y)/(20-3*p);x=clamp(x+Math.cos(t.head)*t.v*n,R,W-R);y=clamp(y+Math.sin(t.head)*t.v*n,R,H-R)}return wrap(Math.atan2(y-b.y,x-b.x)-b.gun)}
const turnTo=(a,max)=>clamp(a/max,-1,1);
const SCRIPTS=[
 {name:'Sitting Duck',col:'#d9c35b',fn:()=>()=>[0,0,0,0]},
 {name:'Spinner',col:'#c97bff',fn:()=>(b)=>{const t=b.tgt;if(!t)return[.6,.7,1,0];const a=aim(b,t,1,false);return[.6,.7,turnTo(a,20*D),Math.abs(a)<.1?1:0]}},
 {name:'Rammer',col:'#ff6b5e',fn:()=>(b)=>{const t=b.tgt;if(!t)return[0,0,1,0];const bb=wrap(Math.atan2(t.y-b.y,t.x-b.x)-b.head),a=aim(b,t,2,false),d=Math.hypot(t.x-b.x,t.y-b.y);return[1,turnTo(bb,10*D),turnTo(a,20*D),d<150&&Math.abs(a)<.15?3:0]}},
 {name:'Wall Hugger',col:'#6aa8ff',fn:()=>{let side=0;return(b)=>{const g=[[W-50,50],[W-50,H-50],[50,H-50],[50,50]][side];if(Math.hypot(g[0]-b.x,g[1]-b.y)<60)side=(side+1)%4;const bb=wrap(Math.atan2(g[1]-b.y,g[0]-b.x)-b.head),t=b.tgt,a=t?aim(b,t,1.5,false):1;return[Math.abs(bb)<.8?.8:.2,turnTo(bb,8*D),turnTo(a,20*D),t&&Math.abs(a)<.08?1.5:0]}}},
 {name:'Strafer',col:'#ff9f43',fn:()=>{let dir=1;return(b,s)=>{if(s.rnd()<.03||b.hitWall)dir=-dir;const t=b.tgt;if(!t)return[dir,0,1,0];const bb=wrap(Math.atan2(t.y-b.y,t.x-b.x)-b.head+Math.PI/2),a=aim(b,t,1.2,true);return[dir,turnTo(bb,8*D),turnTo(a,20*D),Math.abs(a)<.08?1.2:0]}}}
];

/* Advanced bots: simplified takes on RoboWiki strategies */
const BINS=31,mea=sp=>Math.asin(8/sp),gfIndex=g=>clamp(Math.round((g+1)/2*(BINS-1)),0,BINS-1);
function peak(bins){let k=15,best=-1;for(let i=0;i<BINS;i++){const v=bins[i]+.5*((bins[i-1]||0)+(bins[i+1]||0));if(v>best+1e-9){best=v;k=i}}return best>0?k/(BINS-1)*2-1:0}
/* drive towards a heading, forwards or backwards, whichever needs less turning */
function drive(b,ang,speed){let a=wrap(ang-b.head),d=1;if(Math.abs(a)>Math.PI/2){a=wrap(a+Math.PI);d=-1}return[d*speed,turnTo(a,8*D)]}
function smooth(x,y,ang,o){for(let i=0;i<24;i++){const px=x+Math.cos(ang)*110,py=y+Math.sin(ang)*110;if(px>30&&px<W-30&&py>30&&py<H-30)break;ang+=o*.15}return ang}
function gfGun(mem){const waves=[];function run(b,s){const t=b.tgt;if(!t){run.last=null;return[0,0]}
  const dist=Math.hypot(t.x-b.x,t.y-b.y),abs=Math.atan2(t.y-b.y,t.x-b.x),lat=t.v*Math.sin(t.head-abs),p=dist<150?3:Math.min(1.7,b.e/8),sp=20-3*p;
  const seg=t.id+':'+(Math.abs(lat)<2?0:Math.abs(lat)<6?1:2)+(dist<300?'n':'f'),dir=lat<0?-1:1,bins=mem[seg]||(mem[seg]=new Array(BINS).fill(0));
  for(let i=waves.length-1;i>=0;i--){const w=waves[i];if(w.id!==t.id)continue;if((s.time-w.time)*w.sp>=Math.hypot(t.x-w.x,t.y-w.y)){w.bins[gfIndex(wrap(Math.atan2(t.y-w.y,t.x-w.x)-w.abs)/mea(w.sp)*w.dir)]++;waves.splice(i,1)}else if(s.time-w.time>100)waves.splice(i,1)}
  if(s.time-t.time<2)waves.push({id:t.id,x:b.x,y:b.y,abs,sp,dir,time:s.time,bins});
  const gf=peak(bins);run.last={abs,dir,gf,mea:mea(sp),p};const a=wrap(abs+dir*gf*mea(sp)-b.gun);return[turnTo(a,20*D),Math.abs(a)<.07?p:0]}
  return run}
function waveSurfer(mem){const danger=mem.danger||(mem.danger=Array.from({length:BINS},(_,i)=>{const g=i/(BINS-1)*2-1;return Math.exp(-g*g*40)+.6*Math.exp(-(g-.7)*(g-.7)*25)}));
  const gun=gfGun(mem.gun||(mem.gun={}));let waves=[],seenShot=-1,seenHit=-1,orbit=1;
  function run(b,s){const f=b.fired;
    if(f&&f.time!==seenShot){seenShot=f.time;const abs=Math.atan2(b.y-f.y,b.x-f.x),lat=b.v*Math.sin(b.head-abs);waves.push({x:f.x,y:f.y,sp:20-3*f.p,time:f.time-1,abs,dir:lat<0?-1:1})}
    const h=b.hitBy;if(h&&h.time!==seenHit){seenHit=h.time;const w=waves.find(w=>Math.abs((h.time-w.time)*w.sp-Math.hypot(b.x-w.x,b.y-w.y))<45);if(w){const k=gfIndex(wrap(Math.atan2(b.y-w.y,b.x-w.x)-w.abs)/mea(w.sp)*w.dir);for(let i=0;i<BINS;i++)danger[i]+=2/(1+(i-k)*(i-k))}}
    waves=waves.filter(w=>(s.time-w.time)*w.sp<Math.hypot(b.x-w.x,b.y-w.y)+20);
    const t=b.tgt,[gt,fp]=gun(b,s);run.last={gun:gun.last,wave:null,danger:[0,0,0]};if(!t)return[0,0,1,0];
    const w=waves.slice().sort((p,q)=>(Math.hypot(b.x-p.x,b.y-p.y)-(s.time-p.time)*p.sp)/p.sp-(Math.hypot(b.x-q.x,b.y-q.y)-(s.time-q.time)*q.sp)/q.sp)[0];
    const c=w||t,from=Math.atan2(b.y-c.y,b.x-c.x),far=Math.hypot(b.x-c.x,b.y-c.y)<250?.35:-.05;
    const heading=o=>smooth(b.x,b.y,from+o*(Math.PI/2-far),o);
    if(w){let best=1e9,pick=[orbit,8];for(const[o,spd]of[[1,8],[-1,8],[orbit,0]]){let x=b.x,y=b.y,v=Math.abs(b.v);const flip=o!==orbit;if(flip)v=-v;
        for(let n=1;n<60;n++){v=spd?Math.min(8,v+(v<0?2:1)):Math.max(0,v-2);const a=smooth(x,y,Math.atan2(y-w.y,x-w.x)+o*(Math.PI/2-far),o);x=clamp(x+Math.cos(a)*v,R,W-R);y=clamp(y+Math.sin(a)*v,R,H-R);if((s.time+n-w.time)*w.sp>=Math.hypot(x-w.x,y-w.y))break}
        const d=danger[gfIndex(wrap(Math.atan2(y-w.y,x-w.x)-w.abs)/mea(w.sp)*w.dir)];run.last.wave=w;run.last.danger[spd?(o>0?0:1):2]=d;if(d<best){best=d;pick=[o,spd]}}
      orbit=pick[0];const[th,bt]=drive(b,heading(orbit),pick[1]/8);return[th,bt,gt,fp]}
    const[th,bt]=drive(b,heading(orbit),1);return[th,bt,gt,fp]}
  return run}
function minRisk(){let goal=null,last=[];return(b,s)=>{const foes=Object.values(b.seen).filter(f=>s.bots[f.id].alive&&s.time-f.time<120),t=b.tgt;
  const risk=(x,y)=>{let r=0;for(const f of foes){const dx=f.x-x,dy=f.y-y,d2=dx*dx+dy*dy+100;r+=(f.e+30)/100/d2*(1+Math.abs(Math.cos(Math.atan2(y-b.y,x-b.x)-Math.atan2(dy,dx))))}
    for(const[cx,cy]of[[0,0],[W,0],[0,H],[W,H]])r+=.3/((cx-x)**2+(cy-y)**2+100);for(const[px,py]of last)r+=.08/((px-x)**2+(py-y)**2+400);return r};
  if(s.time%15===0){last.push([b.x,b.y]);if(last.length>5)last.shift()}
  if(!goal||Math.hypot(goal[0]-b.x,goal[1]-b.y)<25||s.time%12===0){let best=goal?risk(...goal)*.9:1e9;for(let i=0;i<24;i++){const a=i/24*PI2,r=90+s.rnd()*110,x=clamp(b.x+Math.cos(a)*r,35,W-35),y=clamp(b.y+Math.sin(a)*r,35,H-35),v=risk(x,y);if(v<best){best=v;goal=[x,y]}}}
  const[th,bt]=drive(b,Math.atan2(goal[1]-b.y,goal[0]-b.x),1);
  if(!t)return[th,bt,1,0];const p=Math.hypot(t.x-b.x,t.y-b.y)<200?2.4:1.2,a=aim(b,t,p,true);return[th,bt,turnTo(a,20*D),Math.abs(a)<.1?p:0]}}
SCRIPTS.push(
 {name:'WaveSurfer',col:'#ff6ec7',fn:(m={})=>waveSurfer(m)},
 {name:'GF Gunner',col:'#4de1ff',fn:(m={})=>{const gun=gfGun(m);let dir=1;return(b,s)=>{const t=b.tgt,[gt,fp]=gun(b,s);if(!t)return[0,0,1,0];if(s.rnd()<.05||b.hitWall)dir=-dir;const o=dir,[th,bt]=drive(b,smooth(b.x,b.y,Math.atan2(b.y-t.y,b.x-t.x)+o*Math.PI/2,o),1);return[th,bt,gt,fp]}}},
 {name:'MinRisk',col:'#b8f35a',fn:()=>minRisk()});
