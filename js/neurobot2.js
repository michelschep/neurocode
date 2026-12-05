/* NeuroBot 2: learns from what the Robocode interface offers.
   A wave surfer with GuessFactor gun supplies a first answer; the network learns corrections on it.
   It only uses its own state, scans, its own bullet hits (OnBulletHit), hits taken and bot deaths. */
const SHAPE2=[22,10,4],NW2=(SHAPE2[0]+1)*SHAPE2[1]+(SHAPE2[1]+1)*SHAPE2[2];
/* output weights start at zero, so a new network behaves exactly like the baseline */
function newNet2(spread=0){const[ni,nh,no]=SHAPE2,w=new Float32Array(NW2);for(let i=0;i<NW2;i++)w[i]=gauss()*(i<(ni+1)*nh?.6:spread);return new Net(w,SHAPE2)}
function neuro2(net){return(mem={})=>{
  const surf=waveSurfer(mem);let prev=null,shot=null,turned=0,side=0;
  return(b,s)=>{const t=b.tgt;
    /* enemy fire: an energy drop between two scans that we did not cause and that is no wall crash */
    if(t&&prev&&prev.id===t.id&&t.time>prev.time&&t.time-prev.time<=2){
      const drop=prev.e-t.e,mine=b.myHit&&b.myHit.id===t.id&&s.time-b.myHit.time<=2,crash=Math.abs(prev.v)>2&&t.v===0&&(t.x<R+9||t.x>W-R-9||t.y<R+9||t.y>H-R-9);
      if(!mine&&!crash&&drop>=.099&&drop<=3.001)shot={time:s.time,p:drop,x:prev.x,y:prev.y}}
    const accel=t&&prev&&prev.id===t.id?clamp((Math.abs(t.v)-Math.abs(prev.v))/2,-1,1):0;
    const abs=t?Math.atan2(t.y-b.y,t.x-b.x):0,lat=t?t.v*Math.sin(t.head-abs):0;
    if(Math.abs(lat)>.5&&Math.sign(lat)!==side){side=Math.sign(lat);turned=s.time}
    if(t)prev={...t};
    const base=surf({...b,fired:shot},s),L=surf.last;
    if(!t||!L.gun)return base;
    const w=L.wave,top=Math.max(...L.danger,.001),dist=Math.hypot(t.x-b.x,t.y-b.y);
    const wall=a=>{const c=Math.cos(a),n=Math.sin(a);const tx=c>0?(W-b.x)/c:c<0?-b.x/c:1e4,ty=n>0?(H-b.y)/n:n<0?-b.y/n:1e4;return Math.min(1,Math.min(tx,ty)/250)};
    const o=net.run([L.gun.gf,dist/600,lat/8,t.v*Math.cos(t.head-abs)/8,b.v/8,b.e/100,t.e/100,wall(b.head),wall(b.head+Math.PI),
      Math.min(1,Math.min(t.x,W-t.x,t.y,H-t.y)/200),w?1:0,w?clamp((Math.hypot(b.x-w.x,b.y-w.y)-(s.time-w.time)*w.sp)/w.sp/40,0,1):1,w?(20-w.sp)/9:0,
      L.danger[0]/top,L.danger[1]/top,L.danger[2]/top,base[0],base[1],Math.min(1,(s.time-turned)/60),accel,
      b.hitBy?Math.max(0,1-(s.time-b.hitBy.time)/30):0,(s.bots.filter(x=>x.alive).length-1)/9]);
    /* corrections on the baseline: throttle, turn, aim (in GuessFactors) and fire power */
    const gf=clamp(L.gun.gf+.5*o[2],-1,1),err=wrap(L.gun.abs+L.gun.dir*gf*L.gun.mea-b.gun),power=clamp(L.gun.p*(1+.5*o[3]),.1,3);
    return[clamp(base[0]+o[0],-1,1),clamp(base[1]+o[1],-1,1),turnTo(err,20*D),Math.abs(err)<.07?power:0]}}}

/* Genetic training. A new champion only takes over when it beats the old one in a fresh series of duels. */
const POP2=40,FOES2=[5,6,5,7],CHECKS=40;
/* Opponent statistics take many rounds to build, so training starts from a memory the baseline has warmed up. */
const warm={};
function warmMem(opp){if(!warm[opp]){const mem={},ai=neuro2(newNet2());for(let i=0;i<12;i++){const sim=new Sim([{name:'NN2',ai:ai(mem)},{name:'x',ai:SCRIPTS[opp].fn()}],500+i);sim.limit=900;while(!sim.over)sim.step()}warm[opp]=JSON.stringify(mem)}return JSON.parse(warm[opp])}
class Evo2{
  constructor(saved){this.gen=1;this.hist=[];this.wins=0;
    this.champ=newNet2();if(saved){this.gen=saved.gen;this.hist=saved.hist||[];this.wins=saved.wins||0;this.champ=new Net(Float32Array.from(saved.w),SHAPE2)}
    this.pop=Array.from({length:POP2},(_,i)=>i?this.mutate(this.champ.w,this.champ.w):this.champ);this.newGen()}
  newGen(){this.idx=0;this.fit=[];this.check=null;const s=(Math.random()*1e9)|0;
    this.matches=[[FOES2[0],s],[FOES2[1],s+1],[FOES2[2],s+2],[FOES2[3],s+3],[[1,2,3,5,6,7][this.gen%6],s+4]]}
  score(net,[opp,seed]){const sim=new Sim([{name:'NN2',ai:neuro2(net)(warmMem(opp))},{name:'x',ai:SCRIPTS[opp].fn()}],seed);sim.limit=900;while(!sim.over)sim.step();const[me,en]=sim.bots;
    return me.dealt-en.dealt+(me.alive&&!en.alive?60:en.alive&&!me.alive?-60:0)}
  work(){if(this.check)return this.verify();
    const n=this.pop[this.idx];this.fit.push(this.matches.reduce((a,m)=>a+this.score(n,m),0)/this.matches.length);
    if(++this.idx===POP2){const r=this.pop.map((n,i)=>({n,f:this.fit[i]})).sort((a,b)=>b.f-a.f);this.ranked=r;this.idx=POP2-1;
      const best=r.find(x=>x.n!==this.champ);this.check={net:best.n,i:0,diffs:[],s:(Math.random()*1e9)|0}}
    return false}
  verify(){const c=this.check;for(let k=0;k<2;k++,c.i++){const m=[FOES2[c.i%FOES2.length],c.s+c.i];c.diffs.push(this.score(c.net,m)-this.score(this.champ,m))}
    if(c.i<CHECKS)return false;
    const mean=c.diffs.reduce((a,v)=>a+v,0)/CHECKS,se=Math.sqrt(c.diffs.reduce((a,v)=>a+(v-mean)**2,0)/(CHECKS-1)/CHECKS);
    if(mean>2&&mean>2*se){this.champ=c.net;this.wins++}
    this.breed();return true}
  mutate(a,b){const s=Math.max(.04,.2*Math.pow(.995,this.gen)),first=(SHAPE2[0]+1)*SHAPE2[1];const w=new Float32Array(NW2);
    for(let i=0;i<NW2;i++){w[i]=Math.random()<.5?a[i]:b[i];if(Math.random()<.1)w[i]+=gauss()*s*(i<first?1.5:.35)}return new Net(w,SHAPE2)}
  breed(){const r=this.ranked;this.hist.push([r[0].f,this.fit.reduce((a,b)=>a+b)/POP2]);if(this.hist.length>300)this.hist.shift();
    const pick=()=>{let b=POP2;for(let i=0;i<4;i++)b=Math.min(b,Math.random()*POP2|0);return r[b].n.w};
    const next=[this.champ,...r.slice(0,4).map(x=>x.n).filter(n=>n!==this.champ)];while(next.length<POP2-8)next.push(this.mutate(pick(),pick()));while(next.length<POP2)next.push(this.mutate(this.champ.w,this.champ.w));
    this.pop=next;this.gen++;this.newGen()}
}
