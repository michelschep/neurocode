const POP=60;
class Evo{
  constructor(saved){this.gen=1;this.hist=[];this.champ=saved?new Net(Float32Array.from(saved.w)):new Net();if(saved){this.gen=saved.gen;this.hist=saved.hist}
    this.pop=Array.from({length:POP},(_,i)=>saved?(i?this.mutate(this.champ.w,this.champ.w):new Net(this.champ.w.slice())):new Net());this.rival=this.champ;this.newGen()}
  newGen(){this.idx=0;this.fit=[];const s=(Math.random()*1e9)|0;
    if(this.pool){const bag=[...this.pool.pool].sort(()=>Math.random()-.5);this.matches=[0,1,2,3].map(i=>[bag[i%bag.length],s+i]);this.matches.push([this.pool.self?'self':bag[4%bag.length],s+4]);return}
    this.matches=[[0,s],[1+(this.gen%4),s+1],[4,s+2],[this.gen>30?5+(this.gen%3):1+((this.gen+2)%4),s+3],[this.gen>25?'self':2,s+4]]}
  score(net,[opp,seed]){const o=opp==='self'?{name:'Rival',col:'#fff',ai:neural(new Net(this.rival.w))}:{...SCRIPTS[opp],ai:SCRIPTS[opp].fn()};
    const sim=new Sim([{name:'NN',col:'#3ee6a8',ai:neural(net)},o],seed);sim.limit=900;while(!sim.over)sim.step();const[me,en]=sim.bots;
    let f=me.dealt*1.5-me.taken*.5+(me.aimN?me.aimSum/me.aimN:0)*60+Math.min(me.dist,1500)/100+me.scans/Math.max(1,me.died||sim.time)*60;
    if(me.alive&&!en.alive)f+=80+(900-sim.time)/10;return f}
  work(){const n=this.pop[this.idx];this.fit.push(this.matches.reduce((s,m)=>s+this.score(n,m),0)/this.matches.length);if(++this.idx===POP){this.breed();return true}return false}
  mutate(a,b){const s=Math.max(.08,.35*Math.pow(.99,this.gen));const w=new Float32Array(NW);for(let i=0;i<NW;i++){w[i]=Math.random()<.5?a[i]:b[i];if(Math.random()<.12)w[i]+=gauss()*s;if(Math.random()<.003)w[i]=gauss()}return new Net(w)}
  breed(){const r=this.pop.map((n,i)=>({n,f:this.fit[i]})).sort((a,b)=>b.f-a.f);this.champ=r[0].n;
    this.hist.push([r[0].f,this.fit.reduce((a,b)=>a+b)/POP]);if(this.hist.length>300)this.hist.shift();
    const pick=()=>{let b=POP;for(let i=0;i<4;i++)b=Math.min(b,Math.random()*POP|0);return r[b].n.w};
    const next=r.slice(0,5).map(x=>x.n);while(next.length<POP-3)next.push(this.mutate(pick(),pick()));while(next.length<POP)next.push(new Net());
    this.pop=next;this.gen++;if(this.gen%10===0)this.rival=this.champ;this.newGen()}
}

class League{
  constructor(saved){this.t={};for(const n of new Set(['NeuroBot','NeuroBot 2',...SCRIPTS.map(x=>x.name),...Object.keys(saved||{})]))this.add(n,saved&&saved[n])}
  add(n,old){if(Object.hasOwn(this.t,n))return;const r=this.t[n]={elo:1000,w:0,g:0,sg:0,shots:0,hits:0,miss:0,dmg:0,taken:0,kills:0,walls:0,...old};for(const k of Object.keys(r))r[k]=Number(r[k])||(k==='elo'?1000:0)}
  record(bots){if(bots.some(b=>!Object.hasOwn(this.t,b.name)))return;const place=b=>b.alive?1e9:b.died,d=bots.map(()=>0),k=24/(bots.length-1);
    bots.forEach((a,i)=>bots.forEach((b,j)=>{if(i===j)return;const sc=place(a)>place(b)?1:place(a)<place(b)?0:.5,ex=1/(1+Math.pow(10,(this.t[b.name].elo-this.t[a.name].elo)/400));d[i]+=k*(sc-ex)}));
    const alive=bots.filter(b=>b.alive);bots.forEach((b,i)=>{const r=this.t[b.name];r.elo+=d[i];r.g++;r.sg++;for(const k of ['shots','hits','miss','kills','walls','taken'])r[k]+=b[k];r.dmg+=b.dealt;if(alive.length===1&&alive[0]===b)r.w++})}
}
