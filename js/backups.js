/* ---- Brain backups ---- */
var backups=[],backupsRef=null;const UKEY=KEY+'-backups';
function cleanBackups(list){const seen=new Set(),all=(Array.isArray(list)?list:[]).filter(b=>b&&Array.isArray(b.w)&&b.w.length===NW&&b.w.every(Number.isFinite)&&!seen.has(b.at)&&seen.add(b.at)).sort((a,b)=>b.at-a.at);
  const keep=all.slice(0,6),top=all.reduce((m,b)=>!m||b.gen>m.gen?b:m,null);if(top&&!keep.includes(top))keep[5]=top;return keep}
try{backups=cleanBackups(JSON.parse(localStorage.getItem(UKEY)))}catch(e){}
function showBackups(){const el=$('bkList');el.textContent='';for(const b of backups){const o=document.createElement('option');o.value=b.at;o.textContent=`gen ${Number(b.gen)} · ${String(b.label).slice(0,20)} · ${new Date(b.at).toLocaleString('en-GB',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}`;el.append(o)}$('bkRestore').disabled=!backups.length}
function saveBackups(){try{localStorage.setItem(UKEY,JSON.stringify(backups))}catch(e){}if(backupsRef)backupsRef.set(JSON.parse(JSON.stringify({list:backups}))).then(()=>{$('bkStatus').textContent='Backups saved with this artifact.'},()=>{$('bkStatus').textContent='Backups saved in this browser only.'});showBackups()}
function snapshot(label){if(evo.gen<3)return;const w=Array.from(evo.champ.w);if(backups.some(b=>b.gen===evo.gen&&b.w.every((v,i)=>v===w[i])))return;
  backups=cleanBackups([{label,at:Date.now(),gen:evo.gen,w,hist:JSON.stringify(evo.hist.slice(-100))},...backups]);saveBackups()}
function restore(at){const b=backups.find(b=>b.at===at);if(!b)return;if(plan)endPlan(false);snapshot('Before restore');
  let hist=[];try{hist=JSON.parse(b.hist).map(h=>h.map(Number))}catch(e){}
  evo=new Evo({gen:Number(b.gen),w:b.w,hist});resetAt=Date.now();saveElo();saveLocal();pushBrain();newBattle();$('bkStatus').textContent='Restored generation '+b.gen+'.'}
$('bkNow').onclick=()=>{snapshot('Manual')};
let bkArmed=0;$('bkRestore').onclick=()=>{if(Date.now()-bkArmed>3000){bkArmed=Date.now();$('bkRestore').textContent='Tap again to restore';setTimeout(()=>$('bkRestore').textContent='Restore',3000);return}bkArmed=0;$('bkRestore').textContent='Restore';restore(Number($('bkList').value))};
showBackups();
