/* Arena rendering in the spirit of the classic Robocode battle view. Everything is drawn procedurally. */
const TILE=64;
let floor=null;
function makeFloor(){const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');if(!g)return null;
  const r=rng(7);g.fillStyle='#4a536e';g.fillRect(0,0,W,H);
  for(let y=0;y<H;y+=TILE)for(let x=0;x<W;x+=TILE){g.fillStyle=`rgba(${r()<.5?'255,255,255':'0,0,0'},${.015+r()*.03})`;g.fillRect(x,y,TILE,TILE);
    for(let i=0;i<26;i++){g.fillStyle=`rgba(${r()<.45?'150,162,200':'20,24,40'},${.05+r()*.09})`;g.beginPath();g.ellipse(x+6+r()*52,y+6+r()*52,2+r()*7,1+r()*3,r()*3.14,0,PI2);g.fill()}
    g.fillStyle='rgba(185,196,230,.22)';g.fillRect(x,y,TILE,2);g.fillRect(x,y,2,TILE);g.fillStyle='rgba(10,12,24,.35)';g.fillRect(x,y+TILE-1,TILE,1);g.fillRect(x+TILE-1,y,1,TILE);
    for(const[dx,dy]of[[7,7],[TILE-7,7],[7,TILE-7],[TILE-7,TILE-7]]){g.fillStyle='rgba(12,15,28,.5)';g.fillRect(x+dx,y+dy,3,3);g.fillStyle='rgba(200,210,240,.35)';g.fillRect(x+dx-1,y+dy-1,2,2)}}
  return c}
function disc(g,x,y,r,stops){const f=g.createRadialGradient(x,y,0,x,y,r);for(const[at,col]of stops)f.addColorStop(at,col);g.fillStyle=f;g.beginPath();g.arc(x,y,r,0,PI2);g.fill()}
function drawScorch(g,m){const r=rng(m.seed);disc(g,m.x,m.y,m.r*.55,[[0,'rgba(8,8,12,.75)'],[1,'rgba(8,8,12,0)']]);
  g.strokeStyle='rgba(10,10,14,.45)';g.lineCap='round';for(let i=0;i<34;i++){const a=r()*PI2,l=m.r*(.35+r()*.55);g.lineWidth=1+r()*3;g.beginPath();g.moveTo(m.x+Math.cos(a)*5,m.y+Math.sin(a)*5);g.lineTo(m.x+Math.cos(a)*l,m.y+Math.sin(a)*l);g.stroke()}}
function drawBlast(g,f){const life=f.t/18,fade=1-life,size=f.r*(.45+life*.8),r=rng(f.seed);
  for(let i=0;i<9;i++){const a=r()*PI2,d=r()*size*.75,x=f.x+Math.cos(a)*d,y=f.y+Math.sin(a)*d;disc(g,x,y,size*(.3+r()*.4),[[0,`rgba(255,220,90,${fade})`],[.55,`rgba(255,120,20,${fade*.85})`],[1,'rgba(180,40,0,0)']])}
  disc(g,f.x,f.y,size*.7,[[0,`rgba(255,255,255,${fade})`],[.5,`rgba(255,240,150,${fade*.9})`],[1,'rgba(255,170,40,0)']])}
function drawRadarBeam(g,b){const turn=wrap(b.radar-b.prevRadar),width=Math.max(Math.abs(turn),.025),from=turn>=0?b.prevRadar:b.radar-(Math.abs(turn)<.025?.0125:0);
  g.save();g.globalAlpha=.13;g.fillStyle=b.col;g.beginPath();g.moveTo(b.x,b.y);g.arc(b.x,b.y,1200,from,from+width);g.closePath();g.fill();g.restore()}
function box(g,x,y,w,h,r,fill,line){g.beginPath();if(g.roundRect)g.roundRect(x,y,w,h,r);else g.rect(x,y,w,h);g.fillStyle=fill;g.fill();if(line){g.strokeStyle=line;g.lineWidth=1;g.stroke()}}
function drawTank(g,b){g.save();g.translate(b.x,b.y);
  disc(g,3,4,25,[[0,'rgba(0,0,0,.45)'],[1,'rgba(0,0,0,0)']]);
  /* body with three wheels on each side, drawn facing right */
  g.save();g.rotate(b.head);
  for(const side of[-1,1]){box(g,-17,side*13-4,34,8,2,'#2a2d36');for(const x of[-12,0,12]){box(g,x-5,side*14-5,10,10,3,'#d5d8e0','#555a66');box(g,x-2,side*14-5,4,10,1,'#8b909c')}}
  box(g,-18,-11,36,22,3,b.col,'#111');box(g,-13,-7,26,14,2,'rgba(0,0,0,.28)');box(g,12,-8,4,16,1,'rgba(255,255,255,.35)');g.restore();
  /* gun and turret */
  g.save();g.rotate(b.gun);box(g,6,-2.5,22,5,1,'#c9ccd4','#3a3d46');box(g,25,-3.5,5,7,1,'#e8eaf0','#3a3d46');box(g,-10,-9,20,18,7,b.col,'#15151a');box(g,-7,-6,13,12,5,'rgba(255,255,255,.18)');g.restore();
  /* radar dish */
  g.save();g.rotate(b.radar);g.strokeStyle='#eef0f5';g.lineWidth=2.5;g.beginPath();g.arc(-4,0,8,-1.05,1.05);g.stroke();g.fillStyle='#20232b';g.beginPath();g.arc(-1,0,3,0,PI2);g.fill();g.restore();
  g.fillStyle='#fff';g.font='12px Verdana, Arial, sans-serif';g.textAlign='center';g.shadowColor='#000';g.shadowBlur=3;
  g.fillText(b.e.toFixed(1),0,-28);g.fillText(b.name.length>14?b.name.slice(0,13)+'…':b.name,0,38);g.restore()}
function drawArena(g,battle,radar){floor=floor||makeFloor();if(floor)g.drawImage(floor,0,0);else{g.fillStyle='#4a536e';g.fillRect(0,0,W,H)}
  const marks=battle.marks||(battle.marks=[]);
  for(const f of battle.fx){if(f.seed===undefined){f.seed=(Math.random()*1e9)|0;if(f.r>=60)marks.push({x:f.x,y:f.y,r:48,seed:f.seed});else if(f.r>=22&&Math.random()<.25)marks.push({x:f.x,y:f.y,r:24,seed:f.seed});if(marks.length>40)marks.shift()}}
  for(const m of marks)drawScorch(g,m);
  if(radar)for(const b of battle.bots)if(b.alive)drawRadarBeam(g,b);
  for(const b of battle.bots)if(b.alive)drawTank(g,b);
  for(const q of battle.bullets){const s=2+q.p*1.7;disc(g,q.x,q.y,s*1.8,[[0,'rgba(255,255,230,1)'],[.45,q.o.col],[1,'rgba(0,0,0,0)']])}
  for(const f of battle.fx){f.t++;drawBlast(g,f)}
  battle.fx=battle.fx.filter(f=>f.t<18)}
