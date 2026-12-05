const ROUNDS=10,NB2COL='#ffd700';var autoRound,match,deck,arenaMem={};
function nextPair(ids){if(!deck||!deck.length){deck=[];ids.forEach((a,i)=>ids.slice(i+1).forEach(b=>deck.push([a,b])));deck.sort(()=>Math.random()-.5)}
  const last=match&&match.list.length===2?match.list:[];let k=deck.findIndex(p=>!p.some(x=>last.includes(x)));return deck.splice(Math.max(k,0),1)[0]}
function newBattle(){autoRound=autoRound||0;let m=$('mode').value;if(m==='auto'){autoRound++;m=autoRound%2?'melee':'pair'}
  const ids=['nn','nn2',...SCRIPTS.map((_,i)=>i)];let list;
  if(m==='melee')list=ids;else if(m==='pick'){const v=x=>x==='nn'||x==='nn2'||x==='clone'?x:+x;list=[v($('botA').value),v($('botB').value)]}else if(m==='pair')list=nextPair(ids)
  const mode=$('mode').value;match={list,round:0,rounds:mode==='auto'||mode==='pair'?1:ROUNDS,tot:{}};newRound()}
function newRound(){match.round++;brainNet=new Net(evo.champ.w);
  const memKey='NeuroBot 2|'+match.list.join();
  battle=new Sim(match.list.map(id=>id==='nn2'?{name:'NeuroBot 2',col:NB2COL,ai:neuro2(new Net(evo2.champ.w.slice(),SHAPE2))(arenaMem[memKey]||(arenaMem[memKey]={}))}:id==='nn'?{name:'NeuroBot',col:'#3ee6a8',ai:neural(brainNet)}:id==='clone'?{name:'Clone',col:'#ffffff',ai:neural(new Net(evo.champ.w))}:{name:SCRIPTS[id].name,col:SCRIPTS[id].col,ai:SCRIPTS[id].fn(arenaMem[SCRIPTS[id].name]||(arenaMem[SCRIPTS[id].name]={}))}),Math.random()*1e9|0);
  battle.gen=evo.gen;wait=0;watch();const v=$('versus');v.textContent='';
  if(battle.bots.length===2){v.append(' — ');battle.bots.forEach((b,i)=>{if(i)v.append(' vs ');const n=document.createElement('b');n.textContent=b.name;n.style.color=b.col;v.append(n)})}
  showMatch()}
function addRound(){const order=[...battle.bots].sort((a,b)=>(b.alive-a.alive)||(b.died-a.died));
  for(const b of battle.bots){const t=match.tot[b.name]||(match.tot[b.name]={col:b.col,total:0,survival:0,last:0,bullet:0,bulletBonus:0,ram:0,ramBonus:0,p:[0,0,0]});for(const k in b.sc)t[k]+=b.sc[k];t.total+=battle.total(b)}
  if(!order[1]||!order[1].alive)order.slice(0,3).forEach((b,n)=>match.tot[b.name].p[n]++);showMatch()}
function showMatch(){const f=Math.round;$('match').innerHTML=`<b>Battle: round ${match.round}/${match.rounds} (Robocode scoring)</b><table class="elo"><thead><tr><th>#</th><th>Bot</th><th>Total</th><th>Survival</th><th>Last bonus</th><th>Bullet dmg</th><th>Bonus</th><th>Ram dmg</th><th>Bonus</th><th>1st/2nd/3rd</th></tr></thead><tbody>`+
  (Object.keys(match.tot).length?Object.entries(match.tot).sort((a,b)=>b[1].total-a[1].total).map(([n,t],i)=>`<tr><td>${i+1}</td><td style="color:${t.col}">${n}</td><td><b>${f(t.total)}</b></td><td>${f(t.survival)}</td><td>${f(t.last)}</td><td>${f(t.bullet)}</td><td>${f(t.bulletBonus)}</td><td>${f(t.ram)}</td><td>${f(t.ramBonus)}</td><td>${t.p.join('/')}</td></tr>`).join(''):'<tr><td colspan="10">First round in progress…</td></tr>')+'</tbody></table>'}
function toggle(id,v,label){$(id).classList.toggle('on',v);if(label)$(id).textContent=label+(v?': on':': off')}
$('train').onclick=()=>{training=!training;toggle('train',training,'Background training')};
$('turbo').onclick=()=>{turbo=!turbo;toggle('turbo',turbo,'Turbo');if(turbo&&!training)$('train').click()};
$('radar').onclick=()=>{showRadar=!showRadar;toggle('radar',showRadar)};
$('mode').onchange=()=>{$('picks').hidden=$('mode').value!=='pick';newBattle()};
for(const id of ['botA','botB'])$(id).onchange=()=>{const a=$('botA'),b=$('botB');if(a.value===b.value){const o=id==='botA'?b:a;o.value=a.value==='nn'?'4':'nn'}newBattle()};
let armed=0;$('reset').onclick=()=>{if(Date.now()-armed>3000){armed=Date.now();$('reset').textContent='Tap again to reset';setTimeout(()=>$('reset').textContent='Reset brain',3000);return}armed=0;
  const stopped=!!plan;if(plan)endPlan(false);snapshot('Before reset');try{localStorage.removeItem(KEY)}catch(e){}evo=new Evo();resetAt=Date.now();benchBefore=benchAfter=null;showPlan();if(stopped)$('planStatus').textContent='Schedule stopped because the brain was reset.';saveElo();saveLocal();pushBrain();newBattle();$('reset').textContent='Reset brain'};
