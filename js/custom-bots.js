/* ---- Bot editor ---- */
const BUILTIN=SCRIPTS.length,BKEY=KEY+'-bots',COLORS=['#ffffff','#ffd166','#f78fb3','#7bed9f','#a29bfe','#ff7f50','#70a1ff','#e1b12c'];
const SAFE=location.hash==='#safe';
let custom={t:0,list:[]},botsRef=null,editorError='';
const TEMPLATE=`// Runs once per round. "mem" survives between rounds.
let dir = 1;

// Called every turn. Return [throttle, bodyTurn, gunTurn, firePower]
// throttle and turns: -1..1, firePower: 0 (hold) or 0.1..3
return (bot, sim) => {
  if (bot.hitWall || bot.hitBy?.time === sim.time - 1) dir = -dir;

  const t = bot.tgt;                 // last radar scan, or null
  if (!t) return [dir, 0.5, 1, 0];

  const side = Math.atan2(t.y - bot.y, t.x - bot.x) + Math.PI / 2;
  const [throttle, turn] = drive(bot, smooth(bot.x, bot.y, side, 1), dir);

  const err = aim(bot, t, 2, true);  // linear targeting
  return [throttle, turn, turnTo(err, 20 * D), Math.abs(err) < 0.1 ? 2 : 0];
};`;
const pretty=c=>window.js_beautify?js_beautify(c,{indent_size:2}):c;
function sourceOf(i){const s=SCRIPTS[i];if(s.custom)return s.code;const n=s.name,f=s.fn.toString();
  const c=n==='WaveSurfer'?`${gfGun}\n\n${waveSurfer}\n\nreturn waveSurfer(mem);`:n==='GF Gunner'?`${gfGun}\n\nreturn (${f})(mem);`:n==='MinRisk'?`${minRisk}\n\nreturn minRisk();`:`return (${f})(mem);`;return pretty(c)}
const weightRows=w=>{const a=Array.from(w),rows=[];for(let i=0;i<a.length;i+=6)rows.push('  '+a.slice(i,i+6).join(', ')+',');return `const weights = [\n${rows.join('\n')}\n];`};
function neuroSource(n){return n===1?`// NeuroBot, champion of generation ${evo.gen}.\n// inputs -> network -> [throttle, turn, gun, fire, radar]\n${weightRows(evo.champ.w)}\n\n${pretty(neural.toString())}\n\n${pretty(Net.toString())}\n\nreturn neural(new Net(Float32Array.from(weights)));\n`
  :`// NeuroBot 2, champion of generation ${evo2.gen}.\n// GuessFactor gun + wave surfer give a first answer, the network corrects it.\n${weightRows(evo2.champ.w)}\n\n${pretty(`${gfGun}\n\n${waveSurfer}\n\n${neuro2}`)}\n\nreturn neuro2(new Net(Float32Array.from(weights), SHAPE2))(mem);\n`}
function compile(code){let msg='';const h=e=>{msg=e.message;e.preventDefault()};window.__bot=null;window.addEventListener('error',h);
  const el=document.createElement('script');el.textContent='window.__bot=function(mem){\n'+code+'\n}';document.body.append(el);el.remove();window.removeEventListener('error',h);
  if(!window.__bot)throw new Error(msg||'Syntax error');return window.__bot}
function botError(name,e){const m=name+': '+e.message;if(m!==editorError){editorError=m;$('edStatus').textContent=m}}
function userFn(factory,name){return(mem={})=>{let tick;try{tick=factory(mem);if(typeof tick!=='function')throw new Error('The code must return a function (bot, sim) => [...]')}catch(e){botError(name,e);tick=()=>[0,0,0,0]}
  return(b,s)=>{try{const view={log:m=>{if(b.out){b.out.push(s.time+'  '+String(m).slice(0,200));if(b.out.length>200)b.out.shift()}},id:b.id,x:b.x,y:b.y,v:b.v,head:b.head,gun:b.gun,radar:b.radar,heat:b.heat,e:b.e,hitWall:b.hitWall,tgt:b.tgt&&{...b.tgt},seen:{...b.seen},fired:b.fired&&{...b.fired},hitBy:b.hitBy&&{...b.hitBy},myHit:b.myHit&&{...b.myHit}};
    const r=tick(view,{time:s.time,rnd:s.rnd,bots:s.bots.map(o=>({alive:o.alive}))}),n=i=>Number.isFinite(+r[i])?+r[i]:0;return[n(0),n(1),n(2),n(3),r[4]===undefined?undefined:n(4)]}catch(e){botError(name,e);return[0,0,0,0]}}}}
const cleanName=n=>String(n).replace(/[^\w \-]/g,'').trim().slice(0,18);
const reserved=n=>['NeuroBot','NeuroBot 2','Clone','Rival','__proto__','constructor','prototype'].includes(n)||SCRIPTS.slice(0,BUILTIN).some(s=>s.name===n);
function install(data){custom={t:Number(data.t)||0,list:[]};SCRIPTS.length=BUILTIN;
  for(const c of Array.isArray(data.list)?data.list.slice(0,8):[]){const name=cleanName(c.name),code=String(c.code);if(!name||reserved(name)||custom.list.some(x=>x.name===name))continue;
    custom.list.push({name,code});let fn;if(SAFE)continue;try{fn=userFn(compile(code),name)}catch(e){botError(name,e);continue}
    SCRIPTS.push({name,code,fn,custom:true,col:COLORS[(custom.list.length-1)%COLORS.length]})}}
try{const d=JSON.parse(localStorage.getItem(BKEY));if(d)install(d)}catch(e){}
async function saveBots(){custom.t=Date.now();try{localStorage.setItem(BKEY,JSON.stringify(custom))}catch(e){}
  if(botsRef)try{await botsRef.set(JSON.parse(JSON.stringify(custom)))}catch(e){$('edStatus').textContent='Saved in this browser only.'}}
