const LKEY=KEY+'-leagues';let ls=null;try{ls=JSON.parse(localStorage.getItem(LKEY))}catch(e){}
let leagues={melee:new League(ls&&ls.melee),duel:new League(ls&&ls.duel)};
function showElo(){showStats();for(const [id,l] of [['eloMelee',leagues.melee],['eloDuel',leagues.duel]]){
  $(id).tBodies[0].innerHTML=known(l).map(([n,r],i)=>{const sc=SCRIPTS.find(x=>x.name===n);return `<tr><td>${i+1}</td><td style="color:${sc?sc.col:n==='NeuroBot 2'?'#ffd700':'#3ee6a8'}">${n}</td><td>${Math.round(r.elo)}</td><td>${r.w}</td><td>${r.g}</td><td>${r.g?Math.round(100*r.w/r.g)+'%':'–'}</td></tr>`}).join('')}
  $('eloNote').textContent='Counts only the battles shown in the arena. Clone battles are not rated. The neurobots are always the champion of that moment. Ratings are saved '+where+'; the NeuroBot brain is saved too (every 10 s).'}
let resetAt=(ls&&ls.reset)||0,ref=null,dirty=false,busy=false,where='in this browser';
const state=()=>({reset:resetAt,melee:leagues.melee.t,duel:leagues.duel.t});
const games=d=>[d.melee,d.duel].reduce((s,t)=>s+Object.values(t||{}).reduce((a,r)=>a+(Number(r.g)||0),0),0);
const known=l=>Object.entries(l.t).filter(([n])=>n==='NeuroBot'||n==='NeuroBot 2'||SCRIPTS.some(x=>x.name===n)).sort((a,b)=>b[1].elo-a[1].elo);
function showStats(){$('statCard').innerHTML=[['Melee stats',leagues.melee],['1v1 stats',leagues.duel]].map(([title,l])=>`<b>${title}</b><table class="elo"><thead><tr><th>#</th><th>Bot</th><th>Shots</th><th>Hits</th><th>Misses</th><th>Acc%</th><th>Dmg/g</th><th>Taken/g</th><th>Kills</th><th>Wall hits</th></tr></thead><tbody>`+
  known(l).map(([n,r],i)=>{const sc=SCRIPTS.find(x=>x.name===n),done=r.hits+r.miss,avg=v=>r.sg?Math.round(v/r.sg):'–';return `<tr><td>${i+1}</td><td style="color:${sc?sc.col:n==='NeuroBot 2'?'#ffd700':'#3ee6a8'}">${n}</td><td>${r.shots}</td><td>${r.hits}</td><td>${r.miss}</td><td>${done?Math.round(100*r.hits/done)+'%':'–'}</td><td>${avg(r.dmg)}</td><td>${avg(r.taken)}</td><td>${r.kills}</td><td>${r.walls}</td></tr>`}).join('')+'</tbody></table>').join('')+'<small style="color:var(--dim)">Arena battles only. Bullets still in flight when a battle ends count as neither hit nor miss.</small>'}
function saveElo(){try{localStorage.setItem(LKEY,JSON.stringify(state()))}catch(e){}dirty=true;push();showElo()}
async function push(){if(!ref||busy||!dirty)return;busy=true;dirty=false;
  try{await ref.set(JSON.parse(JSON.stringify(state())));where='with this artifact'}catch(e){where='in this browser';if(e.code!=='unavailable'&&e.code!=='resource_exhausted')ref=null;else dirty=true}
  busy=false;showElo()}
let brainRef=null,brainSaved='',brainBusy=false;
const brain=()=>({gen:evo.gen,hist:evo.hist,w:Array.from(evo.champ.w)});
function saveLocal(){try{localStorage.setItem(KEY,JSON.stringify(brain()))}catch(e){}}
async function pushBrain(){const id=resetAt+':'+evo.gen;if(!brainRef||brainBusy||id===brainSaved)return;brainBusy=true;
  try{const b=brain();await brainRef.set({reset:resetAt,gen:b.gen,w:b.w,hist:JSON.stringify(b.hist)});brainSaved=id}catch(e){if(e.code!=='unavailable'&&e.code!=='resource_exhausted')brainRef=null}
  brainBusy=false}
/* NeuroBot 2 has its own brain and its own document */
let brain2Ref=null,brain2Saved=0,brain2Busy=false;
const brain2=()=>({gen:evo2.gen,wins:evo2.wins,hist:evo2.hist,w:Array.from(evo2.champ.w)});
function saveLocal2(){try{localStorage.setItem(KEY2,JSON.stringify(brain2()))}catch(e){}}
async function pushBrain2(){if(!brain2Ref||brain2Busy||evo2.gen===brain2Saved)return;brain2Busy=true;
  try{const b=brain2();await brain2Ref.set({gen:b.gen,wins:b.wins,w:b.w,hist:JSON.stringify(b.hist)});brain2Saved=b.gen}catch(e){if(e.code!=='unavailable'&&e.code!=='resource_exhausted')brain2Ref=null}
  brain2Busy=false}
async function loadBrain2(db){try{const r=db.doc('neurobots/nb2'),s=await r.get();if(s.exists){const d=s.data();if(Array.isArray(d.w)&&d.w.length===NW2&&d.w.every(Number.isFinite)&&Number(d.gen)>evo2.gen){
    evo2=new Evo2({gen:Number(d.gen),wins:Number(d.wins)||0,w:d.w,hist:JSON.parse(d.hist||'[]').map(h=>h.map(Number))});saveLocal2()}}
  brain2Ref=r;setInterval(pushBrain2,10000)}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(document.hidden){pushBrain();pushBrain2()}});
async function loadFromArtifact(){try{const db=window.claude&&await window.claude.use('db');if(!db)return;loadBrain2(db);const r=db.doc('neurobots/elo3'),br=db.doc('neurobots/brain3'),[snap,bs,cs]=await Promise.all([r.get(),br.get(),db.doc('neurobots/bots').get()]);
  botsRef=db.doc('neurobots/bots');if(cs.exists&&Number(cs.data().t)>custom.t){install(cs.data());try{localStorage.setItem(BKEY,JSON.stringify(custom))}catch(e){}refreshBots();fillEditor()}else if(custom.t&&(!cs.exists||Number(cs.data().t)<custom.t))botsRef.set(JSON.parse(JSON.stringify(custom))).catch(()=>{});
  if(bs.exists){const d=bs.data(),dr=Number(d.reset)||0;if(Array.isArray(d.w)&&d.w.length===NW&&d.w.every(Number.isFinite)&&(dr>resetAt||(dr===resetAt&&Number(d.gen)>evo.gen))){
    evo=new Evo({gen:Number(d.gen),w:d.w,hist:JSON.parse(d.hist||'[]').map(h=>h.map(Number))});saveLocal();newBattle()}}
  brainRef=br;setInterval(pushBrain,10000);
  try{const ur=db.doc('neurobots/backups'),us=await ur.get();backupsRef=ur;if(us.exists)backups=cleanBackups([...backups,...(us.data().list||[])]);snapshot('On open');saveBackups()}catch(e){}
  if(snap.exists){const d=snap.data(),dr=Number(d.reset)||0;if(dr>resetAt||(dr===resetAt&&games(d)>games(state()))){resetAt=dr;leagues={melee:new League(d.melee),duel:new League(d.duel)}}}
  ref=r;saveElo()}catch(e){}}
showElo();
