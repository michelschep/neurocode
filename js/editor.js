function fillSelects(){for(const id of ['botA','botB']){const el=$(id),old=el.selectedOptions&&el.selectedOptions[0]&&el.selectedOptions[0].textContent;el.textContent='';
  const add=(v,t)=>{const o=document.createElement('option');o.value=v;o.textContent=t;if(t===old)o.selected=true;el.append(o)};add('nn','NeuroBot');add('nn2','NeuroBot 2');SCRIPTS.forEach((s,i)=>add(String(i),s.name));if(id==='botB'){add('clone','NeuroBot clone');if(!old)el.value='5'}}}
function fillEditor(pickName){const el=$('edBot');el.textContent='';const add=(v,t)=>{const o=document.createElement('option');o.value=v;o.textContent=t;el.append(o)};
  add('new','+ New bot');add('n:1','NeuroBot (built-in)');add('n:2','NeuroBot 2 (built-in)');custom.list.forEach(c=>add('c:'+c.name,c.name+' (yours)'));SCRIPTS.slice(0,BUILTIN).forEach((s,i)=>add('b:'+i,s.name+' (built-in)'));
  el.value=pickName?'c:'+pickName:'b:2';openBot()}
function openBot(){const v=$('edBot').value;let name='MyBot',code=TEMPLATE;
  if(v.startsWith('n:')){name=v==='n:1'?'My NeuroBot':'My NeuroBot 2';code=neuroSource(+v[2])}else if(v.startsWith('b:')){const i=+v.slice(2);name='My '+SCRIPTS[i].name;code=sourceOf(i)}else if(v.startsWith('c:')){const c=custom.list.find(c=>c.name===v.slice(2));name=c.name;code=c.code}
  $('edName').value=name.slice(0,18);$('edCode').value=code;$('edDel').hidden=!v.startsWith('c:');$('edStatus').textContent=/^[bn]:/.test(v)?'Built-in code. Edit it and save to create your own copy.':''}
function refreshBots(){for(const l of [leagues.melee,leagues.duel])for(const s of SCRIPTS)l.add(s.name);deck=null;match=null;fillSelects();newBattle();showElo()}
function saveBot(){const name=cleanName($('edName').value),code=$('edCode').value,say=m=>{$('edStatus').textContent=m;return false};
  if(SAFE)return say('Safe mode: remove #safe from the address to run your bots.');
  if(!name||reserved(name))return say('Choose another name (letters, digits, spaces, dashes).');
  const i=custom.list.findIndex(c=>c.name===name);if(i<0&&custom.list.length>=8)return say('Maximum of 8 own bots. Delete one first.');
  editorError='';try{const fn=userFn(compile(code),name),sim=new Sim([{name,ai:fn()},{name:'Spinner',ai:SCRIPTS[1].fn()}],7);for(let n=0;n<150&&!sim.over;n++)sim.step()}catch(e){return say('Error: '+e.message)}
  if(editorError)return say('Error: '+editorError);
  if(i<0)custom.list.push({name,code});else custom.list[i]={name,code};
  delete arenaMem[name];install({t:Date.now(),list:custom.list});saveBots();refreshBots();fillEditor(name);$('edStatus').textContent='Saved. '+name+' now fights in the arena.';return name}
$('edBot').onchange=openBot;$('edSave').onclick=saveBot;
$('edTest').onclick=()=>{const name=saveBot();if(!name)return;$('mode').value='pick';$('picks').hidden=false;$('botA').value='nn';$('botB').value=String(SCRIPTS.findIndex(s=>s.name===name));newBattle();showPage('arena');$('versus').scrollIntoView({behavior:'smooth'})};
let delArmed=0;$('edDel').onclick=()=>{if(Date.now()-delArmed>3000){delArmed=Date.now();$('edDel').textContent='Tap again to delete';setTimeout(()=>$('edDel').textContent='Delete',3000);return}delArmed=0;$('edDel').textContent='Delete';
  const name=$('edBot').value.slice(2);install({t:Date.now(),list:custom.list.filter(c=>c.name!==name)});saveBots();refreshBots();fillEditor()};
$('edCode').onkeydown=e=>{if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();const t=e.target;t.setRangeText('  ',t.selectionStart,t.selectionEnd,'end')}};
fillSelects();fillEditor();
