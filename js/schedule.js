/* ---- Training schedule ---- */
const PHASES=[
 {name:'1. Aim and radar',share:.15,pool:[0,1,0,1],self:false},
 {name:'2. Moving targets',share:.30,pool:[2,3,4,1,2,3,4],self:false},
 {name:'3. Strong bots',share:.35,pool:[5,6,7,4,5,6,7,3],self:false},
 {name:'4. Mix and self-play',share:.20,pool:[1,2,3,4,5,6,7],self:true}];
var plan=null,benchBefore=null,benchAfter=null;
function bench(){return SCRIPTS.slice(0,BUILTIN).map((sc,o)=>{let w=0;for(let i=0;i<20;i++){const s=new Sim([{name:'a',ai:neural(new Net(evo.champ.w))},{name:'b',ai:sc.fn()}],4000+i);s.limit=900;while(!s.over)s.step();if(s.bots[0].alive&&!s.bots[1].alive)w++}return Math.round(w*5)})}
const clock=ms=>{const t=Math.max(0,Math.round(ms/1000));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')};
const minutes=()=>clamp(Number($('planMin').value)||10,1,480);
function phaseAt(f){let sum=0;for(let i=0;i<PHASES.length;i++){sum+=PHASES[i].share;if(f<sum-1e-9)return i}return PHASES.length-1}
function showPlan(){const total=plan?plan.total:minutes()*60000,cur=plan?phaseAt(plan.done/plan.total):-1;
  $('planRows').innerHTML=PHASES.map((p,i)=>`<tr class="${i===cur?'now':''}"><td>${p.name}</td><td style="text-align:left">${[...new Set(p.pool)].map(o=>SCRIPTS[o].name).join(', ')}${p.self?', itself':''}</td><td>${clock(total*p.share)}</td></tr>`).join('');
  $('planBench').innerHTML=benchBefore?'<tr><th></th><th style="text-align:left">Win% in 20 duels</th><th>Before</th><th>'+(benchAfter?'After':'')+'</th></tr>'+benchBefore.map((v,o)=>`<tr><td></td><td style="text-align:left">${SCRIPTS[o].name}</td><td>${v}%</td><td>${benchAfter?benchAfter[o]+'%':''}</td></tr>`).join(''):'';
  $('planBar').value=plan?plan.done/plan.total:benchAfter?1:0}
function startPlan(){snapshot('Before schedule');benchBefore=bench();benchAfter=null;plan={total:minutes()*60000,done:0,phase:-1,gen:evo.gen,was:training};if(!training)$('train').click();$('planGo').textContent='Stop schedule';$('planMin').disabled=true;planTick(0)}
function endPlan(done){const was=plan.was,gens=evo.gen-plan.gen,spent=plan.done;plan=null;evo.pool=null;evo.newGen();benchAfter=bench();saveLocal();pushBrain();if(training!==was)$('train').click();
  $('planGo').textContent='Start schedule';$('planMin').disabled=false;showPlan();$('planStatus').textContent=(done?'Done':'Stopped')+' after '+clock(spent)+', '+gens+' generations.'}
function planTick(dt){if(!plan)return;if(!training){$('planStatus').textContent='Paused: switch background training on to continue.';return}
  plan.done+=Math.min(dt,200);if(plan.done>=plan.total)return endPlan(true);
  const i=phaseAt(plan.done/plan.total),changed=i!==plan.phase||evo.pool!==PHASES[i];plan.phase=i;if(changed){evo.pool=PHASES[i];evo.newGen();showPlan()}
  $('planBar').value=plan.done/plan.total;$('planStatus').textContent=PHASES[i].name+' · '+clock(plan.total-plan.done)+' left · '+(evo.gen-plan.gen)+' generations'}
$('planGo').onclick=()=>plan?endPlan(false):startPlan();$('planMin').oninput=()=>{benchAfter=benchBefore=null;showPlan()};
showPlan();
