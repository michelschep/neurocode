/* ---- Battle view: controls and bot console, after the Robocode GUI ---- */
/* pages are views of one running program, so battles and training continue while you switch */
function showPage(name){for(const p of document.querySelectorAll('.page'))p.hidden=p.id!=='page-'+name;for(const b of $('nav').children)b.classList.toggle('on',b.dataset.page===name);$('arenaCtl').hidden=name!=='arena';window.dispatchEvent(new Event('resize'))}
for(const b of $('nav').children)b.onclick=()=>showPage(b.dataset.page);
var paused=false,tps=30,sel=null,tab='console';
function setTps(v){tps=clamp(Math.round(+v)||30,1,600);$('tps').value=tps;$('tpsNum').value=tps}
$('tps').oninput=e=>setTps(e.target.value);$('tpsNum').onchange=e=>setTps(e.target.value);$('tpsDef').onclick=()=>setTps(30);
function setPaused(v){paused=v;$('pause').textContent=v?'Resume':'Pause';$('pause').classList.toggle('on',v);$('next').disabled=!v}
$('pause').onclick=()=>setPaused(!paused);$('restart').onclick=()=>{match={list:match.list,round:0,rounds:match.rounds,tot:{}};newRound()};
function markAlive(){[...$('botbtns').children].forEach((e,i)=>{const b=battle.bots[i];if(b&&e.disabled===b.alive)e.disabled=!b.alive})}
function turn(){if(!battle.over)battle.step();else if(++wait===1){leagues[battle.bots.length>2?'melee':'duel'].record(battle.bots);addRound();saveElo();
  const l=battle.bots.filter(b=>b.alive);for(const b of battle.bots)b.out.push(battle.time+'  Round over: '+(l.length===1?l[0].name+' wins':'draw'))}
  else if(match.round<match.rounds){if(wait>60)newRound()}else if(wait>(match.rounds>1?240:90))newBattle()}
$('next').onclick=()=>{turn();markAlive();showConsole()};
function watch(){battle.log={};for(const b of battle.bots){battle.log[b.id]=[];b.out=[battle.time+'  Round '+match.round+' of '+match.rounds+' started']}
  const box=$('botbtns');box.textContent='';for(const b of battle.bots){const e=document.createElement('button');e.textContent=b.name;e.style.borderColor=b.col;e.className=b.name===sel?'sel':'';
    e.onclick=()=>{sel=sel===b.name?null:b.name;for(const o of box.children)o.className=o.textContent===sel?'sel':'';showConsole()};box.append(e)}showConsole()}
for(const t of ['console','props','events'])$('tab-'+t).onclick=()=>{tab=t;showConsole()};
function showConsole(){const b=battle.bots.find(b=>b.name===sel);$('console').hidden=!b;if(!b)return;
  for(const t of ['console','props','events'])$('tab-'+t).classList.toggle('on',tab===t);
  const deg=a=>Math.round((a/D+360)%360)+'°',f=v=>v.toFixed(1),t=b.tgt;
  $('conTitle').textContent=b.name;$('conBody').textContent=tab==='console'?(b.out||[]).slice(-60).reverse().join('\n'):tab==='events'?((battle.log&&battle.log[b.id])||[]).slice(-60).reverse().join('\n')||'No events yet.':
    [['turn',battle.time],['alive',b.alive],['energy',f(b.e)],['x, y',f(b.x)+', '+f(b.y)],['speed',f(b.v)],['body heading',deg(b.head)],['gun heading',deg(b.gun)],['radar heading',deg(b.radar)],['gun heat',f(b.heat)],['target',t?battle.bots[t.id].name+' (seen '+(battle.time-t.time)+' turns ago)':'none'],['shots / hits / misses',b.shots+' / '+b.hits+' / '+b.miss],['score this round',Math.round(battle.total(b))]].map(r=>r[0]+': '+r[1]).join('\n')}
